'use strict';
/* ======================================================================
   HomeLab — Home sample collection POS, test guide & test master
   ====================================================================== */

const LIB = {
  html2canvas: 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
  jspdf: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
  XLSX: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
};

/* ---------------- helpers ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const cur = () => Store.settings.currency || '৳';
const money = (n, c = cur()) => `${c}${r2(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const fmtDate = (d) => new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const testById = (id) => Store.tests.find((t) => t.id === id);
const FALLBACK_TUBE = { id: 'none', name: 'Not set', color: '#cbd5e1', capacity: 5, order: 50, kind: 'blood', inversions: '—', additive: '' };
const tubeOf = (id, tubes = Store.settings.tubes) => tubes.find((t) => t.id === id) || { ...FALLBACK_TUBE, id: id || 'none', name: id || 'Not set' };
const initials = (s) => String(s || 'L').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const debounce = (f, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const byName = (a, b) => String(a.name).localeCompare(String(b.name));
/* Common tests (shown before the A–Z list). Admin can override per test with the "Common test" switch. */
const COMMON_SHORTS = new Set(['CBC', 'CBC&ESR', 'ESR', 'HB%', 'BLOOD GROUP', 'PLATELET COUNT', 'FBS', 'RBS', 'HBA1C', 'GTT', 'F. LIPID PROFILE', 'R. LIPID PROFILE', 'CREATININE', 'UREA & CREATININE', 'SGPT', 'SGOT', 'LFT', 'ELECTROLYTES', 'URIC ACID', 'CALCIUM', 'TSH', 'T3,T4,TSH', 'FT4', 'CRP', 'VITAMIN D (25-OH)', 'B12', 'FERITIN', 'URINE R/M/E', 'URINE C/S', 'WIDAL TEST', 'DENGUE NS1', 'HBSAG', 'PROTHROMBIN TIME', 'TROPONIN', 'PSA', 'PROLACTIN', 'STOOL R/E + OBT']);
const isCommon = (t) => (t.common !== undefined && t.common !== '' ? !!t.common : COMMON_SHORTS.has(String(t.short || '').toUpperCase()));
/* Usage learned from saved bills (cloud bills when the admin is signed in, else this device) */
let _usage = { key: '', map: new Map() };
function usageMap() {
  const bills = Store.bills();
  const key = bills.length + ':' + (bills[0]?.id || '') + ':' + (bills[0]?.updated || '');
  if (_usage.key !== key) {
    const m = new Map();
    bills.forEach((b) => (b.items || []).forEach((it) => m.set(it.id, (m.get(it.id) || 0) + 1)));
    _usage = { key, map: m };
  }
  return _usage.map;
}
/* Order: selected → most used → common → A–Z */
function smartSort(list, selected = new Set()) {
  const u = usageMap();
  return [...list].sort((a, b) =>
    (selected.has(b.id) - selected.has(a.id)) ||
    ((u.get(b.id) || 0) - (u.get(a.id) || 0)) ||
    (isCommon(b) - isCommon(a)) ||
    byName(a, b));
}
const isBool = (v) => /^(y|yes|true|1|✓)$/i.test(String(v).trim());

const ic = (p, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I = {
  search: ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 19),
  plus: ic('<path d="M12 5v14M5 12h14"/>', 18),
  minus: ic('<path d="M5 12h14"/>', 18),
  check: ic('<path d="M20 6 9 17l-5-5"/>', 18),
  back: ic('<path d="m15 18-6-6 6-6"/>'),
  next: ic('<path d="m9 18 6-6-6-6"/>'),
  x: ic('<path d="M18 6 6 18M6 6l12 12"/>'),
  info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>', 18),
  trash: ic('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>', 18),
  edit: ic('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', 18),
  print: ic('<path d="M6 9V2h12v7"/><rect x="6" y="14" width="12" height="8"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>'),
  image: ic('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>'),
  pdf: ic('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 15h6M9 18h4"/>'),
  excel: ic('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>'),
  share: ic('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'),
  sun: ic('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', 19),
  moon: ic('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>', 19),
  receipt: ic('<path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 1 1V2l-1 1-3-2-3 2-3-2-3 2-3-2z"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
  book: ic('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>'),
  clock: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  shield: ic('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
  upload: ic('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>'),
  download: ic('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'),
  gear: ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  logout: ic('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>', 18),
  flask: ic('<path d="M9 3h6M10 3v6L4.5 19a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 9V3"/><path d="M7 15h10"/>'),
  drop: ic('<path d="M12 2.7s-6 6.6-6 11.3a6 6 0 0 0 12 0c0-4.7-6-11.3-6-11.3z"/>'),
  layers: ic('<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>'),
  user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  lock: ic('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  alert: ic('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>', 18),
  tag: ic('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/>'),
  box: ic('<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>'),
  truck: ic('<path d="M1 3h15v13H1zM16 8h4l3 3v5h-7"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>'),
  wallet: ic('<rect x="2" y="5" width="20" height="15" rx="2"/><path d="M16 12h2M2 9h20"/>'),
  copy: ic('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', 18),
  phone: ic('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>', 18),
  chat: ic('<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z"/>', 18),
  cart: ic('<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>'),
  chev: ic('<path d="m9 18 6-6-6-6"/>', 18),
  wand: ic('<path d="m15 4 5 5M3 21l12-12M14 2v3M19 7h3M17 3l2 2"/>', 18)
};

/* Test field definitions — drives forms, Excel import and export */
const FIELDS = [
  { k: 'code', l: 'Code' },
  { k: 'short', l: 'Short Name' },
  { k: 'name', l: 'Test Name' },
  { k: 'cat', l: 'Category' },
  { k: 'price', l: 'Price', num: 1 },
  { k: 'tube', l: 'Tube' },
  { k: 'sample', l: 'Sample Type' },
  { k: 'vol', l: 'Volume (mL)', num: 1 },
  { k: 'sep', l: 'Separate Tube', bool: 1 },
  { k: 'plate', l: 'Media Plate', bool: 1 },
  { k: 'fast', l: 'Fasting (hrs)', num: 1 },
  { k: 'time', l: 'Best Time' },
  { k: 'tat', l: 'TAT' },
  { k: 'purpose', l: 'Clinical Purpose' },
  { k: 'type', l: 'Test Type / Method' },
  { k: 'prep', l: 'Patient Preparation' },
  { k: 'prec', l: 'Collection Precautions' },
  { k: 'handle', l: 'Handling & Transport' },
  { k: 'ref', l: 'Reference Range' },
  { k: 'notes', l: 'Notes' },
  { k: 'active', l: 'Active', bool: 1 }
];

/* ---------------- state ---------------- */
const DRAFT_KEY = 'lc_draft';
const S = {
  page: 'pos',
  cart: {}, acc: {}, accTouched: {}, coll: '', ovr: { t: '%', v: '' }, pt: {}, pay: { mode: 'Cash', paid: '' }, billId: null, billNo: null, draftId: null,
  q: '', cat: 'All', gq: '', gcat: 'All', aq: '', acat: 'All', hq: '',
  sel: new Set(), rview: 'both', bill: null, dirtyWhileTyping: false
};
function loadDraft() {
  try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY)); if (d) Object.assign(S, d); } catch (_) {}
  S.ovr = S.ovr || { t: '%', v: '' }; S.pay = S.pay || { mode: 'Cash', paid: '' }; S.pt = S.pt || {}; S.acc = S.acc || {}; S.cart = S.cart || {}; S.accTouched = S.accTouched || {};
}
const saveDraft = debounce(() => {
  localStorage.setItem(DRAFT_KEY, JSON.stringify({ cart: S.cart, acc: S.acc, accTouched: S.accTouched, coll: S.coll, ovr: S.ovr, pt: S.pt, pay: S.pay, billId: S.billId, billNo: S.billNo, draftId: S.draftId }));
}, 150);
function resetDraft() {
  Object.assign(S, { cart: {}, acc: {}, accTouched: {}, coll: '', ovr: { t: '%', v: '' }, pt: {}, pay: { mode: Store.settings.paymentModes[0] || 'Cash', paid: '' }, billId: null, billNo: null, draftId: null });
  localStorage.removeItem(DRAFT_KEY);
}

/* ---------------- UI primitives ---------------- */
let toastTimer;
function toast(msg, type = '') {
  const t = $('#toast');
  t.className = 'toast ' + type;
  t.innerHTML = esc(msg);
  requestAnimationFrame(() => t.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
function openSheet(html) {
  const sh = $('#sheet');
  sh.innerHTML = html;
  sh.scrollTop = 0;
  $('#sheetWrap').classList.add('open');
  document.body.classList.add('noscroll');
}
function closeSheet() {
  $('#sheetWrap').classList.remove('open');
  document.body.classList.remove('noscroll');
  if (S.dirtyWhileTyping) { S.dirtyWhileTyping = false; render(); }
}
const sheetOpen = () => $('#sheetWrap').classList.contains('open');
let dlgCancel = null;
function confirmDlg(title, msg, ok = 'Confirm', danger = false) {
  return new Promise((res) => {
    const d = $('#dialog');
    d.innerHTML = `<div class="dlg-back" data-r="0"></div><div class="dlg"><h4>${esc(title)}</h4><p>${msg}</p>
      <div class="dlg-act"><button class="btn ghost" data-r="0">Cancel</button><button class="btn ${danger ? 'danger' : 'pri'}" data-r="1">${esc(ok)}</button></div></div>`;
    d.classList.add('open');
    const finish = (v) => { d.classList.remove('open'); d.onclick = null; dlgCancel = null; res(v); };
    dlgCancel = () => finish(false);
    d.onclick = (e) => {
      const b = e.target.closest('[data-r]');
      if (!b) return;
      finish(b.dataset.r === '1');
    };
  });
}
function loadLib(key) {
  if (window[key]) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = LIB[key];
    s.onload = () => res();
    s.onerror = () => rej(new Error('Could not load export library. Check internet connection.'));
    document.head.appendChild(s);
  });
}
function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function busy(btn, fn) {
  const old = btn ? btn.innerHTML : null;
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin"></span>'; }
  try { return await fn(); }
  catch (e) { console.error(e); toast(e.message || 'Something went wrong', 'err'); }
  finally { if (btn) { btn.disabled = false; btn.innerHTML = old; } }
}
const fileSafe = (s) => String(s || 'file').replace(/[^\w\-]+/g, '_').slice(0, 60);
const allCats = () => [...new Set([...Store.tests.map((t) => t.cat).filter(Boolean)])].sort();
const emptyState = (icon, title, sub = '', extra = '') => `<div class="empty"><div class="em-ic">${icon}</div><h4>${esc(title)}</h4><div>${sub}</div>${extra}</div>`;

/* ======================================================================
   PWA INSTALL
   ====================================================================== */
