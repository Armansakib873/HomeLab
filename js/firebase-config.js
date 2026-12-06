/* =====================================================================
   FIREBASE — project "AUTOLAB" (autolab-5df39)
   This web config is public by design (it identifies the project).
   Security comes from firestore.rules + Firebase Authentication.

   To go back to LOCAL MODE (browser-only data), set apiKey to "YOUR_API_KEY".
   ===================================================================== */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyDQtz0OHnvC1d8-cpPaht-SnMR_gDJew84",
  authDomain: "autolab-5df39.firebaseapp.com",
  projectId: "autolab-5df39",
  storageBucket: "autolab-5df39.firebasestorage.app",
  messagingSenderId: "752113874139",
  appId: "1:752113874139:web:0db8f4064d20a7000a08fe",
  measurementId: "G-L9Y5T4W5VN"
};

/* The single admin who can add / edit / delete tests and settings.
   Must match the email in firestore.rules and an Email/Password user in Firebase Authentication. */
window.ADMIN_EMAIL = "shymon787@gmail.com";

/* LOCAL MODE ONLY (no Firebase): password to unlock the Admin tab. */
window.LOCAL_ADMIN_PASSWORD = "admin123";
