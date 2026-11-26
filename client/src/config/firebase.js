import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;

const isPlaceholder = (v) => !v || v.includes('YOUR_FIREBASE_') || v.trim() === '';

export const isFirebaseClientConfigured = !isPlaceholder(apiKey) && !isPlaceholder(projectId);

let app = null;
let firebaseAuth = null;
let firestoreDb = null;

if (isFirebaseClientConfigured) {
  app = initializeApp({
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID
  });
  firebaseAuth = getAuth(app);
  firestoreDb = getFirestore(app);
}

export { firebaseAuth, firestoreDb };