let installEvt = null;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const canInstall = () => !isStandalone() && (!!installEvt || isIOS());
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvt = e;
  if (Store.ready && S.page === 'admin') render();
});
window.addEventListener('appinstalled', () => {
  installEvt = null;
  toast('HomeLab installed — open it from your home screen', 'ok');
  if (Store.ready) render();
});
function installBanner() {
  if (!canInstall() || localStorage.getItem('lc_install_hide') === '1') return '';
  return `<div class="install-card">
    <img src="icons/icon-192.png" alt="" width="46" height="46">
    <div class="ic-txt"><b>Install HomeLab</b><span>Home-screen app, full screen, works offline.</span></div>
    <button class="btn pri" data-act="install">Install</button>
    <button class="icon-btn sm plain ic-x" data-act="installHide" aria-label="Dismiss">${I.x}</button>
  </div>`;
}
async function doInstall() {
  if (installEvt) {
    const e = installEvt;
    installEvt = null;
    e.prompt();
    const r = await e.userChoice.catch(() => null);
    if (r && r.outcome === 'dismissed') installEvt = e; // keep it so the button still works
    renderTopbar();
    return;
  }
  const step = (n, t) => `<div class="ins-step"><span>${n}</span><div>${t}</div></div>`;
  const share = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13"/></svg>';
  openSheet(`<div class="sheet-head"><h3>Install HomeLab</h3><button class="icon-btn" data-act="closeSheet">${I.x}</button></div>
    <div class="install-hero"><img src="icons/icon-192.png" alt="" width="72" height="72"><div><b>HomeLab</b><span>Home Sample Collection</span></div></div>
    ${isIOS() ? `
      ${step(1, `Open this page in <b>Safari</b>.`)}
      ${step(2, `Tap the <b>Share</b> button ${share} at the bottom.`)}
      ${step(3, 'Scroll and tap <b>Add to Home Screen</b>.')}
      ${step(4, 'Tap <b>Add</b>. The HomeLab icon appears on your home screen.')}` : `
      ${step(1, 'Open the browser menu <b>⋮</b> (top-right in Chrome / Edge).')}
      ${step(2, 'Tap <b>Install app</b> or <b>Add to Home screen</b>.')}
      ${step(3, 'Confirm <b>Install</b>. The HomeLab icon appears on your home screen / desktop.')}
      <p class="hint">If you don't see the option, open the app in Chrome and use it for a few seconds first.</p>`}
    <div class="sheet-foot"><button class="btn pri" data-act="closeSheet">Got it</button></div>`);
}

/* ======================================================================
   SAVED DRAFTS — kept on this device, no expiry.
   A draft stores test ids + discounts, not prices: on resume every price
   (tests, accessories) is taken from the CURRENT test list / settings.
   ====================================================================== */
const DRAFTS_KEY = 'lc_drafts';
const getDrafts = () => { try { return JSON.parse(localStorage.getItem(DRAFTS_KEY)) || []; } catch (_) { return []; } };
const putDrafts = (d) => localStorage.setItem(DRAFTS_KEY, JSON.stringify(d.slice(0, 300)));
function stashDraft() {
  const c = calc();
  if (!c.items.length) return null;
  const d = JSON.parse(JSON.stringify({
    cart: S.cart, acc: S.acc, accTouched: S.accTouched, coll: S.coll, ovr: S.ovr, pt: S.pt, pay: S.pay, billId: S.billId, billNo: S.billNo
  }));
  Object.assign(d, {
    id: S.draftId || Store.uid(), savedAt: new Date().toISOString(), total: c.total,
    prices: Object.fromEntries(c.items.map((i) => [i.id, i.price])),
    names: Object.fromEntries(c.items.map((i) => [i.id, i.t.name]))
  });
  putDrafts([d, ...getDrafts().filter((x) => x.id !== d.id)]);
  return d;
}
function saveNamedDraft() {
  if (!stashDraft()) { toast('Nothing to save — add tests first', 'err'); return; }
  resetDraft(); S.bill = null;
  go('history');
  toast('Draft saved — open it anytime from Bills → Drafts', 'ok');
}
function draftStatus(d) {
  const ids = Object.keys(d.cart || {});
  const missing = ids.filter((id) => !testById(id));
  const changed = ids.filter((id) => testById(id) && d.prices && d.prices[id] !== undefined && num(testById(id).price) !== num(d.prices[id]));
  return { ids, missing, changed };
}
async function resumeDraft(id) {
  const d = getDrafts().find((x) => x.id === id);
  if (!d) return;
  if (Object.keys(S.cart).length && S.draftId !== id) {
    const ok = await confirmDlg('Open this draft?', 'The bill you are working on now will be saved to Drafts first.', 'Open draft');
    if (!ok) return;
    stashDraft();
  }
  const st = draftStatus(d);
  Object.assign(S, {
    cart: d.cart || {}, acc: d.acc || {}, accTouched: d.accTouched || {}, coll: d.coll ?? '', ovr: d.ovr || { t: '%', v: '' },
    pt: d.pt || {}, pay: d.pay || { mode: Store.settings.paymentModes[0] || 'Cash', paid: '' },
    billId: d.billId || null, billNo: d.billNo || null, draftId: d.id
  });
  st.missing.forEach((x) => delete S.cart[x]);
  if (S.ovr.t !== '%' && S.ovr.v !== '') applyOverall(); // re-split a fixed overall amount on current prices
  applyAutoAcc();
  saveDraft();
  go('bill');
  const msg = [st.changed.length ? `${st.changed.length} price(s) updated to current rates` : '', st.missing.length ? `${st.missing.length} deleted test(s) removed` : ''].filter(Boolean).join(' · ');
  toast(msg || 'Draft opened', msg ? '' : 'ok');
}
async function deleteDraft(id) {
  if (!(await confirmDlg('Delete draft?', 'This saved draft will be removed from this device.', 'Delete', true))) return;
  putDrafts(getDrafts().filter((x) => x.id !== id));
  if (S.draftId === id) S.draftId = null;
  render();
}
/* Load a generated bill back into the editor (same receipt no.; prices as billed, editable) */
async function editBill(b) {
  if (Object.keys(S.cart).length && S.billId !== b.id) {
    const ok = await confirmDlg('Edit this bill?', 'The bill you are working on now will be saved to Drafts first.', 'Edit bill');
    if (!ok) return;
    stashDraft();
  }
  const cart = {};
  b.items.forEach((it) => { if (testById(it.id)) cart[it.id] = { d: it.disc ? String(it.disc) : '', dt: 'amt' }; });
  const acc = {}, touched = {};
  (b.acc || []).forEach((a) => { acc[a.id] = a.qty; touched[a.id] = true; });
  Object.assign(S, {
    cart, acc, accTouched: touched, coll: b.coll ? String(b.coll) : '', ovr: { t: b.ovr?.t || '%', v: '' },
    pt: { ...(b.patient || {}) }, pay: { mode: b.payMode || 'Cash', paid: String(b.totals?.paid ?? '') },
    billId: b.id, billNo: b.no, draftId: null
  });
  saveDraft();
  go('bill');
  const gone = b.items.length - Object.keys(cart).length;
  toast(gone ? `${gone} test(s) no longer exist and were left out` : 'Bill loaded — current prices applied', gone ? 'err' : 'ok');
}

/* ======================================================================
   BILLING MATH
   ====================================================================== */
function calc() {
  const items = [];
  let gross = 0, itemDisc = 0;
  for (const [id, c] of Object.entries(S.cart)) {
    const t = testById(id);
    if (!t) continue;
    const price = num(t.price);
    let d = c.dt === '%' ? price * Math.min(num(c.d), 100) / 100 : num(c.d);
    d = Math.min(Math.max(d, 0), price);
    items.push({ id, t, price, disc: r2(d), net: r2(price - d) });
    gross += price; itemDisc += d;
  }
  // Overall discount is spread into each test's own discount (see applyOverall), so no separate deduction here.
  const od = 0;
  const testsNet = gross - itemDisc;
  const acc = Store.settings.accessories
    .filter((a) => num(S.acc[a.id]) > 0)
    .map((a) => ({ id: a.id, name: a.name, price: num(a.price), qty: num(S.acc[a.id]), total: r2(num(a.price) * num(S.acc[a.id])) }));
  const accTotal = acc.reduce((s, a) => s + a.total, 0);
  const coll = Math.max(0, num(S.coll));
  const total = r2(testsNet + accTotal + coll);
  const paidRaw = S.pay.paid;
  const paid = paidRaw === '' || paidRaw == null ? (S.pay.mode === 'Due' ? 0 : total) : Math.max(0, num(paidRaw));
  return {
    items, gross: r2(gross), itemDisc: r2(itemDisc), ovrDisc: r2(od), testsNet: r2(testsNet),
    acc, accTotal: r2(accTotal), coll: r2(coll), total, paid: r2(paid),
    due: r2(Math.max(total - paid, 0)), change: r2(Math.max(paid - total, 0))
  };
}

/* Spread the overall discount into every test's individual discount.
   % → same % on each test. Amount → split in proportion to price (whole Taka; last test takes the remainder).
   Each test's discount can still be edited by hand afterwards. */
function applyOverall() {
  const ids = Object.keys(S.cart).filter(testById);
  const raw = S.ovr.v;
  if (raw === '' || raw == null) { ids.forEach((id) => { S.cart[id] = { d: '', dt: '%' }; }); return; }
  const v = Math.max(0, num(raw));
  if (S.ovr.t === '%') {
    ids.forEach((id) => { S.cart[id] = { d: String(Math.min(v, 100)), dt: '%' }; });
    return;
  }
  const prices = ids.map((id) => num(testById(id).price));
  const gross = prices.reduce((a, b) => a + b, 0);
  const amt = Math.min(v, gross);
  let left = amt;
  ids.forEach((id, i) => {
    let share = i === ids.length - 1 ? left : Math.round(gross ? amt * prices[i] / gross : 0);
    share = Math.max(0, Math.min(share, prices[i], left));
    left -= share;
    S.cart[id] = { d: String(r2(share)), dt: 'amt' };
  });
}
/* Discount values for a test newly added while an overall discount is active */
function newItemDisc() {
  if (S.ovr.v === '' || S.ovr.v == null) return { d: '', dt: '%' };
  return S.ovr.t === '%' ? { d: String(Math.min(num(S.ovr.v), 100)), dt: '%' } : { d: '', dt: 'amt' };
}
function addToCart(id) {
  S.cart[id] = newItemDisc();
  if (S.ovr.t !== '%' && S.ovr.v !== '') applyOverall(); // re-split the fixed amount
  applyAutoAcc();
}
function removeFromCart(id) {
  delete S.cart[id];
  if (S.ovr.t !== '%' && S.ovr.v !== '') applyOverall();
  applyAutoAcc();
}
/* Default accessories: 1 tourniquet when any blood test is billed, 1 media plate per culture (C/S) test.
   Once the user changes an item's quantity by hand, it is no longer auto-managed for this bill. */
/* Accessories follow the selected tests automatically:
   tubes & containers from the tube guide, needle + tourniquet for any blood test, 1 media plate per C/S test.
   A quantity changed by hand stays as set for this bill ("Reset to auto" restores it). */
function autoAccQty() {
  const tests = Object.keys(S.cart).map(testById).filter(Boolean);
  const g = computeGuide(tests);
  const q = {};
  const add = (id, n) => { if (n > 0) q[id] = (q[id] || 0) + n; };
  [...g.blood, ...g.other].forEach((x) => { if (x.tube.billAs) add(x.tube.billAs, x.count); });
  if (g.bloodTubes) { add('needle', 1); add('tourniquet', 1); }
  add('mediaplate', tests.filter((t) => t.plate).length);
  return q;
}
function applyAutoAcc() {
  const q = autoAccQty();
  Store.settings.accessories.forEach((a) => {
    if (S.accTouched[a.id]) return;
    if (q[a.id]) S.acc[a.id] = q[a.id]; else delete S.acc[a.id];
  });
}

/* Collection guide: tubes needed, draw order, prep, precautions */
function computeGuide(tests, tubes = Store.settings.tubes) {
  const groups = {};
  for (const t of tests) {
    const tube = tubeOf(t.tube, tubes);
    const g = groups[tube.id] || (groups[tube.id] = { tube, vol: 0, sepCount: 0, shared: 0, tests: [] });
    g.tests.push(t.name);
    if (t.sep) g.sepCount++; else { g.shared++; g.vol += num(t.vol); }
  }
  const list = Object.values(groups).map((g) => {
    const cap = num(g.tube.capacity) || 5;
    const sharedTubes = g.shared ? Math.max(1, Math.ceil(r2(g.vol) / cap - 1e-9)) : 0;
    return { ...g, count: g.sepCount + sharedTubes };
  }).sort((a, b) => num(a.tube.order) - num(b.tube.order));
  const blood = list.filter((g) => g.tube.kind !== 'other' && g.tube.kind !== 'service');
  const other = list.filter((g) => g.tube.kind === 'other');
  const service = list.filter((g) => g.tube.kind === 'service').flatMap((g) => g.tests);
  const fast = tests.reduce((m, t) => Math.max(m, num(t.fast)), 0);
  const fastTests = tests.filter((t) => num(t.fast) > 0).map((t) => `${t.name} (${num(t.fast)} h)`);
  const timed = tests.filter((t) => t.time && !/^any/i.test(t.time)).map((t) => ({ name: t.name, time: t.time }));
  const notes = tests.filter((t) => t.prep || t.prec || t.handle);
  const txt = (t) => `${t.handle || ''} ${t.prec || ''}`;
  const cold = tests.some((t) => /\bice\b|chill|on ice/i.test(txt(t)));
  const light = tests.some((t) => /protect from light|PROTECT FROM LIGHT|foil|dark/i.test(txt(t)));
  const urgent = tests.some((t) => /STAT|URGENT/i.test(`${txt(t)} ${t.tat || ''}`));
  const noFridge = tests.filter((t) => /never refrigerate|do not refrigerate|NOT refrigerate/i.test(txt(t))).map((t) => t.name);
  const bloodTubes = blood.reduce((s, g) => s + g.count, 0);
  return { blood, other, service, fast, fastTests, timed, notes, cold, light, urgent, noFridge, bloodTubes };
}

function kitList(g) {
  const k = [];
  if (g.bloodTubes) {
    g.blood.forEach((b) => k.push(`${b.count} × ${b.tube.name}`));
    k.push('Needle (21G/23G) + holder, 1 spare', 'Butterfly set (difficult vein / child)', 'Tourniquet', 'Alcohol / chlorhexidine swabs', 'Dry cotton / gauze & plaster', 'Gloves (2 pairs)', 'Sharps container');
  }
  g.other.forEach((o) => k.push(`${o.count} × ${o.tube.name}`));
  k.push('Pre-printed labels & marker', 'Specimen transport box / zip bag');
  if (g.cold) k.push('Ice pack / cool box');
  if (g.light) k.push('Aluminium foil / dark bag (light-sensitive)');
  if (g.blood.some((b) => b.tube.id === 'culture')) k.push('Chlorhexidine 2% skin prep (culture)');
  k.push('Receipt copy for patient');
  return k;
}

const SNAP_KEYS = ['id', 'code', 'short', 'plate', 'name', 'cat', 'price', 'tube', 'sample', 'vol', 'sep', 'fast', 'time', 'tat', 'prep', 'prec', 'handle'];
const snapTest = (t) => Object.fromEntries(SNAP_KEYS.map((k) => [k, t[k] ?? '']));

/* ======================================================================
   RENDER CORE
   ====================================================================== */
const TABS = [
  { id: 'pos', l: 'Billing', i: I.receipt },
  { id: 'guide', l: 'Test Guide', i: I.book },
  { id: 'history', l: 'Bills', i: I.clock },
  { id: 'admin', l: 'Admin', i: I.shield }
];
const PAGE_TAB = { pos: 'pos', bill: 'pos', receipt: 'pos', guide: 'guide', history: 'history', admin: 'admin' };
const PAGES = {
  pos: () => pagePOS(), bill: () => pageBill(), receipt: () => pageReceipt(),
  guide: () => pageGuide(), history: () => pageHistory(), admin: () => pageAdmin()
};

/* In-app navigation stack.
   - Main tabs (Billing, Guide, Bills, Admin): Back goes to Billing.
   - Sub pages (Bill, Receipt, …): Back returns to the page they were opened from.
   - Phone / browser Back closes a dialog or sheet first, then goes back a page,
     and on the Billing home asks for a second press before leaving the app. */
const TAB_PAGES = ['pos', 'guide', 'history', 'admin'];
const NAV = { stack: [], exitArmed: false };
function go(page, opts = {}) {
  if (page === S.page) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (opts.reset) NAV.stack = [];
  else if (TAB_PAGES.includes(page)) NAV.stack = page === 'pos' ? [] : ['pos'];
  else if (NAV.stack[NAV.stack.length - 1] !== S.page) NAV.stack.push(S.page);
  S.page = page;
  render(true);
}
/* Returns true if something was closed / navigated back */
function appBack() {
  if ($('#dialog').classList.contains('open')) { if (dlgCancel) dlgCancel(); return true; }
  if (sheetOpen()) { closeSheet(); return true; }
  if (S.page === 'admin' && S.sel.size) { S.sel.clear(); renderAdminList(); renderBottom(); return true; }
  if (NAV.stack.length) {
    let prev = NAV.stack.pop();
    if (prev === 'bill' && !Object.keys(S.cart).length) prev = NAV.stack.pop() || 'pos';
    if (prev === 'receipt' && !S.bill) prev = NAV.stack.pop() || 'pos';
    S.page = prev;
    render(true);
    return true;
  }
  if (S.page !== 'pos') { S.page = 'pos'; render(true); return true; }
  return false;
}
/* Browsers ignore history entries added without a user tap, so a "guard" entry is added
   on every tap, as many as Back presses the current screen needs. */
const NAVH = { guards: 0 };
function neededGuards() {
  return NAV.stack.length + (sheetOpen() ? 1 : 0) + ($('#dialog').classList.contains('open') ? 1 : 0) + (S.page === 'admin' && S.sel.size ? 1 : 0) + (S.page !== 'pos' && !NAV.stack.length ? 1 : 0) + 1;
}
function ensureGuards() {
  const need = Math.min(neededGuards(), 12);
  while (NAVH.guards < need) { history.pushState({ hl: 'guard' }, ''); NAVH.guards++; }
}
function initBackHandling() {
  history.replaceState({ hl: 'root' }, '');
  ensureGuards();
  ['click', 'keydown', 'touchend'].forEach((ev) => document.addEventListener(ev, () => setTimeout(ensureGuards, 0), true));
  window.addEventListener('popstate', () => {
    NAVH.guards = Math.max(0, NAVH.guards - 1);
    if (appBack()) { NAV.exitArmed = false; return; }
    if (!NAV.exitArmed) {
      NAV.exitArmed = true;
      toast('Press back again to exit');
      setTimeout(() => { NAV.exitArmed = false; }, 2500);
      return;
    }
    if (NAVH.guards > 0) { const n = NAVH.guards + 1; NAVH.guards = 0; history.go(-n); }
  });
}
function render(scrollTop = false) {
  if (!Store.ready) return;
  const v = $('#view');
  v.innerHTML = PAGES[S.page]();
  v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
  mount();
  renderTopbar(); renderTabbar(); renderBottom();
  if (scrollTop) window.scrollTo({ top: 0 });
}
function mount() {
  if (S.page === 'pos') renderPOSList();
  if (S.page === 'guide') renderGuideList();
  if (S.page === 'history') renderHistoryList();
  if (S.page === 'admin' && Store.isAdmin()) renderAdminList();
  if (S.page === 'bill') { updateBill(); renderPtSug(); }
  if (S.page === 'receipt') setTimeout(prepareSlip, 300);
}
function syncStatus() {
  if (Store.mode === 'local') return { cls: 'local', l: 'Local' };
  return navigator.onLine ? { cls: 'ok', l: 'Cloud' } : { cls: 'off', l: 'Offline' };
}
function renderTopbar() {
  const sub = { pos: Store.settings.tagline || 'Home Sample Collection', bill: 'Review bill', receipt: 'Requisition slip', guide: 'Master test guide', history: 'Bill history', admin: 'Admin console' }[S.page];
  const back = S.page !== 'pos';
  const nCart = Object.keys(S.cart).filter(testById).length;
  const st = syncStatus();
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  $('#topbar').innerHTML = `
    ${back ? `<button class="icon-btn" data-act="back" aria-label="Back" title="Back">${I.back}</button>` : `<img class="logo" src="icons/icon.svg" alt="HomeLab" data-act="home">`}
    <div class="tb-title"><div class="tb-name">${esc(Store.settings.labName)}</div><div class="tb-sub">${esc(sub)}</div></div>
    <span class="pill ${st.cls}" title="${Store.mode === 'local' ? 'Data saved on this device only' : 'Synced with Firebase'}">${st.l}</span>
    <button class="icon-btn cart-btn ${nCart ? '' : 'is-empty'}" data-act="cartGo" aria-label="Open bill (${nCart} tests)" title="Current bill">${I.cart}${nCart ? `<span class="cnt">${nCart}</span>` : ''}</button>
    <button class="icon-btn" data-act="theme" aria-label="Toggle theme">${dark ? I.sun : I.moon}</button>`;
}
function renderTabbar() {
  const active = PAGE_TAB[S.page];
  const n = Object.keys(S.cart).length;
  $('#tabbar').innerHTML = TABS.map((t) => `
    <button class="tab ${active === t.id ? 'on' : ''}" data-act="tab" data-id="${t.id}">
      <span class="ti">${t.i}</span>${t.l}
      ${t.id === 'pos' && n && S.page !== 'pos' ? `<span class="badge-dot">${n}</span>` : ''}
    </button>`).join('');
}
function renderBottom() {
  const bb = $('#bottombar');
  const n = Object.keys(S.cart).length;
  let html = '';
  if (S.page === 'pos' && n) {
    const c = calc();
    html = `<button class="cartbar" data-act="goBill">
      <span class="cb-count">${n}</span>
      <span class="cb-txt">${n} test${n > 1 ? 's' : ''} selected<small>Tap to review bill & discounts</small></span>
      <span class="cb-total">${money(c.total)}</span>${I.next}</button>`;
  } else if (S.page === 'bill' && n) {
    html = `<div class="cartbar"><span class="cb-txt">Grand total<small id="bbSub"></small></span>
      <span class="cb-total" id="bbTotal"></span>
      <button class="btn" data-act="generate">${S.billId ? 'Update' : 'Generate'} ${I.next}</button></div>`;
  } else if (S.page === 'admin' && Store.isAdmin() && S.sel.size) {
    const k = S.sel.size;
    html = `<div class="selbar"><button class="icon-btn sm plain" data-act="selClear">${I.x}</button>
      <span class="sb-n">${k} selected</span>
      ${k === 1 ? `<button class="btn soft" data-act="selEdit">${I.edit}</button>` : ''}
      <button class="btn soft" data-act="bulkEdit">${I.layers} Bulk</button>
      <button class="btn danger-soft ${k > 10 ? 'disabled' : ''}" data-act="selDelete">${I.trash}</button></div>`;
  }
  bb.innerHTML = html;
  bb.classList.toggle('show', !!html);
  if (S.page === 'bill') updateBill();
}

/* ======================================================================
   POS — test picker
   ====================================================================== */
function catChips(active, act, source) {
  const counts = {};
  source.forEach((t) => { counts[t.cat || 'Other'] = (counts[t.cat || 'Other'] || 0) + 1; });
  const cats = Object.keys(counts).sort();
  return [`<button class="chip ${active === 'All' ? 'on' : ''}" data-act="${act}" data-v="All">All <small>${source.length}</small></button>`]
    .concat(cats.map((c) => `<button class="chip ${active === c ? 'on' : ''}" data-act="${act}" data-v="${esc(c)}">${esc(c)} <small>${counts[c]}</small></button>`)).join('');
}
function searchBox(key, ph) {
  return `<div class="search">${I.search}<input type="search" data-in="${key}" placeholder="${esc(ph)}" value="${esc(S[key])}" autocomplete="off" enterkeyhint="search" />
    ${S[key] ? `<button class="clear" data-act="clearQ" data-k="${key}">${I.x}</button>` : ''}</div>`;
}
function matchQ(t, q) {
  if (!q) return true;
  const s = `${t.name} ${t.short || ""} ${t.code} ${t.cat} ${t.sample}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => s.includes(w));
}
function pagePOS() {
  S.posAnimated = false;
  const act = Store.tests.filter((t) => t.active !== false);
  const nd = getDrafts().length;
  return `${searchBox('q', 'Search test name or code…')}
    ${nd ? `<button class="btn soft block" style="margin-top:10px" data-act="goDrafts">${I.clock} ${nd} saved draft${nd > 1 ? 's' : ''} — tap to continue</button>` : ''}
    <div class="chips" id="posCats">${catChips(S.cat, 'cat', act)}</div>
    <div id="posList"></div>`;
}
const posMetaInner = (n) => `<span>${n} tests</span>${Object.keys(S.cart).length ? `<button class="badge pri" data-act="clearCart">Clear selection</button>` : ''}`;
function renderPOSList() {
  const el = $('#posList');
  if (!el) return;
  const list = smartSort(Store.tests.filter((t) => t.active !== false && (S.cat === 'All' || (t.cat || 'Other') === S.cat) && matchQ(t, S.q)), new Set(Object.keys(S.cart)));
  const used = usageMap();
  if (!Store.tests.length) { el.innerHTML = emptyState(I.flask, 'No tests yet', 'Admin: sign in and add tests.'); return; }
  if (!list.length) { el.innerHTML = emptyState(I.search, 'No match', 'Try another name or code.'); return; }
  el.innerHTML = `<div class="list-meta" data-n="${list.length}">${posMetaInner(list.length)}</div>
    <div class="list grid2">${list.map((t, i) => {
      const sel = !!S.cart[t.id];
      const tb = tubeOf(t.tube);
      const n = used.get(t.id) || 0;
      return `<div class="titem ${sel ? 'sel' : ''}" data-act="toggle" data-id="${t.id}" style="${S.posAnimated ? 'animation:none' : `animation-delay:${Math.min(i, 12) * 16}ms`}">
        <span class="tdot" style="--c:${esc(tb.color)}"></span>
        <div class="tmain"><div class="tname">${esc(t.name)}</div>
          <div class="tsub">${n ? `<span class="tag used">${n}× used</span>` : isCommon(t) ? '<span class="tag">Common</span>' : ''}${num(t.fast) ? `<span class="tag fast">Fasting ${num(t.fast)}h</span>` : ''}${t.short && t.short !== t.name ? esc(t.short) + ' · ' : ''}${esc(tb.name)}</div></div>
        <button class="tinfo" data-act="info" data-id="${t.id}" aria-label="Details">${I.info}</button>
        <div class="tprice">${money(t.price)}</div>
        <span class="tadd">${sel ? I.check : I.plus}</span>
      </div>`;
    }).join('')}</div>`;
  S.posAnimated = true;
}

