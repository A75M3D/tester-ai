import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

export const subscribeToAuth = (callback: (user: User | null) => void) => onAuthStateChanged(auth, callback);

export async function register(email: string, password: string, fullName: string) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName: fullName });
  await setDoc(doc(db, 'users', credential.user.uid), {
    uid: credential.user.uid,
    fullName,
    email: credential.user.email,
    photoURL: null,
    phoneNumber: null,
    accountStatus: 'active',
    role: 'user',
    preferredLanguage: 'ar',
    emailVerified: credential.user.emailVerified,
    totalExamsCreated: 0,
    totalExamsCompleted: 0,
    totalQuestionsAnswered: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
  });
  return credential.user;
}

export async function login(email: string, password: string) {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  await setDoc(doc(db, 'users', credential.user.uid), { lastLoginAt: serverTimestamp() }, { merge: true });
  return credential.user;
}

export const logout = () => signOut(auth);
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email);
