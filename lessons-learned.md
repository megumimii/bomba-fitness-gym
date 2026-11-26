# Bomba Fitness Gym — Lessons Learned

This file records issues encountered, root causes, and preventive measures during development. Never delete previous entries.

---

## Lesson 1: Firestore Client "Permission Denied" & Backend 500 Proxy Refusal
- **Problem**:
  1. Frontend console threw: `@firebase/firestore: Uncaught Error in snapshot listener: FirebaseError: [code=permission-denied]: Missing or insufficient permissions` on `onSnapshot(doc(firestoreDb, 'gymStats', 'live'))`.
  2. Frontend network tab showed repeated `500 (Internal Server Error)` on `:5173/api/coaches`, `:5173/api/equipment`, `:5173/api/inventory`, and `:5173/api/attendance/live`.
- **Root Cause**:
  1. Cloud Firestore projects in Firebase default to locked-down security rules (`allow read, write: if false;` or auth-only). The project's [firestore.rules](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/firestore.rules) (which allow public read on `gymStats/live`) had not yet been published in the Firebase Console. Additionally, `onSnapshot` lacked an error callback, causing it to bubble as an uncaught exception in the browser.
  2. The Express backend server on port 5000 was either not running or had separate `.env` paths (`server/.env` vs root `.env`), causing Vite's proxy (`localhost:5173/api/... -> localhost:5000`) to return ECONNREFUSED (HTTP 500). Furthermore, a stray character `Y` was present at the end of `FIREBASE_PRIVATE_KEY` in `.env`.
- **Prevention**:
  1. Always provide an error callback in client `onSnapshot` listeners to gracefully log warnings without throwing uncaught exceptions.
  2. Update `server/src/config/env.js` to automatically fall back from `server/.env` to root `.env`, and sanitize `FIREBASE_PRIVATE_KEY` to strip any accidental trailing characters after `-----END PRIVATE KEY-----`.
  3. Automatically check and seed Cloud Firestore on server startup (`seedFirestoreIfEmpty`) so that `gymStats/live` and initial catalogs exist immediately once credentials are provided.
  4. Provide clear instructions to deploy [firestore.rules](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/firestore.rules) in the Firebase Console.

