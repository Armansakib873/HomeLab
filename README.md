# LabCollect — Home Sample Collection App

Mobile-first web app (PWA, installable on a phone) for home sample collection:
POS billing, money receipt, tube/collection guide, master test guide, admin test management. Firebase Firestore for cloud data.

## Run locally

```powershell
npx --yes http-server -p 5173 -c-1
```

Open http://localhost:5173. Without Firebase config it runs in **Local mode** (data saved in this browser only, admin password `admin123`, set in `js/firebase-config.js`).

## Connect Firebase

1. https://console.firebase.google.com → **Add project** → **Add app → Web** → copy the config.
2. Paste it into `js/firebase-config.js` (`window.FIREBASE_CONFIG`).
3. **Build → Firestore Database → Create database** (production mode).
4. **Build → Authentication → Sign-in method → Email/Password → Enable.** Then **Users → Add user**: your one admin account.
5. Put the admin email in `window.ADMIN_EMAIL` (`js/firebase-config.js`) **and** in `firestore.rules`.
6. Publish the rules: paste `firestore.rules` into **Firestore → Rules**, or run `firebase deploy --only firestore:rules`.
7. Open the app → **Admin** → sign in → **Load 180 tests** (first time only). This uploads the test list and settings to Firestore.

This project is already wired to Firebase project **AUTOLAB** (`autolab-5df39`), with admin `shymon787@gmail.com`.

## Deploy (free hosting)

```powershell
npm install -g firebase-tools
```
```powershell
firebase login
```
```powershell
firebase init hosting
```
```powershell
firebase deploy
```

Choose the existing project and keep `.` as the public folder (don't overwrite `index.html`). After deploying, open the URL on your phone → browser menu → **Add to Home screen**.

## Features

| Area | What it does |
|---|---|
| **Billing (POS)** | Search/category chips, multi-select tests, per-test discount (% or amount), overall discount (% or amount, tests only), accessories with qty steppers + **Auto-fill** from tube count, collection charge chips (100–500 + custom), payment mode, paid/due/change. Draft survives refresh. |
| **Receipt** | Money receipt and **Sample Collection Guide** (fasting, timing, tubes in CLSI order of draw with counts and inversions, other specimens, kit checklist, test-specific precautions, standard procedure). Print, JPG, PDF, Excel, Share. |
| **Test Guide** | Professional detail per test: purpose, method, sample, tube, volume, fasting, best time, TAT, prep, precautions, handling, reference range. |
| **Bills** | History on this device, today's totals, Excel export. |
| **Admin** | One admin login. Add, edit, duplicate tests; multi-select with bulk edit (price set / ±% / ±amount / round, category, tube, fasting, TAT, status); delete max 10 at once (enforced in app + data layer). Settings: lab info, currency, chips, payment modes, accessories & prices, tubes (colour, capacity, draw order). |
| **Data** | Export tests to Excel/CSV, full JSON backup (tests + settings + bills), Excel template; import Excel/CSV (updates by Code or name, adds new) or restore a JSON backup. |

## Files

- `index.html`: app shell
- `css/styles.css`: design system (light/dark)
- `js/firebase-config.js`: **your Firebase keys + admin email**
- `js/seed.js`: default tubes, accessories & settings
- `js/tests-data.js`: 180 tests from Test_Price Final.xlsx with professional details (first-run data)
- `js/store.js`: Firestore/localStorage data layer + auth
- `js/app.js`: UI, billing, guide, exports, admin
- `firestore.rules`: security rules (public read, admin-only write)
- `sw.js`, `manifest.json`: offline/installable PWA

> The sample test prices and reference ranges are placeholders. Review them against your own lab's SOPs before use.