/* ======================================================================
   BILL PAGE
   ====================================================================== */
function pageBill() {
  const c = calc();
  if (!c.items.length) return emptyState(I.receipt, 'No tests selected', 'Pick tests from the billing list first.', `<br><button class="btn pri" data-act="tab" data-id="pos">Select tests</button>`);
  const st = Store.settings;
  const pt = S.pt;
  const sexBtn = (v) => `<button class="${pt.sex === v ? 'on' : ''}" data-act="sex" data-v="${v}">${v}</button>`;
  return `
  <div class="card">
    <div class="card-h"><span class="ch-ic">${I.user}</span><h3>Patient</h3><button class="link-btn" data-act="ptBook">Previous patients</button></div>
    <label class="field"><span>Name</span><input data-in="pt.name" value="${esc(pt.name)}" placeholder="Patient name" autocomplete="off"></label>
    <div class="row2">
      <label class="field"><span>Age</span><input data-in="pt.age" value="${esc(pt.age)}" placeholder="e.g. 45 Y" inputmode="text"></label>
      <div class="field"><span>Sex</span><div class="seg full">${sexBtn('M')}${sexBtn('F')}${sexBtn('Other')}</div></div>
    </div>
    <div class="row2">
      <label class="field"><span>Phone</span><input data-in="pt.phone" value="${esc(pt.phone)}" placeholder="01XXXXXXXXX" inputmode="tel"></label>
      <label class="field"><span>Ref. Doctor</span><input data-in="pt.ref" value="${esc(pt.ref)}" placeholder="Dr. …"></label>
    </div>
    <div id="ptSug"></div>
    <label class="field"><span>Collection address</span><input data-in="pt.address" value="${esc(pt.address)}" placeholder="House, road, area"></label>
  </div>

  <div class="card">
    <div class="card-h"><span class="ch-ic">${I.flask}</span><h3>Tests (${c.items.length})</h3><button class="btn soft" style="padding:7px 12px" data-act="tab" data-id="pos">${I.plus} Add</button></div>
    ${c.items.map((it) => {
      const cc = S.cart[it.id];
      return `<div class="bline">
        <span class="tdot" style="--c:${esc(tubeOf(it.t.tube).color)}"></span>
        <div class="bl-main"><div class="bl-name">${esc(it.t.name)}${it.t.plate ? ' <span class="badge pri">C/S</span>' : ''}</div>
          <div class="bl-sub">${money(it.price)}
            <span class="dinp"><input data-in="idisc" data-id="${it.id}" value="${esc(cc.d)}" placeholder="Disc" inputmode="decimal"><button data-act="idt" data-id="${it.id}">${cc.dt === '%' ? '%' : esc(cur())}</button></span>
          </div></div>
        <div class="bl-net" id="net-${it.id}">${it.disc ? `<s>${money(it.price)}</s>` : ''}${money(it.net)}</div>
        <button class="icon-btn sm plain" data-act="rmItem" data-id="${it.id}" aria-label="Remove">${I.x}</button>
      </div>`;
    }).join('')}
  </div>

  <div class="card">
    <div class="card-h"><span class="ch-ic">${I.tag}</span><h3>Overall discount</h3>
      <div class="seg"><button class="${S.ovr.t === '%' ? 'on' : ''}" data-act="ovrT" data-v="%">%</button><button class="${S.ovr.t !== '%' ? 'on' : ''}" data-act="ovrT" data-v="amt">${esc(cur())}</button></div></div>
    <label class="field" style="margin:0"><input data-in="ovr" value="${esc(S.ovr.v)}" placeholder="${S.ovr.t === '%' ? 'Discount %' : 'Discount amount'}" inputmode="decimal"></label>
    <div class="chips wrap" style="padding-bottom:0">${['', 20, 25, 30, 35, 40].map((p) => `<button class="chip ${(p === '' ? S.ovr.v === '' || S.ovr.v == null : S.ovr.t === '%' && S.ovr.v !== '' && num(S.ovr.v) === p) ? 'on' : ''}" data-act="ovrQuick" data-v="${p}">${p === '' ? 'None' : p + '%'}</button>`).join('')}</div>
    <div class="hint" style="margin-top:8px">Spread into each test's discount above — adjust any test by hand afterwards. Accessories & collection charge are excluded.</div>
  </div>

  <div class="card">
    <div class="card-h"><span class="ch-ic">${I.box}</span><h3>Accessories</h3>${Object.keys(S.accTouched).length ? `<button class="link-btn" data-act="accReset">Reset to auto</button>` : '<span class="badge ok">Auto</span>'}</div>
    <div id="tubePrev" class="tubeprev" style="margin-bottom:6px"></div>
    <div class="hint" style="margin-bottom:4px">Added from the selected tests. Change any quantity with − / +.</div>
    ${st.accessories.length ? st.accessories.map((a) => {
      const q = num(S.acc[a.id]);
      return `<div class="acc-row ${q ? 'has' : ''}" id="acc-${esc(a.id)}">
        <div class="ar-main"><div class="ar-name">${esc(a.name)}</div><div class="ar-price">${money(a.price)} each</div></div>
        <div class="stepper"><button data-act="accM" data-id="${esc(a.id)}">${I.minus}</button><span>${q}</span><button data-act="accP" data-id="${esc(a.id)}">${I.plus}</button></div>
      </div>`;
    }).join('') : '<div class="hint">No accessories configured. Add them in Admin → Settings.</div>'}
  </div>

  <div class="card">
    <div class="card-h"><span class="ch-ic">${I.truck}</span><h3>Home collection charge</h3></div>
    <div class="chips wrap" id="collChips">${collChips()}</div>
    <label class="field" style="margin:10px 0 0"><input data-in="coll" value="${esc(S.coll)}" placeholder="Custom amount" inputmode="decimal"></label>
  </div>

  <div class="card">
    <div class="card-h"><span class="ch-ic">${I.wallet}</span><h3>Payment</h3></div>
    <div class="chips wrap" style="padding-top:0">${st.paymentModes.map((m) => `<button class="chip ${S.pay.mode === m ? 'on' : ''}" data-act="payMode" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>
    <label class="field" style="margin:10px 0 0"><span>Amount received</span><input data-in="paid" value="${esc(S.pay.paid)}" placeholder="Full payment" inputmode="decimal"></label>
  </div>

  <div class="card summary" id="billSum"></div>
  <div style="display:flex;gap:10px;margin-top:14px">
    <button class="btn danger-soft" data-act="clearCart" aria-label="Clear">${I.trash}</button>
    <button class="btn" data-act="saveDraftNamed">${I.download} Save draft</button>
    <button class="btn pri lg" style="flex:1" data-act="generate">${I.receipt} ${S.billId ? 'Update slip' : 'Generate slip'}</button>
  </div>`;
}
function collChips() {
  const v = num(S.coll);
  return [0, ...Store.settings.collectionChips].map((x) =>
    `<button class="chip ${S.coll !== '' && v === num(x) ? 'on' : ''}" data-act="coll" data-v="${x}">${num(x) ? money(x) : 'None'}</button>`).join('');
}
function updateBill() {
  const sum = $('#billSum');
  const c = calc();
  if (sum) {
    sum.innerHTML = `
      <div class="sr"><span>Tests (${c.items.length})</span><span>${money(c.gross)}</span></div>
      ${c.accTotal ? `<div class="sr"><span>Accessories</span><span>${money(c.accTotal)}</span></div>` : ''}
      ${c.coll ? `<div class="sr"><span>Collection charge</span><span>${money(c.coll)}</span></div>` : ''}
      ${c.itemDisc ? `
      <div class="sr sub"><span>Total amount</span><span>${money(c.total + c.itemDisc)}</span></div>
      <div class="sr minus"><span>Discount${S.ovr.v !== '' ? (S.ovr.t === '%' ? ` (${num(S.ovr.v)}% on tests)` : ' (on tests)') : ''}</span><span>${money(c.itemDisc)}</span></div>
      <div class="sr tot"><span>After discount</span><span>${money(c.total)}</span></div>` : `
      <div class="sr tot"><span>Total amount</span><span>${money(c.total)}</span></div>`}
      <div class="sr sm"><span>Paid · ${esc(S.pay.mode)}</span><span>${money(c.paid)}</span></div>
      ${c.due ? `<div class="sr sm"><span>Due</span><span>${money(c.due)}</span></div>` : ''}
      ${c.change ? `<div class="sr sm"><span>Return change</span><span>${money(c.change)}</span></div>` : ''}
      ${c.itemDisc + c.ovrDisc ? `<div class="note">Total savings ${money(c.itemDisc + c.ovrDisc)}</div>` : ''}`;
  }
  c.items.forEach((it) => {
    const n = $('#net-' + it.id);
    if (n) n.innerHTML = `${it.disc ? `<s>${money(it.price)}</s>` : ''}${money(it.net)}`;
  });
  const tp = $('#tubePrev');
  if (tp) {
    const g = computeGuide(c.items.map((i) => i.t));
    tp.innerHTML = [...g.blood, ...g.other].map((x) => `<span class="tubechip"><span class="tdot" style="--c:${esc(x.tube.color)}"></span>${esc(x.tube.name)} <b>×${x.count}</b></span>`).join('');
  }
  const bt = $('#bbTotal'); if (bt) bt.textContent = money(c.total);
  const bs = $('#bbSub'); if (bs) bs.textContent = c.due ? `Due ${money(c.due)}` : `${c.items.length} tests`;
}

function autoFillAccessories() {
  const tests = Object.keys(S.cart).map(testById).filter(Boolean);
  const g = computeGuide(tests);
  const accIds = new Set(Store.settings.accessories.map((a) => a.id));
  const next = {};
  [...g.blood, ...g.other].forEach((x) => { if (x.tube.billAs && accIds.has(x.tube.billAs)) next[x.tube.billAs] = (next[x.tube.billAs] || 0) + x.count; });
  if (g.bloodTubes && accIds.has('needle')) next.needle = 1;
  S.acc = next;
  S.accTouched = {};
  applyAutoAcc();
  saveDraft();
  render();
  toast('Accessories filled from tube guide', 'ok');
}

function generateBill() {
  const c = calc();
  if (!c.items.length) { toast('Select at least one test', 'err'); return; }
  const st = Store.settings;
  const id = S.billId || Store.uid();
  const no = S.billNo || Store.nextInvoiceNo();
  const prev = S.billId ? Store.bills().find((b) => b.id === S.billId) : null;
  const tests = c.items.map((i) => snapTest(i.t));
  const bill = {
    id, no, date: prev?.date || new Date().toISOString(), updated: S.billId ? new Date().toISOString() : null,
    lab: { labName: st.labName, tagline: st.tagline, address: st.address, phone: st.phone, footer: st.receiptFooter, currency: cur() },
    patient: { ...S.pt },
    items: c.items.map((i) => ({ id: i.id, code: i.t.code, short: i.t.short || '', name: i.t.name, price: i.price, disc: i.disc, net: i.net, discLabel: S.cart[i.id].dt === '%' && num(S.cart[i.id].d) ? `${num(S.cart[i.id].d)}%` : '' })),
    acc: c.acc, coll: c.coll,
    ovr: { t: S.ovr.t, v: num(S.ovr.v), amt: c.ovrDisc },
    totals: { gross: c.gross, itemDisc: c.itemDisc, ovrDisc: c.ovrDisc, testsNet: c.testsNet, accTotal: c.accTotal, coll: c.coll, total: c.total, paid: c.paid, due: c.due, change: c.change },
    payMode: S.pay.mode,
    tests, tubes: st.tubes
  };
  Store.saveBill(bill);
  if (S.draftId) { putDrafts(getDrafts().filter((x) => x.id !== S.draftId)); S.draftId = null; }
  S.billId = id; S.billNo = no;
  saveDraft();
  S.bill = bill;
  go('receipt');
  toast(prev ? 'Slip updated' : 'Slip generated', 'ok');
}

/* ======================================================================
   RECEIPT + COLLECTION GUIDE DOCUMENT
   ====================================================================== */
function receiptHTML(b) {
  const c = b.lab.currency;
  const m = (n) => money(n, c);
  const p = b.patient || {};
  const T = b.totals;
  return `<div class="d-sec">
    <div class="slip-head"><div class="slip-title">Test Requisition Slip</div>
      <div class="slip-no"><b>${esc(b.no)}</b>${fmtDate(b.date)}</div></div>
    <div class="d-meta">
      <div><b>Patient:</b> ${esc(p.name || '—')}</div><div><b>Age/Sex:</b> ${esc(p.age || '—')} / ${esc(p.sex || '—')}</div>
      <div><b>Phone:</b> ${esc(p.phone || '—')}</div><div><b>Ref. by:</b> ${esc(p.ref || '—')}</div>
      ${p.address ? `<div style="grid-column:1/-1"><b>Address:</b> ${esc(p.address)}</div>` : ''}
    </div>
    <table><thead><tr><th>#</th><th>Test</th><th class="r">Price</th><th class="r">Disc</th><th class="r">Net</th></tr></thead><tbody>
      ${b.items.map((it, i) => `<tr><td>${i + 1}</td><td>${esc(it.name)}${it.short && it.short !== it.name ? ` <span class="muted">(${esc(it.short)})</span>` : ''}</td><td class="r">${m(it.price)}</td><td class="r">${it.disc ? m(it.disc) + (it.discLabel ? `<br><span class="muted">${it.discLabel}</span>` : '') : '—'}</td><td class="r">${m(it.net)}</td></tr>`).join('')}
    </tbody></table>
    ${b.acc.length ? `<div class="d-sub-h">Accessories</div><table><thead><tr><th>Item</th><th class="c">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>
      ${b.acc.map((a) => `<tr><td>${esc(a.name)}</td><td class="c">${a.qty}</td><td class="r">${m(a.price)}</td><td class="r">${m(a.total)}</td></tr>`).join('')}</tbody></table>` : ''}
    <div class="d-tot">
      <div><span>Tests</span><span>${m(T.gross)}</span></div>
      ${T.accTotal ? `<div><span>Accessories</span><span>${m(T.accTotal)}</span></div>` : ''}
      ${T.coll ? `<div><span>Home collection charge</span><span>${m(T.coll)}</span></div>` : ''}
      ${T.itemDisc + T.ovrDisc ? `
      <div class="st"><span>Total amount</span><span>${m(T.total + T.itemDisc + T.ovrDisc)}</span></div>
      <div><span>Discount${b.ovr && b.ovr.v ? (b.ovr.t === '%' ? ` (${b.ovr.v}% on tests)` : ' (on tests)') : ''}</span><span>− ${m(T.itemDisc + T.ovrDisc)}</span></div>
      <div class="gt"><span>After discount</span><span>${m(T.total)}</span></div>` : `
      <div class="gt"><span>Total amount</span><span>${m(T.total)}</span></div>`}
      <div><span>Paid (${esc(b.payMode)})</span><span>${m(T.paid)}</span></div>
      ${T.due ? `<div class="due"><span>Due</span><span>${m(T.due)}</span></div>` : ''}
      ${T.change ? `<div><span>Change returned</span><span>${m(T.change)}</span></div>` : ''}
    </div>
    <div class="d-sign"><span>Patient signature</span><span>Collected by</span></div>
    <div class="d-foot">${esc(b.lab.footer || '')}${b.updated ? `<br>Updated ${fmtDate(b.updated)}` : ''}</div>
  </div>`;
}

/* Notes that repeat across many tests (generic advice) are hidden; only test-specific points remain. */
let _common = { n: -1, set: new Set() };
function commonTexts() {
  if (_common.n === Store.tests.length) return _common.set;
  const c = new Map();
  Store.tests.forEach((t) => ['prep', 'prec', 'handle'].forEach((k) => { const v = String(t[k] || '').trim(); if (v) c.set(v, (c.get(v) || 0) + 1); }));
  _common = { n: Store.tests.length, set: new Set([...c].filter(([, n]) => n >= 4).map(([v]) => v)) };
  return _common.set;
}
const GENERIC_RX = /^(no (fasting|special preparation)( needed| required)?\.?|no preparation\.?|universal precautions.*|avoid hemolysis\.?|—|-)$/i;
function specificNotes(t) {
  const cs = commonTexts();
  const out = [];
  const add = (label, v) => { v = String(v || '').trim(); if (!v || cs.has(v) || GENERIC_RX.test(v)) return; out.push([label, v]); };
  if (t.time && !/^any/i.test(t.time)) out.push(['When', t.time]);
  add('Patient', t.prep); add('Collect', t.prec); add('Handle', t.handle);
  return out;
}
function kitItems(g, tests) {
  const k = [];
  const short = (n) => String(n).replace(/\s*\(.*\)\s*/g, '').replace(/ Top$/, '');
  g.blood.forEach((b) => k.push({ key: 't_' + b.tube.id, q: b.count, l: short(b.tube.name), c: b.tube.color }));
  g.other.forEach((o) => k.push({ key: 'o_' + o.tube.id, q: o.count, l: short(o.tube.name), c: o.tube.color }));
  const plates = tests.filter((t) => t.plate).length;
  if (plates) k.push({ key: 'plate', q: plates, l: 'Media plate' });
  if (g.bloodTubes) {
    k.push({ key: 'needle', q: 2, l: 'Needle + holder (1 spare)' }, { key: 'tq', q: 1, l: 'Tourniquet' }, { key: 'swab', q: 2, l: 'Alcohol swabs' },
      { key: 'cotton', q: 1, l: 'Cotton & plaster' }, { key: 'gloves', q: 2, l: 'Gloves (pairs)' }, { key: 'sharps', q: 1, l: 'Sharps box' });
  }
  const containers = g.bloodTubes + g.other.reduce((s, o) => s + o.count, 0) + plates;
  if (containers) k.push({ key: 'labels', q: containers, l: 'Labels' });
  if (g.blood.some((b) => b.tube.id === 'culture')) k.push({ key: 'chx', q: 1, l: 'Chlorhexidine prep' });
  if (g.cold) k.push({ key: 'ice', q: 1, l: 'Ice pack / cool box' });
  if (g.light) k.push({ key: 'foil', q: 1, l: 'Foil / dark bag' });
  return k;
}
const kitKey = (b) => 'lc_kit_' + b.id;
const kitDone = (b) => { try { return new Set(JSON.parse(localStorage.getItem(kitKey(b))) || []); } catch (_) { return new Set(); } };
function guideHTML(b) {
  const tests = b.tests || [];
  const g = computeGuide(tests, b.tubes || Store.settings.tubes);
  const kit = kitItems(g, tests);
  const done = kitDone(b);
  const nDone = kit.filter((x) => done.has(x.key)).length;
  const notes = tests.map((t) => ({ t, n: specificNotes(t) })).filter((x) => x.n.length);
  const tubeWord = `${g.bloodTubes} tube${g.bloodTubes === 1 ? '' : 's'}`;
  const sum = [g.bloodTubes ? tubeWord : '', g.other.length ? `${g.other.reduce((s, o) => s + o.count, 0)} container` : '', g.fast ? `fasting ${g.fast} h` : 'no fasting'].filter(Boolean).join(' · ');
  const flags = [
    g.fast ? `<span class="flag warn">${I.clock} Fasting ${g.fast} h — ${esc(g.fastTests.map((x) => x.replace(/ \(\d+ h\)$/, '')).join(', '))}</span>` : `<span class="flag ok">${I.check} No fasting</span>`,
    g.urgent ? `<span class="flag bad">${I.alert} Urgent — deliver immediately</span>` : '',
    g.noFridge.length ? `<span class="flag warn">Do not refrigerate: ${esc(g.noFridge.join(', '))}</span>` : '',
    g.light ? '<span class="flag">Protect from light</span>' : '',
    g.cold ? '<span class="flag">Keep on ice</span>' : '',
    g.service.length ? `<span class="flag">No specimen: ${esc(g.service.join(', '))}</span>` : ''
  ].join('');
  const row = (x, i) => `<div class="draw-row">
      <span class="n">${i === null ? '•' : i + 1}</span><span class="tubeico" style="--c:${esc(x.tube.color)}"></span>
      <div><b>${esc(x.tube.name)}</b><small>${esc(x.tests.join(', '))}</small></div>
      <div class="q">×${x.count}${x.tube.inversions && x.tube.inversions !== '—' ? `<small>invert ${esc(x.tube.inversions)}</small>` : ''}</div></div>`;
  return `<details class="guide" ${S.guideOpen ? 'open' : ''} data-guide>
    <summary><span class="g-ic">${I.flask}</span><span class="g-t"><b>Collection guide</b><small>${esc(sum)} · tap to ${S.guideOpen ? 'close' : 'open'}</small></span><span class="chev">${I.chev}</span></summary>
    <div class="g-body">
      <div class="flags">${flags}</div>
      ${g.blood.length ? `<div class="g-h">Draw in this order<small>${tubeWord}</small></div><div class="draw">${g.blood.map(row).join('')}</div>` : ''}
      ${g.other.length ? `<div class="g-h">Other specimens</div><div class="draw">${g.other.map((x) => row(x, null)).join('')}</div>` : ''}
      ${kit.length ? `<div class="g-h">Pack the kit<small id="kitCount">${nDone}/${kit.length} packed</small></div>
      <div class="kit-grid">${kit.map((x) => `<button class="kit-tile ${done.has(x.key) ? 'done' : ''}" data-act="kit" data-k="${x.key}" data-b="${b.id}">
        ${x.c ? `<span class="kcap" style="--c:${esc(x.c)}"></span>` : ''}<span class="kq">${x.q}</span><span class="kl">${esc(x.l)}</span><span class="kc">${I.check}</span></button>`).join('')}</div>` : ''}
      ${notes.length ? `<div class="g-h">Test-specific points</div>${notes.map(({ t, n }) => `<div class="gn"><b>${esc(t.short || t.name)}</b><ul>${n.map(([l, v]) => `<li><b>${l}:</b> ${esc(v)}</li>`).join('')}</ul></div>`).join('')}` : ''}
    </div></details>`;
}

function docHTML(b) {
  return `<div class="doc" id="doc">${receiptHTML(b)}</div>`;
}

function pageReceipt() {
  const b = S.bill;
  if (!b) return emptyState(I.receipt, 'No receipt', 'Generate a bill first.');
  return `
    <div class="rx-actions" style="margin-top:0">
      <button class="act" data-act="exPrint"><span class="ai c1">${I.print}</span>Print</button>
      <button class="act" data-act="exJpg"><span class="ai c2">${I.image}</span>JPG</button>
      <button class="act" data-act="exPdf"><span class="ai c3">${I.pdf}</span>PDF</button>
      <button class="act" data-act="exXls"><span class="ai c4">${I.excel}</span>Excel</button>
    </div>
    <div class="doc-wrap">${docHTML(b)}</div>
    <div class="rx-more">
      <button class="btn wa" data-act="whatsapp" data-id="${b.id}">${I.chat} Send slip</button>
      ${b.patient?.phone ? `<button class="btn" data-act="call" data-v="${esc(b.patient.phone)}">${I.phone} Call</button>` : ''}
      <button class="btn" data-act="editBill" data-id="${b.id}">${I.edit} Edit</button>
      <button class="btn" data-act="dupBill" data-id="${b.id}">${I.copy} Repeat</button>
      <button class="btn danger-soft" data-act="delBill" data-id="${b.id}" aria-label="Delete bill">${I.trash}</button>
    </div>
    <button class="btn pri block lg" style="margin-top:10px" data-act="newBill">${I.plus} New bill</button>
    ${guideHTML(b)}`;
}

/* ---------- previous patients (from saved bills) ---------- */
function patientList() {
  const m = new Map();
  Store.bills().forEach((b) => {
    const p = b.patient || {};
    if (!p.name && !p.phone) return;
    const key = String(p.phone || '').replace(/\D/g, '') || String(p.name).trim().toLowerCase();
    if (!m.has(key)) m.set(key, { name: p.name || '', age: p.age || '', sex: p.sex || '', phone: p.phone || '', address: p.address || '', ref: p.ref || '', last: b.date, visits: 0 });
    m.get(key).visits++;
  });
  return [...m.values()];
}
const ptOpt = (p) => `<button class="pt-opt" data-act="pickPt" data-p="${esc(JSON.stringify(p))}">
  <span class="pt-av">${esc(initials(p.name || '?'))}</span>
  <span style="flex:1;min-width:0"><b>${esc(p.name || 'No name')}</b><small>${esc([p.phone, p.age, p.sex].filter(Boolean).join(' · '))}${p.address ? ' · ' + esc(p.address) : ''}</small></span>
  <span class="badge">${p.visits} visit${p.visits > 1 ? 's' : ''}</span></button>`;
function renderPtSug() {
  const el = $('#ptSug'); if (!el) return;
  const qn = String(S.pt.name || '').trim().toLowerCase();
  const qp = String(S.pt.phone || '').replace(/\D/g, '');
  if (qn.length < 2 && qp.length < 3) { el.innerHTML = ''; return; }
  const list = patientList().filter((p) =>
    ((qn.length >= 2 && p.name.toLowerCase().includes(qn)) || (qp.length >= 3 && p.phone.replace(/\D/g, '').includes(qp))) &&
    !(p.name === S.pt.name && p.phone === S.pt.phone)).slice(0, 4);
  el.innerHTML = list.length ? `<div class="pt-sug">${list.map(ptOpt).join('')}</div>` : '';
}
function renderPtBook() {
  const el = $('#ptList'); if (!el) return;
  const q = String(S.psq || '').toLowerCase();
  const list = patientList().filter((p) => !q || `${p.name} ${p.phone} ${p.address}`.toLowerCase().includes(q)).slice(0, 100);
  el.innerHTML = list.length ? `<div class="pt-sug" style="margin:0">${list.map(ptOpt).join('')}</div>` : emptyState(I.user, 'No saved patients yet', 'Patients appear here after their first slip.');
}

/* ---------- receipt extra actions ---------- */
const billFor = (id) => (S.bill && S.bill.id === id ? S.bill : Store.bills().find((x) => x.id === id));
function waNumber(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('0') && d.length === 11) d = '88' + d;  // BD local 01XXXXXXXXX
  return d;
}
function waLink(b) {
  const c = b.lab.currency, T = b.totals;
  const lines = [
    `*${b.lab.labName}* — Money Receipt`,
    `Receipt: ${b.no}`, `Date: ${fmtDate(b.date)}`,
    b.patient?.name ? `Patient: ${b.patient.name}` : '',
    '', ...b.items.map((it, i) => `${i + 1}. ${it.name} — ${money(it.net, c)}`),
    ...(b.acc || []).map((a) => `• ${a.name} ×${a.qty} — ${money(a.total, c)}`),
    T.coll ? `• Home collection — ${money(T.coll, c)}` : '',
    '', T.itemDisc ? `Discount: − ${money(T.itemDisc, c)}` : '',
    `*Total: ${money(T.total, c)}*`, `Paid (${b.payMode}): ${money(T.paid, c)}`, T.due ? `Due: ${money(T.due, c)}` : '',
    '', b.lab.footer || ''
  ].filter((x, i, a) => x !== '' || (a[i - 1] !== '' && i > 0));
  return `https://wa.me/${waNumber(b.patient?.phone)}?text=${encodeURIComponent(lines.join('\n'))}`;
}
async function duplicateBill(b) {
  if (Object.keys(S.cart).length) {
    const ok = await confirmDlg('Start a repeat bill?', 'The bill you are working on now will be saved to Drafts first.', 'Continue');
    if (!ok) return;
    stashDraft();
  }
  const cart = {};
  b.items.forEach((it) => { if (testById(it.id)) cart[it.id] = { d: '', dt: '%' }; });
  resetDraft();
  Object.assign(S, { cart, pt: { ...(b.patient || {}) } });
  applyAutoAcc();
  saveDraft();
  S.bill = null;
  go('bill', { reset: true });
  NAV.stack = ['pos'];
  toast('Same tests & patient loaded at current prices — new receipt no.', 'ok');
}
async function deleteBillUI(b) {
  const ok = await confirmDlg(`Delete receipt ${esc(b.no)}?`, 'It will be removed from bill history on this device. This cannot be undone.', 'Delete', true);
  if (!ok) return;
  try { await Store.deleteBill(b.id); } catch (e) { toast('Removed here; cloud copy needs admin sign-in', 'err'); }
  if (S.billId === b.id) { S.billId = null; S.billNo = null; saveDraft(); }
  S.bill = null;
  toast('Receipt deleted', 'ok');
  go('history');
}

