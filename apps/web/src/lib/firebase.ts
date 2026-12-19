import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// Firebase Web configuration is public client configuration. It is not a server secret.
// Provider keys and Firebase Admin credentials must never be placed here.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyApEFmF_crnB5k49rpm5jViVotAc4LSbBY',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'tester-ai-4518b.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'tester-ai-4518b',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'tester-ai-4518b.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '515182918386',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:515182918386:web:f33e6e0117c42821c52e6b',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-9C62H38B8F',
};

export const firebaseConfigured = Boolean(firebaseConfig.projectId);
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export default app;
