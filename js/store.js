/* Data layer: Firebase Firestore (cloud) when configured, else localStorage (local mode).
   Tests and settings sync in real time via Firestore. Bills are kept on this device. */
const Store = (() => {
  const FB_VER = '10.12.2';
  const LS = { tests: 'lc_tests', settings: 'lc_settings', bills: 'lc_bills', seq: 'lc_seq' };
  const subs = new Set();
  let fb = null;

  const state = {
    mode: 'local',      // 'local' | 'firebase'
    ready: false,
    tests: [],
    settings: mergeSettings(null),
    user: null,         // admin user when signed in
    error: null,
    cloudBills: null   // admin only: all bills from Firestore (hc_bills)
  };
  let billsUnsub = null;

  function mergeSettings(s) {
    const base = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    const out = Object.assign(base, s || {});
    if (!Array.isArray(out.tubes) || !out.tubes.length) out.tubes = base.tubes;
    if (!Array.isArray(out.accessories)) out.accessories = base.accessories;
    if (!Array.isArray(out.collectionChips)) out.collectionChips = base.collectionChips;
    if (!Array.isArray(out.paymentModes) || !out.paymentModes.length) out.paymentModes = DEFAULT_SETTINGS.paymentModes;
    return out;
  }
  /* Built-in price list (js/tests-data.js) with stable ids, so carts/drafts survive the first upload */
  const seedId = (x) => 't_' + String(x.code || x.name).toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40);
  const seedList = () => SEED_TESTS.map((x) => ({ ...x, id: seedId(x) }));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 20) : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const clean = (o) => JSON.parse(JSON.stringify(o)); // strips undefined for Firestore
  const emit = () => subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  const firebaseConfigured = () => {
    const c = window.FIREBASE_CONFIG;
    return !!(c && c.apiKey && !/^YOUR_/i.test(c.apiKey) && c.projectId && !/^YOUR_/i.test(c.projectId));
  };
  const isAdminEmail = (e) => !!e && (!window.ADMIN_EMAIL || e.toLowerCase() === String(window.ADMIN_EMAIL).toLowerCase());

  /* ---------------- init ---------------- */
  async function init() {
    if (firebaseConfigured()) {
      try { await initFirebase(); state.mode = 'firebase'; state.ready = true; emit(); return; }
      catch (e) { console.error('Firebase init failed, falling back to local mode', e); state.error = e.message || String(e); }
    }
    state.mode = 'local';
    let t = null;
    try { t = JSON.parse(localStorage.getItem(LS.tests)); } catch (_) {}
    if (!Array.isArray(t)) { t = seedList().map((x) => ({ ...x, updatedAt: Date.now() })); localStorage.setItem(LS.tests, JSON.stringify(t)); }
    state.tests = t;
    try { state.settings = mergeSettings(JSON.parse(localStorage.getItem(LS.settings))); } catch (_) { state.settings = mergeSettings(null); }
    state.user = sessionStorage.getItem('lc_local_admin') === '1' ? { email: 'Local admin' } : null;
    state.ready = true;
    emit();
  }

  async function initFirebase() {
    const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
    const [appM, fsM, authM] = await Promise.all([
      import(base + 'firebase-app.js'),
      import(base + 'firebase-firestore.js'),
      import(base + 'firebase-auth.js')
    ]);
    const app = appM.initializeApp(window.FIREBASE_CONFIG);
    let db;
    try {
      db = fsM.initializeFirestore(app, { localCache: fsM.persistentLocalCache({ tabManager: fsM.persistentMultipleTabManager() }) });
    } catch (e) { db = fsM.getFirestore(app); }
    const auth = authM.getAuth(app);
    fb = { fs: fsM, authM, db, auth };

    await new Promise((resolve, reject) => {
      let gotT = false, gotS = false;
      const done = () => { if (gotT && gotS) resolve(); };
      const timer = setTimeout(() => { if (!gotT || !gotS) { gotT = gotS = true; resolve(); } }, 12000);
      fsM.onSnapshot(fsM.collection(db, 'hc_tests'), (snap) => {
        // Cloud list empty (not uploaded yet): show the built-in list read-only until the admin uploads it
        state.usingSeed = snap.empty;
        state.tests = snap.empty ? seedList() : snap.docs.map((d) => ({ ...d.data(), id: d.id }));
        if (!gotT) { gotT = true; done(); } emit();
      }, (err) => { console.error(err); clearTimeout(timer); reject(err); });
      fsM.onSnapshot(fsM.doc(db, 'hc_meta', 'settings'), (d) => {
        state.settings = mergeSettings(d.exists() ? d.data() : null);
        state.settingsSaved = d.exists();
        if (!gotS) { gotS = true; done(); } emit();
      }, (err) => { console.error(err); state.settings = mergeSettings(null); if (!gotS) { gotS = true; done(); } });
    });

    authM.onAuthStateChanged(auth, (u) => {
      if (u && !isAdminEmail(u.email)) { authM.signOut(auth); state.user = null; }
      else state.user = u ? { email: u.email, uid: u.uid } : null;
      watchBills();
      emit();
    });
  }

  /* ---------------- auth ---------------- */
  async function login(email, password) {
    if (state.mode === 'firebase') {
      if (!isAdminEmail(email)) throw new Error('This account is not the admin account.');
      await fb.authM.signInWithEmailAndPassword(fb.auth, email, password);
      return;
    }
    if (password !== String(window.LOCAL_ADMIN_PASSWORD || '')) throw new Error('Wrong password.');
    sessionStorage.setItem('lc_local_admin', '1');
    state.user = { email: 'Local admin' };
    emit();
  }
  async function logout() {
    if (state.mode === 'firebase') await fb.authM.signOut(fb.auth);
    sessionStorage.removeItem('lc_local_admin');
    state.user = null;
    emit();
  }
  async function resetPassword(email) {
    if (state.mode !== 'firebase') throw new Error('Password reset needs Firebase mode.');
    await fb.authM.sendPasswordResetEmail(fb.auth, email);
  }
  const requireAdmin = () => { if (!state.user) throw new Error('Admin login required.'); };

  /* ---------------- tests ---------------- */
  function normalizeTest(t) {
    const out = { ...t };
    out.id = out.id || uid();
    out.name = String(out.name || '').trim();
    out.code = String(out.code || '').trim().toUpperCase();
    out.price = Math.max(0, Number(out.price) || 0);
    out.vol = Math.max(0, Number(out.vol) || 0);
    out.fast = Math.max(0, Number(out.fast) || 0);
    out.sep = !!out.sep;
    out.plate = !!out.plate;
    out.short = String(out.short || '').trim();
    out.active = out.active !== false;
    out.updatedAt = Date.now();
    return out;
  }
  async function saveTests(list) {
    requireAdmin();
    let items = list.map(normalizeTest);
    if (state.mode === 'firebase' && state.usingSeed) {
      // First write while showing the built-in list: upload the whole list together with the change
      const map = new Map(seedList().map((t) => [t.id, normalizeTest(t)]));
      items.forEach((t) => map.set(t.id, t));
      if (!state.settingsSaved) await saveSettings(state.settings);
      items = [...map.values()];
    }
    if (state.mode === 'firebase') {
      const { fs, db } = fb;
      for (let i = 0; i < items.length; i += 400) {
        const batch = fs.writeBatch(db);
        items.slice(i, i + 400).forEach((t) => { const { id, ...data } = t; batch.set(fs.doc(db, 'hc_tests', id), clean(data)); });
        await batch.commit();
      }
    } else {
      const map = new Map(state.tests.map((t) => [t.id, t]));
      items.forEach((t) => map.set(t.id, t));
      state.tests = [...map.values()];
      localStorage.setItem(LS.tests, JSON.stringify(state.tests));
      emit();
    }
    return items;
  }
  const saveTest = async (t) => (await saveTests([t]))[0];

  async function deleteTests(ids) {
    requireAdmin();
    if (ids.length > 10) throw new Error('You can delete at most 10 tests at once.');
    if (state.mode === 'firebase' && state.usingSeed) {
      const set = new Set(ids);
      await saveTests(seedList().filter((t) => !set.has(t.id)));
    } else if (state.mode === 'firebase') {
      const { fs, db } = fb;
      const batch = fs.writeBatch(db);
      ids.forEach((id) => batch.delete(fs.doc(db, 'hc_tests', id)));
      await batch.commit();
    } else {
      const set = new Set(ids);
      state.tests = state.tests.filter((t) => !set.has(t.id));
      localStorage.setItem(LS.tests, JSON.stringify(state.tests));
      emit();
    }
  }

  async function seedSamples() {
    requireAdmin();
    if (!state.settingsSaved) await saveSettings(state.settings);
    return saveTests(seedList());
  }

  /* ---------------- settings ---------------- */
  async function saveSettings(s) {
    requireAdmin();
    const merged = mergeSettings(s);
    if (state.mode === 'firebase') {
      await fb.fs.setDoc(fb.fs.doc(fb.db, 'hc_meta', 'settings'), clean(merged));
      state.settingsSaved = true;
    } else {
      state.settings = merged;
      localStorage.setItem(LS.settings, JSON.stringify(merged));
      emit();
    }
  }

  /* ---------------- bills (this device) ---------------- */
  /* Bills: every bill is kept on this device AND sent to Firestore (hc_bills).
     Anyone can add a new bill; only the signed-in admin can read all bills, change or delete them.
     When the admin signs in, bills made on this device that are not yet in the cloud are uploaded. */
  const localBills = () => { try { return JSON.parse(localStorage.getItem(LS.bills)) || []; } catch (_) { return []; } };
  const putLocal = (all) => localStorage.setItem(LS.bills, JSON.stringify(all.slice(0, 1000)));
  const byDate = (a, b) => (b.date || '').localeCompare(a.date || '');
  function bills() {
    const local = localBills();
    if (!state.cloudBills) return local;
    const map = new Map(local.map((b) => [b.id, b]));
    state.cloudBills.forEach((b) => map.set(b.id, { ...b, synced: true }));
    return [...map.values()].sort(byDate);
  }
  function setLocal(b) {
    const all = localBills();
    const i = all.findIndex((x) => x.id === b.id);
    if (i >= 0) all[i] = b; else all.unshift(b);
    putLocal(all);
  }
  async function pushBill(b) {
    if (state.mode !== 'firebase' || !fb) return false;
    const { synced, ...data } = b;
    await fb.fs.setDoc(fb.fs.doc(fb.db, 'hc_bills', b.id), clean(data));
    setLocal({ ...b, synced: true });
    return true;
  }
  function saveBill(b) {
    setLocal({ ...b, synced: false });
    pushBill(b).catch((e) => console.warn('Bill saved on this device; cloud sync pending:', e.code || e.message));
  }
  async function deleteBill(id) {
    putLocal(localBills().filter((b) => b.id !== id));
    if (state.mode === 'firebase' && state.user) await fb.fs.deleteDoc(fb.fs.doc(fb.db, 'hc_bills', id));
    emit();
  }
  function importBills(list) {
    const map = new Map(localBills().map((b) => [b.id, b]));
    list.forEach((b) => b && b.id && map.set(b.id, { ...b, synced: false }));
    putLocal([...map.values()].sort(byDate));
    if (state.user) syncLocalBills();
  }
  async function syncLocalBills() {
    const pending = localBills().filter((b) => !b.synced);
    for (const b of pending) { try { await pushBill(b); } catch (e) { console.warn('sync failed', b.no, e.code); } }
    return pending.length;
  }
  function watchBills() {
    if (billsUnsub) { billsUnsub(); billsUnsub = null; }
    state.cloudBills = null;
    if (state.mode !== 'firebase' || !state.user) return;
    const { fs, db } = fb;
    const q = fs.query(fs.collection(db, 'hc_bills'), fs.orderBy('date', 'desc'), fs.limit(2000));
    billsUnsub = fs.onSnapshot(q, (snap) => {
      state.cloudBills = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
      emit();
    }, (err) => { console.warn('bills listener', err.code); state.cloudBills = null; emit(); });
    syncLocalBills().then((n) => { if (n) emit(); });
  }
  function nextInvoiceNo() {
    const d = new Date();
    const key = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    let seq = {};
    try { seq = JSON.parse(localStorage.getItem(LS.seq)) || {}; } catch (_) {}
    const n = (seq[key] || 0) + 1;
    localStorage.setItem(LS.seq, JSON.stringify({ [key]: n }));
    return `${state.settings.invoicePrefix || 'HC'}-${key}-${String(n).padStart(3, '0')}`;
  }

  return {
    init, login, logout, resetPassword,
    saveTest, saveTests, deleteTests, seedSamples, saveSettings,
    bills, saveBill, deleteBill, importBills, nextInvoiceNo, uid,
    onChange: (f) => subs.add(f),
    get tests() { return state.tests; },
    get settings() { return state.settings; },
    get mode() { return state.mode; },
    get user() { return state.user; },
    get ready() { return state.ready; },
    get error() { return state.error; },
    get usingSeed() { return !!state.usingSeed; },
    isAdmin: () => !!state.user,
    get cloudBillsReady() { return !!state.cloudBills; },
    syncLocalBills,
    pendingBills: () => localBills().filter((b) => !b.synced).length,
    firebaseConfigured
  };
})();