/* ---------- exports ---------- */
async function docCanvas() {
  await loadLib('html2canvas');
  const src = $('#doc');
  // render off-screen at a fixed width for consistent output on phones
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:720px;background:#fff;';
  holder.innerHTML = src.outerHTML;
  holder.firstElementChild.removeAttribute('id');
  document.body.appendChild(holder);
  try {
    return await html2canvas(holder.firstElementChild, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
  } finally { holder.remove(); }
}
const exportName = (ext) => `${fileSafe(S.bill.no)}_${fileSafe(S.bill.patient?.name || 'patient')}.${ext}`;
async function exportJPG() {
  const cv = await docCanvas();
  cv.toBlob((blob) => { downloadBlob(blob, exportName('jpg')); toast('JPG downloaded', 'ok'); }, 'image/jpeg', 0.95);
}
async function exportPDF() {
  const cv = await docCanvas();
  await loadLib('jspdf');
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const pw = 210, ph = 297, margin = 8;
  const iw = pw - margin * 2;
  const pageHpx = Math.floor((ph - margin * 2) * cv.width / iw);
  let y = 0, first = true;
  while (y < cv.height) {
    const h = Math.min(pageHpx, cv.height - y);
    const part = document.createElement('canvas');
    part.width = cv.width; part.height = h;
    const ctx = part.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, part.width, h);
    ctx.drawImage(cv, 0, y, cv.width, h, 0, 0, cv.width, h);
    if (!first) pdf.addPage();
    pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', margin, margin, iw, h * iw / cv.width);
    y += h; first = false;
  }
  pdf.save(exportName('pdf'));
  toast('PDF downloaded', 'ok');
}
async function exportBillXLS() {
  await loadLib('XLSX');
  const b = S.bill, p = b.patient || {}, T = b.totals;
  const wb = XLSX.utils.book_new();
  const r = [
    ['Test Requisition Slip'], [],
    ['Slip No', b.no, '', 'Date', fmtDate(b.date)],
    ['Patient', p.name || '', '', 'Age/Sex', `${p.age || ''} / ${p.sex || ''}`],
    ['Phone', p.phone || '', '', 'Ref. Doctor', p.ref || ''],
    ['Address', p.address || ''], [],
    ['#', 'Code', 'Test', 'Price', 'Discount', 'Net'],
    ...b.items.map((it, i) => [i + 1, it.code, it.name, it.price, it.disc, it.net])
  ];
  if (b.acc.length) { r.push([], ['', '', 'Accessory', 'Rate', 'Qty', 'Amount']); b.acc.forEach((a) => r.push(['', '', a.name, a.price, a.qty, a.total])); }
  const disc = T.itemDisc + T.ovrDisc;
  r.push([], ['', '', 'Tests', '', '', T.gross], ['', '', 'Accessories', '', '', T.accTotal], ['', '', 'Collection charge', '', '', T.coll],
    ['', '', 'TOTAL AMOUNT', '', '', T.total + disc], ['', '', 'Discount', '', '', -disc], ['', '', 'AFTER DISCOUNT', '', '', T.total],
    ['', '', `Paid (${b.payMode})`, '', '', T.paid], ['', '', 'Due', '', '', T.due]);
  const ws = XLSX.utils.aoa_to_sheet(r);
  ws['!cols'] = [{ wch: 6 }, { wch: 10 }, { wch: 40 }, { wch: 12 }, { wch: 12 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Requisition Slip');


  XLSX.writeFile(wb, `${fileSafe(b.no)}_${fileSafe(p.name || 'patient')}.xlsx`);
  toast('Excel downloaded', 'ok');
}
function exportPrint() {
  $('#printArea').innerHTML = docHTML(S.bill).replace('id="doc"', '');
  setTimeout(() => window.print(), 50);
}
let slipCache = null;
function prepareSlip() {
  if (!S.bill || !$('#doc')) return;
  const id = S.bill.id + (S.bill.updated || '');
  if (slipCache && slipCache.id === id) return;
  slipCache = { id, p: docCanvas().then((cv) => new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.92))).then((blob) => new File([blob], exportName('jpg'), { type: 'image/jpeg' })) };
  slipCache.p.catch(() => { slipCache = null; });
}
async function slipFile() { prepareSlip(); return slipCache.p; }
async function exportShare(toWhatsApp = false) {
  const file = await slipFile();
  const text = `Test Requisition Slip ${S.bill.no}`;
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    if (toWhatsApp) toast('Choose WhatsApp in the share menu');
    await navigator.share({ files: [file], title: text, text }).catch(() => {});
    return;
  }
  downloadBlob(file, file.name);
  if (toWhatsApp) {
    window.open(`https://wa.me/${waNumber(S.bill.patient?.phone)}?text=${encodeURIComponent(text + ' (image attached)')}`, '_blank', 'noopener');
    toast('Slip image downloaded — attach it in the WhatsApp chat');
  } else toast('Sharing not supported here — image downloaded');
}

