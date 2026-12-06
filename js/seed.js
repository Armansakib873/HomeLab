/* Default settings and tube master (first-run data; editable from Admin → Settings).
   The test list itself lives in js/tests-data.js. */

const DEFAULT_TUBES = [
  { id: 'culture', name: 'Blood Culture Bottle', color: '#7c3aed', additive: 'Aerobic / anaerobic broth', capacity: 10, order: 1, inversions: 'Gently 2–3', kind: 'blood', billAs: '', note: 'Disinfect the bottle septum with 70% alcohol. Fill first in the draw order. Do not overfill (8–10 mL adult).' },
  { id: 'blue', name: 'Light Blue Top', color: '#60a5fa', additive: '3.2% Sodium Citrate (1:9)', capacity: 2.7, order: 2, inversions: '3–4', kind: 'blood', billAs: 'tube', note: 'Must be filled to the fill line. If using a butterfly as the first tube, draw a discard tube first.' },
  { id: 'red', name: 'Red Top', color: '#ef4444', additive: 'Clot activator (plain)', capacity: 5, order: 4, inversions: '5', kind: 'blood', billAs: 'tube', note: 'Keep upright 30 min to clot before centrifuging.' },
  { id: 'gold', name: 'Gold / Yellow SST (Clot)', color: '#eab308', additive: 'Clot activator + gel separator', capacity: 5, order: 5, inversions: '5', kind: 'blood', billAs: 'tube', note: 'Keep upright 30 min to clot; centrifuge within 2 h.' },
  { id: 'green', name: 'Green Top (Heparin)', color: '#22c55e', additive: 'Sodium / Lithium Heparin', capacity: 4, order: 6, inversions: '8–10', kind: 'blood', billAs: 'tube', note: 'Mix gently, do not shake. Karyotyping / osmotic fragility need sodium heparin.' },
  { id: 'lavender', name: 'Lavender / Purple Top (EDTA)', color: '#a855f7', additive: 'K2 / K3 EDTA', capacity: 3, order: 7, inversions: '8–10', kind: 'blood', billAs: 'tube', note: 'Mix immediately to prevent micro-clots. Never draw before serum/heparin tubes (EDTA carry-over).' },
  { id: 'gray', name: 'Gray Top (Fluoride)', color: '#9ca3af', additive: 'Sodium Fluoride / K-Oxalate', capacity: 2, order: 8, inversions: '8–10', kind: 'blood', billAs: 'tube', note: 'Glucose preservative. Write sample time (fasting / PP) on label.' },
  { id: 'urine', name: 'Urine Container (Pot)', color: '#fde047', additive: 'Sterile, none', capacity: 50, order: 20, inversions: '—', kind: 'other', billAs: 'pot', note: 'Clean-catch midstream. Close lid tightly; deliver within 2 h or refrigerate.' },
  { id: 'urine24', name: '24-hour Urine Container', color: '#facc15', additive: 'Large container (± preservative)', capacity: 3000, order: 21, inversions: '—', kind: 'other', billAs: 'pot', note: 'Hand over in advance with written 24-h collection instructions.' },
  { id: 'stool', name: 'Stool Container', color: '#a16207', additive: 'None', capacity: 10, order: 22, inversions: '—', kind: 'other', billAs: 'pot', note: 'Pea-size (formed) or 5 mL (liquid). Avoid urine contamination.' },
  { id: 'sterile', name: 'Sterile Container (CSF / Sputum / Fluid)', color: '#38bdf8', additive: 'Sterile, none', capacity: 10, order: 23, inversions: '—', kind: 'other', billAs: 'pot', note: 'Sterile, leak-proof; label the container, not the lid.' },
  { id: 'semen', name: 'Semen Container (Sterile, wide-mouth)', color: '#e2e8f0', additive: 'Sterile, none', capacity: 10, order: 24, inversions: '—', kind: 'other', billAs: 'pot', note: 'Keep at body temperature; deliver within 30–60 min.' },
  { id: 'swab', name: 'Sterile Swab (Transport)', color: '#cbd5e1', additive: 'Amies / Stuart medium', capacity: 1, order: 25, inversions: '—', kind: 'other', billAs: '', note: 'Collect before antibiotics; keep in transport medium.' },
  { id: 'none', name: 'No specimen (Service / bedside)', color: '#94a3b8', additive: '', capacity: 1, order: 99, inversions: '—', kind: 'service', billAs: '', note: 'Imaging, cardiology, procedures or bedside tests — no tube needed.' }
];

const DEFAULT_SETTINGS = {
  labName: 'My Diagnostic Lab',
  tagline: 'Home Sample Collection',
  address: 'Your address here',
  phone: '+880 1XXX-XXXXXX',
  currency: '৳',
  invoicePrefix: 'HC',
  collectionChips: [100, 200, 300, 400, 500],
  paymentModes: ['Cash', 'bKash', 'Nagad', 'Card', 'Due'],
  receiptFooter: 'Thank you for choosing us. Reports will be delivered as per turnaround time. Please keep this receipt for report collection.',
  /* Prices from "Test_Price Final.xlsx". Auto rules: tourniquet = 1 for any blood test,
     media plate = 1 per culture (C/S) test. Both stay editable on the bill. */
  accessories: [
    { id: 'needle', name: 'Needle', price: 20 },
    { id: 'tube', name: 'Tube', price: 20 },
    { id: 'tourniquet', name: 'Tourniquet', price: 50 },
    { id: 'mediaplate', name: 'Media Plate', price: 30 },
    { id: 'pot', name: 'Pot / Container', price: 20 }
  ],
  tubes: DEFAULT_TUBES
};

const DEFAULT_CATEGORIES = ['Haematology', 'Biochemistry', 'Hormone', 'Serology', 'Tumour Marker', 'Microbiology', 'Molecular', 'Genetics', 'Urine', 'Stool', 'Clinical Pathology', 'Radiology', 'Cardiology', 'Procedures'];