/* ======================================================================
   MASTER GUIDE
   ====================================================================== */
function pageGuide() {
  return `${searchBox('gq', 'Search the test guide…')}
    <div class="chips">${catChips(S.gcat, 'gcat', Store.tests)}</div>
    <div id="guideList"></div>`;
}
function renderGuideList() {
  const el = $('#guideList'); if (!el) return;
  const list = smartSort(Store.tests.filter((t) => (S.gcat === 'All' || (t.cat || 'Other') === S.gcat) && matchQ(t, S.gq)));
  if (!list.length) { el.innerHTML = emptyState(I.book, 'Nothing found', 'Try a different search.'); return; }
  el.innerHTML = `<div class="list-meta"><span>${list.length} tests</span></div><div class="list grid2">${list.map((t, i) => {
    const tb = tubeOf(t.tube);
    return `<div class="titem" data-act="info" data-id="${t.id}" style="animation-delay:${Math.min(i, 12) * 18}ms">
      <span class="tdot lg" style="--c:${esc(tb.color)}"></span>
      <div class="tmain"><div class="tname">${esc(t.name)} ${t.active === false ? '<span class="badge">Inactive</span>' : ''}</div>
        <div class="tsub">${esc(t.cat || '—')} · ${esc(t.sample || tb.name)}</div>
        <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
          ${num(t.fast) ? `<span class="badge warn">Fasting ${num(t.fast)}h</span>` : '<span class="badge ok">No fasting</span>'}
          ${t.tat ? `<span class="badge">${esc(t.tat)}</span>` : ''}
        </div></div>
      <span class="tinfo">${I.next}</span>
    </div>`;
  }).join('')}</div>`;
}
function openTestDetail(id) {
  const t = testById(id); if (!t) return;
  const tb = tubeOf(t.tube);
  const sel = !!S.cart[t.id];
  const sec = (title, val, cls = '') => val ? `<div class="dt-sec ${cls}"><h4>${title}</h4><p>${esc(val)}</p></div>` : '';
  openSheet(`
    <div class="sheet-head"><h3>Test details</h3><button class="icon-btn" data-act="closeSheet">${I.x}</button></div>
    <div class="dt-hero">
      <span class="badge">${esc(t.cat || 'Uncategorized')}</span> ${t.code ? `<span class="badge">${esc(t.code)}</span>` : ''} ${t.active === false ? '<span class="badge">Inactive</span>' : ''}
      <h2>${esc(t.name)}</h2>
      <div class="dh-sub">${esc(t.type || '')}</div>
      <div class="dh-price">${money(t.price)}</div>
    </div>
    <div class="dt-grid">
      <div class="dt-cell"><div class="dl">Tube</div><div class="dv"><span class="tdot" style="--c:${esc(tb.color)}"></span>${esc(tb.name)}</div></div>
      <div class="dt-cell"><div class="dl">Sample</div><div class="dv">${esc(t.sample || '—')}</div></div>
      <div class="dt-cell"><div class="dl">Volume</div><div class="dv">${num(t.vol) ? num(t.vol) + ' mL' : '—'}${t.sep ? ' · own tube' : ''}</div></div>
      <div class="dt-cell"><div class="dl">Fasting</div><div class="dv">${num(t.fast) ? num(t.fast) + ' hours' : 'Not required'}</div></div>
      <div class="dt-cell"><div class="dl">Best time</div><div class="dv">${esc(t.time || 'Any time')}</div></div>
      <div class="dt-cell"><div class="dl">Turnaround</div><div class="dv">${esc(t.tat || '—')}</div></div>
    </div>
    ${sec('Clinical purpose', t.purpose)}
    ${sec('Test type / method', t.type)}
    ${sec('Patient preparation', t.prep)}
    ${sec('Collection precautions', t.prec, 'warn')}
    ${sec('Handling & transport', t.handle)}
    ${sec('Tube: ' + tb.name, [tb.additive, tb.inversions && tb.inversions !== '—' ? `Invert ${tb.inversions} times` : '', tb.note].filter(Boolean).join(' · '))}
    ${sec('Reference range', t.ref)}
    ${sec('Notes', t.notes)}
    <div class="sheet-foot">
      ${Store.isAdmin() ? `<button class="btn" data-act="editTest" data-id="${t.id}">${I.edit} Edit</button>` : ''}
      ${t.active !== false ? `<button class="btn ${sel ? '' : 'pri'}" data-act="toggleFromSheet" data-id="${t.id}">${sel ? I.check + ' In bill — remove' : I.plus + ' Add to bill'}</button>` : ''}
    </div>`);
}

/* ======================================================================
   HISTORY
   ====================================================================== */
function pageHistory() {
  const bills = Store.bills();
  const today = new Date().toDateString();
  const tb = bills.filter((b) => new Date(b.date).toDateString() === today);
  const sum = (arr, k) => arr.reduce((s, b) => s + num(b.totals?.[k]), 0);
  return `
    <div class="stats">
      <div class="stat"><b>${tb.length}</b><span>Bills today</span></div>
      <div class="stat"><b>${money(sum(tb, 'total'))}</b><span>Billed today</span></div>
      <div class="stat"><b>${money(sum(tb, 'due'))}</b><span>Due today</span></div>
    </div>
    <div id="draftList"></div>
    <div class="sec-title">Bills</div>
    <div style="margin-top:8px">${searchBox('hq', 'Search receipt no, name, phone…')}</div>
    <div id="histList"></div>
    ${bills.length ? `<button class="btn block" style="margin-top:14px" data-act="exBills">${I.excel} Export all bills to Excel</button>` : ''}
    <div class="hint" style="text-align:center;margin-top:10px">Bill history is stored on this device. Include it in Admin → Export → Full backup.</div>`;
}
function renderDraftList() {
  const el = $('#draftList'); if (!el) return;
  const drafts = getDrafts();
  if (!drafts.length) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="sec-title">Drafts (${drafts.length}) · prices refresh when opened</div><div class="list">${drafts.map((d) => {
    const st = draftStatus(d);
    return `<div class="hitem" data-act="openDraft" data-id="${d.id}">
      <span class="h-ic" style="background:rgba(245,158,11,.14);color:#d97706">${I.edit}</span>
      <div class="tmain"><div class="tname">${esc(d.pt?.name || 'Unnamed draft')} ${d.billNo ? `<span class="badge">${esc(d.billNo)}</span>` : ''}</div>
        <div class="tsub">${st.ids.length} tests · saved ${fmtDate(d.savedAt)}</div>
        ${st.changed.length || st.missing.length ? `<div style="margin-top:5px">${st.changed.length ? `<span class="badge warn">${st.changed.length} price changed</span> ` : ''}${st.missing.length ? `<span class="badge bad">${st.missing.length} test deleted</span>` : ''}</div>` : ''}</div>
      <div style="text-align:right"><div class="tprice">${money(d.total)}</div><div class="hint">at save time</div></div>
      <button class="icon-btn sm plain" data-act="delDraft" data-id="${d.id}" aria-label="Delete draft">${I.trash}</button>
    </div>`;
  }).join('')}</div>`;
}
function renderHistoryList() {
  renderDraftList();
  const el = $('#histList'); if (!el) return;
  const q = S.hq.toLowerCase();
  const list = Store.bills().filter((b) => !q || `${b.no} ${b.patient?.name} ${b.patient?.phone}`.toLowerCase().includes(q));
  if (!list.length) { el.innerHTML = emptyState(I.clock, 'No bills yet', 'Generated receipts appear here.'); return; }
  el.innerHTML = `<div class="list">${list.slice(0, 200).map((b, i) => `
    <div class="hitem" data-act="openBill" data-id="${b.id}" style="animation-delay:${Math.min(i, 12) * 18}ms">
      <span class="h-ic">${I.receipt}</span>
      <div class="tmain"><div class="tname">${esc(b.patient?.name || 'Walk-in patient')}</div>
        <div class="tsub">${esc(b.no)} · ${fmtDate(b.date)} · ${b.items.length} tests</div></div>
      <div style="text-align:right"><div class="tprice">${money(b.totals.total, b.lab.currency)}</div>${b.totals.due ? `<div class="h-due">Due ${money(b.totals.due, b.lab.currency)}</div>` : ''}</div>
    </div>`).join('')}</div>`;
}
async function exportBillsXLS(btn) {
  await busy(btn, async () => {
    await loadLib('XLSX');
    const rows = Store.bills().map((b) => ({
      'Receipt No': b.no, Date: fmtDate(b.date), Patient: b.patient?.name || '', Phone: b.patient?.phone || '', Age: b.patient?.age || '', Sex: b.patient?.sex || '',
      Address: b.patient?.address || '', 'Ref Doctor': b.patient?.ref || '', Tests: b.items.map((i) => i.name).join(', '),
      'Tests Gross': b.totals.gross, 'Item Discount': b.totals.itemDisc, 'Overall Discount': b.totals.ovrDisc, Accessories: b.totals.accTotal,
      'Collection Charge': b.totals.coll, Total: b.totals.total, Paid: b.totals.paid, Due: b.totals.due, 'Payment Mode': b.payMode
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Bills');
    XLSX.writeFile(wb, `bills_${new Date().toISOString().slice(0, 10)}.xlsx`);
  });
}

/* ======================================================================
   ADMIN
   ====================================================================== */
function pageAdmin() {
  if (!Store.isAdmin()) {
    const fbm = Store.mode === 'firebase';
    return `${installBanner()}<div class="login">
      <div class="lg-ic">${I.lock}</div>
      <h2>Admin access</h2>
      <p>Sign in to add, edit or delete tests and change settings.</p>
      <form class="card" id="loginForm">
        ${fbm ? `<label class="field"><span>Admin email</span><input name="email" type="email" autocomplete="username" required value="${esc(window.ADMIN_EMAIL || '')}"></label>` : ''}
        <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
        <button class="btn pri block lg" type="submit">Sign in</button>
        ${fbm ? `<button class="btn ghost block" type="button" data-act="resetPw" style="margin-top:8px">Forgot password?</button>` : ''}
      </form>
      ${!fbm ? `<p class="hint" style="margin-top:14px">${I.alert} Local mode — data lives in this browser only. Add your Firebase config in <b>js/firebase-config.js</b> for cloud sync & secure login.${Store.error ? `<br>Firebase error: ${esc(Store.error)}` : ''}</p>` : ''}
    </div>`;
  }
  const tests = Store.tests;
  const active = tests.filter((t) => t.active !== false).length;
  return `${installBanner()}
    <div class="stats">
      <div class="stat"><b>${tests.length}</b><span>Total tests</span></div>
      <div class="stat"><b>${active}</b><span>Active</span></div>
      <div class="stat"><b>${allCats().length}</b><span>Categories</span></div>
    </div>
    <div class="qa">
      <button class="main" data-act="newTest"><span class="qi">${I.plus}</span>Add test</button>
      <button data-act="importMenu"><span class="qi">${I.upload}</span>Import</button>
      <button data-act="exportMenu"><span class="qi">${I.download}</span>Export</button>
      <button data-act="settings"><span class="qi">${I.gear}</span>Settings</button>
    </div>
    ${Store.usingSeed ? `<div class="card" style="text-align:center"><p style="margin-top:0"><b>Price list is not in the cloud yet.</b><br><span class="hint">Everyone currently sees the built-in list of ${SEED_TESTS.length} tests. Upload it once so edits sync to all devices. (Any edit also uploads it automatically.)</span></p><button class="btn pri" data-act="seed">${I.upload} Upload ${SEED_TESTS.length} tests to Firebase</button></div>` : !tests.length ? `<div class="card" style="text-align:center"><p>No tests in the database.</p><button class="btn pri" data-act="seed">${I.wand} Load ${SEED_TESTS.length} tests</button></div>` : ''}
    <div class="sec-title">Test master</div>
    ${searchBox('aq', 'Search tests to edit…')}
    <div class="chips">${catChips(S.acat, 'acat', tests)}</div>
    <div id="adminList"></div>
    <div class="card" style="display:flex;align-items:center;gap:12px">
      <span class="ch-ic" style="width:36px;height:36px;border-radius:12px;background:var(--grad-soft);color:var(--pri);display:grid;place-items:center">${I.user}</span>
      <div style="flex:1"><b>${esc(Store.user.email)}</b><div class="hint">${Store.mode === 'firebase' ? 'Firebase admin' : 'Local mode admin'}</div></div>
      <button class="btn" data-act="logout">${I.logout} Sign out</button>
    </div>`;
}
function adminFiltered() {
  return smartSort(Store.tests.filter((t) => (S.acat === 'All' || (t.cat || 'Other') === S.acat) && matchQ(t, S.aq)), S.sel);
}
function renderAdminList() {
  const el = $('#adminList'); if (!el) return;
  const list = adminFiltered();
  // drop selections of deleted tests
  [...S.sel].forEach((id) => { if (!testById(id)) S.sel.delete(id); });
  if (!list.length) { el.innerHTML = emptyState(I.search, 'No tests', ''); return; }
  const allSel = list.every((t) => S.sel.has(t.id));
  el.innerHTML = `<div class="list-meta"><span>${list.length} tests · tap to select · max 10 per delete</span>
      <button class="badge pri" data-act="selAll">${allSel ? 'Unselect all' : 'Select all'}</button></div>
    <div class="list">${list.map((t) => {
      const tb = tubeOf(t.tube);
      return `<div class="arow ${S.sel.has(t.id) ? 'sel' : ''} ${t.active === false ? 'inactive' : ''}" data-act="asel" data-id="${t.id}">
        <span class="cbox">${I.check}</span>
        <span class="tdot" style="--c:${esc(tb.color)}"></span>
        <div class="tmain"><div class="tname">${esc(t.name)} ${t.active === false ? '<span class="badge bad">Inactive</span>' : ''}</div>
          <div class="tsub">${esc(t.short || t.code || '—')} · ${esc(t.cat || '—')} · ${esc(tb.name)}</div></div>
        <div class="tprice">${money(t.price)}</div>
        <button class="icon-btn sm" data-act="editTest" data-id="${t.id}" aria-label="Edit">${I.edit}</button>
      </div>`;
    }).join('')}</div>`;
}

/* ---------- test form ---------- */
function testFormHTML(t = {}) {
  const isNew = !t.id;
  const tubes = Store.settings.tubes;
  const cats = [...new Set([...DEFAULT_CATEGORIES, ...allCats()])].sort();
  const v = (k) => esc(t[k] ?? '');
  const ta = (k, label, ph = '') => `<label class="field"><span>${label}</span><textarea name="${k}" placeholder="${esc(ph)}">${v(k)}</textarea></label>`;
  return `
    <div class="sheet-head"><h3>${isNew ? 'New test' : 'Edit test'}</h3>
      ${!isNew ? `<button class="icon-btn" data-act="dupTest" data-id="${t.id}" title="Duplicate">${I.copy}</button>` : ''}
      <button class="icon-btn" data-act="closeSheet">${I.x}</button></div>
    <form id="testForm" data-id="${esc(t.id || '')}" autocomplete="off">
      <div class="fgroup"><div class="flabel">Basic</div>
        <label class="field"><span>Test name *</span><input name="name" required value="${v('name')}" placeholder="e.g. Serum Creatinine"></label>
        <div class="row2">
          <label class="field"><span>Code</span><input name="code" value="${v('code')}" placeholder="e.g. CREA" style="text-transform:uppercase"></label>
          <label class="field"><span>Price (${esc(cur())}) *</span><input name="price" type="number" min="0" step="any" inputmode="decimal" required value="${v('price')}"></label>
        </div>
        <label class="field"><span>Short name / abbreviation</span><input name="short" value="${v('short')}" placeholder="e.g. CBC, FBS, URINE C/S"></label>
        <label class="field"><span>Category</span><input name="cat" list="catList" value="${v('cat')}" placeholder="Choose or type new"><datalist id="catList">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></label>
        <label class="toggle"><input type="checkbox" name="active" ${t.active !== false ? 'checked' : ''}><span class="sw"></span><span class="tl">Active<small>Inactive tests are hidden from billing</small></span></label>
        <label class="toggle"><input type="checkbox" name="common" ${isCommon(t) ? 'checked' : ''}><span class="sw"></span><span class="tl">Common test<small>Listed near the top, after the most-used tests</small></span></label>
      </div>
      <div class="fgroup"><div class="flabel">Sample & collection</div>
        <div class="field"><span>Collection tube / container</span></div>
        <div class="tubepick">${tubes.map((tb) => `<label class="tp"><input type="radio" name="tube" value="${esc(tb.id)}" ${(t.tube || 'gold') === tb.id ? 'checked' : ''}><span><i class="tdot" style="--c:${esc(tb.color)}"></i>${esc(tb.name)}</span></label>`).join('')}</div>
        <div class="row2">
          <label class="field"><span>Sample type</span><input name="sample" value="${v('sample')}" placeholder="Serum / EDTA blood…"></label>
          <label class="field"><span>Blood volume (mL)</span><input name="vol" type="number" min="0" step="any" inputmode="decimal" value="${v('vol')}" placeholder="1"></label>
        </div>
        <div class="row2">
          <label class="field"><span>Fasting (hours)</span><input name="fast" type="number" min="0" step="1" inputmode="numeric" value="${v('fast')}" placeholder="0 = none"></label>
          <label class="field"><span>Turnaround (TAT)</span><input name="tat" value="${v('tat')}" placeholder="Same day"></label>
        </div>
        <label class="field"><span>Best time for collection</span><input name="time" value="${v('time')}" placeholder="Any time / Morning 8 AM…"></label>
        <label class="toggle"><input type="checkbox" name="sep" ${t.sep ? 'checked' : ''}><span class="sw"></span><span class="tl">Needs its own tube<small>Not shared with other tests of the same tube type</small></span></label>
        <label class="toggle"><input type="checkbox" name="plate" ${t.plate ? 'checked' : ''}><span class="sw"></span><span class="tl">Culture test (C/S)<small>Adds 1 Media Plate to the bill automatically</small></span></label>
      </div>
      <div class="fgroup"><div class="flabel">Professional details</div>
        ${ta('purpose', 'Clinical purpose / why ordered', 'What the test diagnoses or monitors')}
        ${ta('type', 'Test type / method', 'e.g. Immunoassay — CLIA')}
        ${ta('prep', 'Patient preparation', 'Fasting, medicines, timing…')}
        ${ta('prec', 'Collection precautions', 'Tourniquet, hemolysis, order of draw…')}
        ${ta('handle', 'Handling & transport', 'Temperature, stability, light…')}
        ${ta('ref', 'Reference range')}
        ${ta('notes', 'Notes')}
      </div>
      <div class="sheet-foot">
        ${!isNew ? `<button type="button" class="btn danger-soft" style="flex:0 0 auto" data-act="delOne" data-id="${t.id}">${I.trash}</button>` : ''}
        <button type="button" class="btn" data-act="closeSheet">Cancel</button>
        <button type="submit" class="btn pri">${I.check} Save</button>
      </div>
    </form>`;
}
async function submitTestForm(form, btn) {
  const fd = new FormData(form);
  const id = form.dataset.id;
  const base = id ? { ...testById(id) } : {};
  const t = { ...base };
  ['name', 'short', 'code', 'cat', 'tube', 'sample', 'time', 'tat', 'purpose', 'type', 'prep', 'prec', 'handle', 'ref', 'notes'].forEach((k) => { t[k] = String(fd.get(k) ?? '').trim(); });
  ['price', 'vol', 'fast'].forEach((k) => { t[k] = num(fd.get(k)); });
  t.sep = fd.get('sep') === 'on';
  t.plate = fd.get('plate') === 'on';
  t.active = fd.get('active') === 'on';
  t.common = fd.get('common') === 'on';
  if (!t.name) { toast('Test name is required', 'err'); return; }
  if (t.code) {
    const clash = Store.tests.find((x) => x.id !== id && String(x.code || '').toUpperCase() === t.code.toUpperCase());
    if (clash) { toast(`Code "${t.code}" already used by ${clash.name}`, 'err'); return; }
  }
  await busy(btn, async () => {
    await Store.saveTest(t);
    closeSheet();
    toast(id ? 'Test updated' : 'Test added', 'ok');
  });
}

/* ---------- bulk edit ---------- */
function bulkFormHTML() {
  const n = S.sel.size;
  const tubes = Store.settings.tubes;
  const cats = [...new Set([...DEFAULT_CATEGORIES, ...allCats()])].sort();
  const row = (k, label, field) => `<div class="bulk-row"><label class="toggle"><input type="checkbox" name="on_${k}"><span class="sw"></span></label>
    <div><div style="font-weight:650;font-size:14px;margin-bottom:6px">${label}</div>${field}</div></div>`;
  return `
    <div class="sheet-head"><h3>Bulk edit · ${n} tests</h3><button class="icon-btn" data-act="closeSheet">${I.x}</button></div>
    <p class="hint" style="margin-top:0">Switch on only the fields you want to change. Others stay untouched.</p>
    <form id="bulkForm" class="fgroup" style="padding-bottom:10px">
      ${row('price', 'Price', `<div class="row2"><select class="inp" name="pop">
          <option value="set">Set to</option><option value="pinc">Increase %</option><option value="pdec">Decrease %</option><option value="ainc">Increase by amount</option><option value="adec">Decrease by amount</option><option value="round">Round to nearest</option>
        </select><input class="inp" name="pval" type="number" step="any" inputmode="decimal" placeholder="Value"></div>`)}
      ${row('cat', 'Category', `<input class="inp" name="cat" list="bulkCats" placeholder="Category"><datalist id="bulkCats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`)}
      ${row('tube', 'Tube', `<select class="inp" name="tube">${tubes.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select>`)}
      ${row('fast', 'Fasting (hours)', `<input class="inp" name="fast" type="number" min="0" inputmode="numeric" placeholder="0">`)}
      ${row('tat', 'Turnaround (TAT)', `<input class="inp" name="tat" placeholder="Same day">`)}
      ${row('time', 'Best time', `<input class="inp" name="time" placeholder="Any time">`)}
      ${row('active', 'Status', `<select class="inp" name="active"><option value="1">Active</option><option value="0">Inactive (hide from billing)</option></select>`)}
      ${row('sep', 'Own tube', `<select class="inp" name="sep"><option value="0">Share tube</option><option value="1">Needs own tube</option></select>`)}
      <div class="sheet-foot"><button type="button" class="btn" data-act="closeSheet">Cancel</button><button type="submit" class="btn pri">${I.check} Apply to ${n}</button></div>
    </form>`;
}
async function submitBulk(form, btn) {
  const fd = new FormData(form);
  const on = (k) => fd.get('on_' + k) === 'on';
  if (!['price', 'cat', 'tube', 'fast', 'tat', 'time', 'active', 'sep'].some(on)) { toast('Switch on at least one field', 'err'); return; }
  const pv = num(fd.get('pval')), op = fd.get('pop');
  if (on('price') && fd.get('pval') === '') { toast('Enter a price value', 'err'); return; }
  const updated = [...S.sel].map(testById).filter(Boolean).map((t0) => {
    const t = { ...t0 };
    if (on('price')) {
      const p = num(t.price);
      t.price = Math.max(0, r2({ set: pv, pinc: p * (1 + pv / 100), pdec: p * (1 - pv / 100), ainc: p + pv, adec: p - pv, round: pv ? Math.round(p / pv) * pv : p }[op]));
    }
    if (on('cat')) t.cat = String(fd.get('cat') || '').trim();
    if (on('tube')) t.tube = fd.get('tube');
    if (on('fast')) t.fast = num(fd.get('fast'));
    if (on('tat')) t.tat = String(fd.get('tat') || '').trim();
    if (on('time')) t.time = String(fd.get('time') || '').trim();
    if (on('active')) t.active = fd.get('active') === '1';
    if (on('sep')) t.sep = fd.get('sep') === '1';
    return t;
  });
  const ok = await confirmDlg('Apply bulk changes?', `${updated.length} tests will be updated.`, 'Apply');
  if (!ok) return;
  await busy(btn, async () => {
    await Store.saveTests(updated);
    S.sel.clear();
    closeSheet();
    toast(`${updated.length} tests updated`, 'ok');
    render();
  });
}

async function deleteSelected(ids) {
  if (!ids.length) return;
  if (ids.length > 10) { toast(`Max 10 tests per delete. You selected ${ids.length}.`, 'err'); return; }
  const names = ids.map(testById).filter(Boolean).map((t) => esc(t.name));
  const ok = await confirmDlg(`Delete ${ids.length} test${ids.length > 1 ? 's' : ''}?`,
    `${names.slice(0, 10).join(', ')}<br><br><b>This permanently removes them from the database and cannot be undone.</b> Tip: mark as Inactive instead to just hide them.`, 'Delete', true);
  if (!ok) return;
  await busy(null, async () => {
    await Store.deleteTests(ids);
    ids.forEach((id) => { S.sel.delete(id); delete S.cart[id]; });
    saveDraft();
    closeSheet();
    toast('Deleted', 'ok');
    render();
  });
}

/* ---------- settings ---------- */
function settingsHTML() {
  const s = Store.settings;
  return `
    <div class="sheet-head"><h3>Settings</h3><button class="icon-btn" data-act="closeSheet">${I.x}</button></div>
    <form id="settingsForm" autocomplete="off">
      <div class="fgroup"><div class="flabel">Lab & receipt</div>
        <label class="field"><span>Lab name</span><input name="labName" value="${esc(s.labName)}"></label>
        <label class="field"><span>Tagline</span><input name="tagline" value="${esc(s.tagline)}"></label>
        <label class="field"><span>Address</span><input name="address" value="${esc(s.address)}"></label>
        <div class="row2">
          <label class="field"><span>Phone</span><input name="phone" value="${esc(s.phone)}"></label>
          <label class="field"><span>Currency symbol</span><input name="currency" value="${esc(s.currency)}"></label>
        </div>
        <div class="row2">
          <label class="field"><span>Receipt prefix</span><input name="invoicePrefix" value="${esc(s.invoicePrefix)}"></label>
          <label class="field"><span>Collection chips</span><input name="collectionChips" value="${esc(s.collectionChips.join(', '))}" placeholder="100, 200, 300"></label>
        </div>
        <label class="field"><span>Payment modes (comma separated)</span><input name="paymentModes" value="${esc(s.paymentModes.join(', '))}"></label>
        <label class="field"><span>Receipt footer</span><textarea name="receiptFooter">${esc(s.receiptFooter)}</textarea></label>
      </div>
      <div class="fgroup"><div class="flabel">Accessories & prices</div>
        <div id="accEd">${s.accessories.map(accEdRow).join('')}</div>
        <button type="button" class="btn soft block" style="margin:10px 0 12px" data-act="addAccRow">${I.plus} Add accessory</button>
      </div>
      <div class="fgroup"><div class="flabel">Tubes & containers</div>
        <div class="hint" style="margin-bottom:6px">Colour · name · capacity (mL) · draw order. Lower order = drawn first.</div>
        <div id="tubeEd">${s.tubes.map(tubeEdRow).join('')}</div>
        <button type="button" class="btn soft block" style="margin:10px 0 12px" data-act="addTubeRow">${I.plus} Add tube</button>
      </div>
      <div class="sheet-foot"><button type="button" class="btn" data-act="closeSheet">Cancel</button><button type="submit" class="btn pri">${I.check} Save settings</button></div>
    </form>`;
}
function accEdRow(a = {}) {
  return `<div class="edrow acc-ed" data-row="acc" data-id="${esc(a.id || '')}">
    <input class="inp" data-f="name" value="${esc(a.name || '')}" placeholder="Accessory name">
    <input class="inp" data-f="price" type="number" step="any" min="0" inputmode="decimal" value="${esc(a.price ?? '')}" placeholder="Price">
    <button type="button" class="icon-btn sm plain" data-act="rmRow">${I.trash}</button></div>`;
}
function tubeEdRow(t = {}) {
  return `<div class="edrow tube-ed" data-row="tube" data-id="${esc(t.id || '')}" data-extra="${esc(JSON.stringify({ additive: t.additive || '', inversions: t.inversions || '', note: t.note || '', billAs: t.billAs ?? 'tube', kind: t.kind || 'blood' }))}">
    <input type="color" data-f="color" value="${esc(t.color || '#94a3b8')}">
    <input class="inp" data-f="name" value="${esc(t.name || '')}" placeholder="Tube name">
    <input class="inp" data-f="capacity" type="number" step="any" min="0" value="${esc(t.capacity ?? 5)}" title="Capacity mL">
    <input class="inp" data-f="order" type="number" step="any" value="${esc(t.order ?? 10)}" title="Draw order">
    <button type="button" class="icon-btn sm plain" data-act="rmRow">${I.trash}</button></div>`;
}
async function submitSettings(form, btn) {
  const fd = new FormData(form);
  const s = { ...Store.settings };
  ['labName', 'tagline', 'address', 'phone', 'currency', 'invoicePrefix', 'receiptFooter'].forEach((k) => { s[k] = String(fd.get(k) || '').trim(); });
  s.currency = s.currency || '৳';
  s.collectionChips = String(fd.get('collectionChips') || '').split(/[,\s]+/).map(num).filter((x) => x > 0);
  s.paymentModes = String(fd.get('paymentModes') || '').split(',').map((x) => x.trim()).filter(Boolean);
  s.accessories = $$('[data-row="acc"]', form).map((r) => ({
    id: r.dataset.id || Store.uid().slice(0, 8),
    name: $('[data-f="name"]', r).value.trim(),
    price: num($('[data-f="price"]', r).value)
  })).filter((a) => a.name);
  s.tubes = $$('[data-row="tube"]', form).map((r) => {
    const extra = JSON.parse(r.dataset.extra || '{}');
    const name = $('[data-f="name"]', r).value.trim();
    return {
      ...(Store.settings.tubes.find((t) => t.id === r.dataset.id) || {}), ...extra,
      id: r.dataset.id || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20) || Store.uid().slice(0, 8),
      name, color: $('[data-f="color"]', r).value,
      capacity: num($('[data-f="capacity"]', r).value) || 5,
      order: num($('[data-f="order"]', r).value)
    };
  }).filter((t) => t.name);
  if (!s.tubes.length) { toast('Keep at least one tube', 'err'); return; }
  await busy(btn, async () => { await Store.saveSettings(s); closeSheet(); toast('Settings saved', 'ok'); render(); });
}

/* ---------- import / export ---------- */
function exportMenuHTML() {
  const item = (act, icon, t, s) => `<button class="menu-item" data-act="${act}"><span class="mi-ic">${icon}</span><span><b>${t}</b><small>${s}</small></span></button>`;
  return `<div class="sheet-head"><h3>Export data</h3><button class="icon-btn" data-act="closeSheet">${I.x}</button></div>
    <div class="menu-list">
      ${item('exTestsXls', I.excel, 'Tests → Excel (.xlsx)', 'All tests with every field; re-importable')}
      ${item('exTestsCsv', I.pdf, 'Tests → CSV', 'Plain spreadsheet text file')}
      ${item('exBackup', I.download, 'Full backup (.json)', 'Tests + settings + bill history; use to restore')}
      ${item('exBills', I.receipt, 'Bills → Excel', 'Bill history from this device')}
      ${item('exTemplate', I.copy, 'Blank import template', 'Excel with headers & one example row')}
    </div>`;
}
function importMenuHTML() {
  return `<div class="sheet-head"><h3>Import</h3><button class="icon-btn" data-act="closeSheet">${I.x}</button></div>
    <div class="card" style="margin-top:0">
      <p style="margin-top:0"><b>Excel / CSV:</b> one row per test. Columns match the export (Code, Test Name, Category, Price, Tube…). Rows whose <b>Code</b> (or name) already exists are <b>updated</b>; others are <b>added</b>.</p>
      <p><b>JSON backup:</b> restores tests, settings and bill history from a full backup.</p>
      <p class="hint">Tube column accepts the tube id (gold, lavender, blue…) or tube name.</p>
      <button class="btn pri block lg" data-act="pickFile">${I.upload} Choose file</button>
      <button class="btn ghost block" style="margin-top:8px" data-act="exTemplate">${I.download} Download template</button>
    </div>`;
}
function testsToRows(list = Store.tests) {
  return [...list].sort(byName).map((t) => Object.fromEntries(FIELDS.map((f) => {
    let v = t[f.k];
    if (f.k === 'active') v = t.active === false ? 'No' : 'Yes';
    else if (f.bool) v = v ? 'Yes' : 'No';
    return [f.l, v ?? ''];
  })));
}
async function exportTests(kind, btn) {
  await busy(btn, async () => {
    await loadLib('XLSX');
    const ws = XLSX.utils.json_to_sheet(testsToRows());
    ws['!cols'] = FIELDS.map((f) => ({ wch: ['purpose', 'prep', 'prec', 'handle', 'type', 'ref', 'notes'].includes(f.k) ? 40 : f.k === 'name' ? 34 : 12 }));
    const stamp = new Date().toISOString().slice(0, 10);
    if (kind === 'csv') {
      downloadBlob(new Blob(['﻿' + XLSX.utils.sheet_to_csv(ws)], { type: 'text/csv;charset=utf-8' }), `tests_${stamp}.csv`);
    } else {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Tests');
      const tw = XLSX.utils.json_to_sheet(Store.settings.tubes.map((t) => ({ 'Tube id': t.id, Name: t.name, Additive: t.additive, 'Capacity mL': t.capacity, 'Draw order': t.order, Invert: t.inversions })));
      XLSX.utils.book_append_sheet(wb, tw, 'Tube ids');
      XLSX.writeFile(wb, `tests_${stamp}.xlsx`);
    }
    toast('Export ready', 'ok');
  });
}
async function exportTemplate(btn) {
  await busy(btn, async () => {
    await loadLib('XLSX');
    const ex = Object.fromEntries(FIELDS.map((f) => [f.l, { code: 'NEWT', name: 'Example Test', cat: 'Biochemistry', price: 500, tube: 'gold', sample: 'Serum', vol: 1, sep: 'No', fast: 0, time: 'Any time', tat: 'Same day', active: 'Yes' }[f.k] ?? '']));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([ex]), 'Tests');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(Store.settings.tubes.map((t) => ({ 'Tube id': t.id, Name: t.name }))), 'Tube ids');
    XLSX.writeFile(wb, 'test_import_template.xlsx');
  });
}
function exportBackup() {
  const data = { app: 'HomeLab', version: 1, exportedAt: new Date().toISOString(), settings: Store.settings, tests: Store.tests, bills: Store.bills(), drafts: getDrafts() };
  downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `homelab_backup_${new Date().toISOString().slice(0, 10)}.json`);
  toast('Backup downloaded', 'ok');
}
function rowToTest(row) {
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const keys = Object.keys(row);
  const t = {};
  FIELDS.forEach((f) => {
    const k = keys.find((x) => norm(x) === norm(f.l) || norm(x) === norm(f.k));
    if (k === undefined) return;
    let v = row[k];
    if (f.num) v = num(v);
    else if (f.bool) v = String(v).trim() === '' ? f.k === 'active' : isBool(v);
    else v = String(v ?? '').trim();
    t[f.k] = v;
  });
  if (t.tube) {
    const tb = Store.settings.tubes.find((x) => x.id.toLowerCase() === t.tube.toLowerCase() || x.name.toLowerCase() === t.tube.toLowerCase());
    if (tb) t.tube = tb.id;
  }
  return t;
}
async function handleImportFile(file) {
  if (!file) return;
  try {
    if (/\.json$/i.test(file.name)) {
      const data = JSON.parse(await file.text());
      const tests = Array.isArray(data) ? data : data.tests;
      if (!Array.isArray(tests)) throw new Error('Not a valid backup file.');
      const ok = await confirmDlg('Restore backup?', `${tests.length} tests${data.settings ? ', settings' : ''}${data.bills?.length ? `, ${data.bills.length} bills` : ''} will be restored. Existing tests with the same id are overwritten.`, 'Restore');
      if (!ok) return;
      await Store.saveTests(tests.filter((t) => t && t.name));
      if (data.settings) await Store.saveSettings(data.settings);
      if (Array.isArray(data.bills)) Store.importBills(data.bills);
      if (Array.isArray(data.drafts)) { const m = new Map(getDrafts().map((d) => [d.id, d])); data.drafts.forEach((d) => d && d.id && m.set(d.id, d)); putDrafts([...m.values()]); }
      closeSheet(); toast('Backup restored', 'ok'); render();
      return;
    }
    await loadLib('XLSX');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    const parsed = rows.map(rowToTest).filter((t) => t.name);
    if (!parsed.length) throw new Error('No rows with a "Test Name" column found.');
    const byCode = new Map(Store.tests.filter((t) => t.code).map((t) => [t.code.toUpperCase(), t]));
    const byNm = new Map(Store.tests.map((t) => [t.name.toLowerCase(), t]));
    let added = 0, updated = 0;
    const out = parsed.map((t) => {
      const ex = (t.code && byCode.get(t.code.toUpperCase())) || byNm.get(t.name.toLowerCase());
      if (ex) { updated++; return { ...ex, ...t, id: ex.id }; }
      added++; return { tube: 'gold', active: true, ...t };
    });
    const ok = await confirmDlg('Import tests?', `<b>${added}</b> new · <b>${updated}</b> updated, from ${esc(file.name)}.`, 'Import');
    if (!ok) return;
    await Store.saveTests(out);
    closeSheet(); toast(`Imported ${out.length} tests`, 'ok'); render();
  } catch (e) {
    console.error(e); toast(e.message || 'Import failed', 'err');
  }
}

/* ======================================================================
   EVENTS
   ====================================================================== */
const ACT = {
  tab: (el) => { S.sel.clear(); go(el.dataset.id); },
  back: () => appBack(),
  home: () => go('pos'),
  call: (el) => { location.href = 'tel:' + el.dataset.v; },
  whatsapp: (el) => busy(el, () => exportShare(true)),
  dupBill: (el) => { const b = billFor(el.dataset.id); if (b) duplicateBill(b); },
  delBill: (el) => { const b = billFor(el.dataset.id); if (b) deleteBillUI(b); },
  theme: () => {
    const d = document.documentElement;
    const nt = d.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    d.setAttribute('data-theme', nt);
    localStorage.setItem('lc_theme', nt);
    $('meta[name=theme-color]').setAttribute('content', nt === 'dark' ? '#1d1114' : '#fff1f3');
    renderTopbar();
  },
  closeSheet: () => closeSheet(),
  clearQ: (el) => { S[el.dataset.k] = ''; render(); const i = $(`[data-in="${el.dataset.k}"]`); i && i.focus(); },

  /* POS */
  cat: (el) => { S.cat = el.dataset.v; $$('#posCats .chip').forEach((c) => c.classList.toggle('on', c.dataset.v === S.cat)); renderPOSList(); },
  toggle: (el) => {
    const id = el.dataset.id;
    if (S.cart[id]) removeFromCart(id); else addToCart(id);
    saveDraft();
    el.classList.toggle('sel', !!S.cart[id]);
    $('.tadd', el).innerHTML = S.cart[id] ? I.check : I.plus;
    if (navigator.vibrate) navigator.vibrate(8);
    renderBottom();
    renderPOSList();
    renderTopbar();
    const cb = $('.cart-btn'); if (cb) { cb.classList.remove('bump'); void cb.offsetWidth; cb.classList.add('bump'); }
  },
  info: (el) => openTestDetail(el.dataset.id),
  toggleFromSheet: (el) => {
    const id = el.dataset.id;
    if (S.cart[id]) removeFromCart(id); else addToCart(id);
    saveDraft(); closeSheet(); render();
    toast(S.cart[id] ? 'Added to bill' : 'Removed from bill', 'ok');
  },
  clearCart: async () => {
    if (!(await confirmDlg('Clear this bill?', 'All selected tests, discounts, accessories and patient info will be cleared.', 'Clear', true))) return;
    resetDraft(); go('pos'); render();
  },
  goBill: () => go('bill'),

  /* Bill */
  sex: (el) => { S.pt.sex = S.pt.sex === el.dataset.v ? '' : el.dataset.v; saveDraft(); $$('[data-act="sex"]').forEach((b) => b.classList.toggle('on', b.dataset.v === S.pt.sex)); },
  idt: (el) => { const c = S.cart[el.dataset.id]; c.dt = c.dt === '%' ? 'amt' : '%'; el.textContent = c.dt === '%' ? '%' : cur(); saveDraft(); updateBill(); },
  rmItem: (el) => { removeFromCart(el.dataset.id); saveDraft(); render(); },
  ovrT: (el) => { if (S.ovr.t === el.dataset.v) return; S.ovr = { t: el.dataset.v, v: '' }; applyOverall(); saveDraft(); render(); },
  ovrQuick: (el) => { const v = el.dataset.v; S.ovr = { t: '%', v: v !== '' && S.ovr.t === '%' && S.ovr.v !== '' && num(S.ovr.v) === num(v) ? '' : v }; applyOverall(); saveDraft(); render(); },
  accP: (el) => { S.accTouched[el.dataset.id] = true; S.acc[el.dataset.id] = num(S.acc[el.dataset.id]) + 1; saveDraft(); refreshAcc(el.dataset.id); },
  accM: (el) => { S.accTouched[el.dataset.id] = true; S.acc[el.dataset.id] = Math.max(0, num(S.acc[el.dataset.id]) - 1); saveDraft(); refreshAcc(el.dataset.id); },
  accReset: () => { S.accTouched = {}; applyAutoAcc(); saveDraft(); render(); toast('Accessories reset to automatic', 'ok'); },
  coll: (el) => { S.coll = String(el.dataset.v); saveDraft(); $('#collChips').innerHTML = collChips(); const i = $('[data-in="coll"]'); if (i) i.value = S.coll; updateBill(); },
  payMode: (el) => { S.pay.mode = el.dataset.v; saveDraft(); $$('[data-act="payMode"]').forEach((c) => c.classList.toggle('on', c.dataset.v === S.pay.mode)); updateBill(); },
  generate: () => generateBill(),
  install: () => doInstall(),
  kit: (el) => {
    const b = billFor(el.dataset.b); if (!b) return;
    const d = kitDone(b);
    d.has(el.dataset.k) ? d.delete(el.dataset.k) : d.add(el.dataset.k);
    localStorage.setItem(kitKey(b), JSON.stringify([...d]));
    el.classList.toggle('done', d.has(el.dataset.k));
    const all = $('.kit-tile', el.parentElement);
    const c = $('#kitCount'); if (c) c.textContent = `${all.filter((x) => x.classList.contains('done')).length}/${all.length} packed`;
    if (navigator.vibrate) navigator.vibrate(6);
  },
  ptBook: () => { S.psq = ''; openSheet(`<div class="sheet-head"><h3>Previous patients</h3><button class="icon-btn" data-act="closeSheet">${I.x}</button></div>
    ${searchBox('psq', 'Search name, phone, address…')}<div id="ptList" style="margin-top:10px"></div>`); renderPtBook(); },
  pickPt: (el) => {
    const p = JSON.parse(el.dataset.p);
    S.pt = { name: p.name, age: p.age, sex: p.sex, phone: p.phone, address: p.address, ref: p.ref };
    saveDraft();
    if (sheetOpen()) closeSheet();
    render();
    toast(`${p.name || 'Patient'} filled in`, 'ok');
  },
  cartGo: () => {
    if (Object.keys(S.cart).filter(testById).length) { go('bill'); return; }
    if (getDrafts().length) { go('history'); toast('No open bill — pick a saved draft'); return; }
    toast('No tests selected yet');
  },
  installHide: () => { localStorage.setItem('lc_install_hide', '1'); render(); toast('Hidden. Clear site data to show it again.'); },
  saveDraftNamed: () => saveNamedDraft(),
  goDrafts: () => go('history'),
  openDraft: (el) => resumeDraft(el.dataset.id),
  delDraft: (el) => deleteDraft(el.dataset.id),
  editBill: (el) => { const b = S.bill && S.bill.id === el.dataset.id ? S.bill : Store.bills().find((x) => x.id === el.dataset.id); if (!b) return; if (S.billId === b.id && Object.keys(S.cart).length) go('bill'); else editBill(b); },

  /* Receipt */
  rview: (el) => { S.rview = el.dataset.v; render(); },
  exPrint: () => exportPrint(),
  exJpg: (el) => busy(el, exportJPG),
  exPdf: (el) => busy(el, exportPDF),
  exXls: (el) => busy(el, exportBillXLS),
  exShare: (el) => busy(el, () => exportShare(false)),
  newBill: () => { resetDraft(); S.bill = null; go('pos', { reset: true }); },

  /* Guide */
  gcat: (el) => { S.gcat = el.dataset.v; render(); },

  /* History */
  openBill: (el) => {
    const b = Store.bills().find((x) => x.id === el.dataset.id);
    if (!b) return;
    S.bill = b; go('receipt');
  },
  exBills: (el) => exportBillsXLS(el),

  /* Admin */
  acat: (el) => { S.acat = el.dataset.v; render(); },
  resetPw: async () => {
    const email = $('#loginForm [name=email]')?.value;
    if (!email) { toast('Enter the admin email first', 'err'); return; }
    await busy(null, async () => { await Store.resetPassword(email); toast('Password reset email sent', 'ok'); });
  },
  logout: async () => { await Store.logout(); S.sel.clear(); render(); toast('Signed out'); },
  seed: (el) => busy(el, async () => { await Store.seedSamples(); toast('Price list uploaded to Firebase', 'ok'); }),
  newTest: () => openSheet(testFormHTML({ active: true, tube: 'gold' })),
  editTest: (el) => { const t = testById(el.dataset.id); if (t) openSheet(testFormHTML(t)); },
  dupTest: (el) => { const t = testById(el.dataset.id); if (!t) return; const { id, ...rest } = t; openSheet(testFormHTML({ ...rest, code: '', name: rest.name + ' (copy)' })); toast('Duplicated — edit and save'); },
  delOne: (el) => deleteSelected([el.dataset.id]),
  asel: (el) => {
    const id = el.dataset.id;
    S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id);
    el.classList.toggle('sel', S.sel.has(id));
    renderBottom();
    if (S.sel.size === 11) toast('Note: delete works on max 10 tests at a time');
  },
  selAll: () => {
    const list = adminFiltered();
    const all = list.every((t) => S.sel.has(t.id));
    list.forEach((t) => (all ? S.sel.delete(t.id) : S.sel.add(t.id)));
    renderAdminList(); renderBottom();
  },
  selClear: () => { S.sel.clear(); renderAdminList(); renderBottom(); },
  selEdit: () => { const id = [...S.sel][0]; const t = testById(id); if (t) openSheet(testFormHTML(t)); },
  bulkEdit: () => openSheet(bulkFormHTML()),
  selDelete: () => deleteSelected([...S.sel]),
  settings: () => openSheet(settingsHTML()),
  addAccRow: () => { $('#accEd').insertAdjacentHTML('beforeend', accEdRow({})); $('#accEd').lastElementChild.querySelector('input').focus(); },
  addTubeRow: () => { $('#tubeEd').insertAdjacentHTML('beforeend', tubeEdRow({ order: 9, capacity: 5 })); $('#tubeEd').lastElementChild.querySelector('.inp').focus(); },
  rmRow: (el) => el.closest('.edrow').remove(),
  exportMenu: () => openSheet(exportMenuHTML()),
  importMenu: () => openSheet(importMenuHTML()),
  pickFile: () => { const f = $('#fileInput'); f.value = ''; f.click(); },
  exTestsXls: (el) => exportTests('xlsx', el),
  exTestsCsv: (el) => exportTests('csv', el),
  exBackup: () => exportBackup(),
  exTemplate: (el) => exportTemplate(el)
};

function syncDiscInputs() {
  Object.entries(S.cart).forEach(([id, c]) => {
    const i = $(`[data-in="idisc"][data-id="${id}"]`); if (i) i.value = c.d;
    const b = $(`[data-act="idt"][data-id="${id}"]`); if (b) b.textContent = c.dt === '%' ? '%' : cur();
  });
  $$('[data-act="ovrQuick"]').forEach((ch) => ch.classList.toggle('on', ch.dataset.v === '' ? S.ovr.v === '' : S.ovr.t === '%' && S.ovr.v !== '' && num(S.ovr.v) === num(ch.dataset.v)));
}
function refreshAcc(id) {
  const row = document.getElementById('acc-' + id);
  if (row) { const q = num(S.acc[id]); $('.stepper span', row).textContent = q; row.classList.toggle('has', q > 0); }
  updateBill();
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  e.stopPropagation();
  fn(el, e);
});

document.addEventListener('input', (e) => {
  const el = e.target;
  const k = el.dataset && el.dataset.in;
  if (!k) return;
  const v = el.value;
  switch (k) {
    case 'q': S.q = v; renderPOSList(); break;
    case 'gq': S.gq = v; renderGuideList(); break;
    case 'aq': S.aq = v; renderAdminList(); break;
    case 'hq': S.hq = v; renderHistoryList(); break;
    case 'psq': S.psq = v; renderPtBook(); break;
    case 'idisc': if (S.cart[el.dataset.id]) S.cart[el.dataset.id].d = v; saveDraft(); updateBill(); break;
    case 'ovr': S.ovr.v = v; applyOverall(); syncDiscInputs(); saveDraft(); updateBill(); break;
    case 'coll': S.coll = v; saveDraft(); $('#collChips').innerHTML = collChips(); updateBill(); break;
    case 'paid': S.pay.paid = v; saveDraft(); updateBill(); break;
    default:
      if (k.startsWith('pt.')) { S.pt[k.slice(3)] = v; saveDraft(); if (k === 'pt.name' || k === 'pt.phone') renderPtSug(); }
  }
});

document.addEventListener('toggle', (e) => {
  if (e.target.matches && e.target.matches('[data-guide]')) {
    S.guideOpen = e.target.open;
    const sm = e.target.querySelector('.g-t small');
    if (sm) sm.textContent = sm.textContent.replace(/tap to (open|close)$/, 'tap to ' + (S.guideOpen ? 'close' : 'open'));
  }
}, true);

document.addEventListener('submit', (e) => {
  const f = e.target;
  const btn = f.querySelector('[type=submit]');
  if (f.id === 'testForm') { e.preventDefault(); submitTestForm(f, btn); }
  else if (f.id === 'bulkForm') { e.preventDefault(); submitBulk(f, btn); }
  else if (f.id === 'settingsForm') { e.preventDefault(); submitSettings(f, btn); }
  else if (f.id === 'loginForm') {
    e.preventDefault();
    const fd = new FormData(f);
    busy(btn, async () => {
      try { await Store.login(String(fd.get('email') || ''), String(fd.get('password') || '')); }
      catch (err) {
        const code = err.code || '';
        throw new Error(/invalid-credential|wrong-password|user-not-found/.test(code) ? 'Wrong email or password.' : /too-many/.test(code) ? 'Too many attempts. Try later.' : err.message);
      }
      toast('Welcome, admin', 'ok'); render();
    });
  }
});

$('#fileInput').addEventListener('change', (e) => handleImportFile(e.target.files[0]));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if ($('#dialog').classList.contains('open') || sheetOpen()) appBack(); }
  if (e.key === '/' && S.page === 'pos' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); $('[data-in="q"]')?.focus(); }
});
window.addEventListener('online', renderTopbar);
window.addEventListener('offline', renderTopbar);
window.addEventListener('afterprint', () => { $('#printArea').innerHTML = ''; });

/* Re-render on data changes without destroying what the user is typing */
Store.onChange(() => {
  if (!Store.ready) return;
  const ae = document.activeElement;
  const typingInView = ae && $('#view').contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName);
  if (sheetOpen()) { S.dirtyWhileTyping = true; renderTopbar(); return; }
  if (typingInView) {
    if (S.page === 'pos') renderPOSList();
    else if (S.page === 'guide') renderGuideList();
    else if (S.page === 'admin' && Store.isAdmin()) renderAdminList();
    else if (S.page === 'bill') updateBill();
    renderTopbar();
    return;
  }
  render();
});

/* ---------------- boot ---------------- */
(async function boot() {
  loadDraft();
  renderTopbarSkeleton();
  await Store.init();
  if (!Store.settings.paymentModes.includes(S.pay.mode)) S.pay.mode = Store.settings.paymentModes[0];
  const qp = new URLSearchParams(location.search).get('page');
  if (qp && PAGES[qp] && !['bill', 'receipt'].includes(qp)) S.page = qp;
  if (S.page !== 'pos') NAV.stack = ['pos'];
  render();
  initBackHandling();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
function renderTopbarSkeleton() {
  $('#topbar').innerHTML = `<img class="logo" src="icons/icon.svg" alt=""><div class="tb-title"><div class="tb-name">HomeLab</div><div class="tb-sub">Loading…</div></div>`;
}
