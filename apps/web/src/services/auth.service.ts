import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  GoogleAuthProvider,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth } from '../lib/firebase';

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const subscribeToAuth = (callback: (user: User | null) => void) => onAuthStateChanged(auth, callback);

/** Creates the Firebase identity and sends the verification link. An unverified identity
 * remains in the pending-verification flow only; App never treats it as an app user. */
export async function register(email: string, password: string, fullName: string) {
  const displayName = fullName.trim().replace(/\s+/g, ' ');
  if (displayName.length < 2 || displayName.length > 100) throw new Error('INVALID_NAME');
  const credential = await createUserWithEmailAndPassword(auth, normalizeEmail(email), password);
  await sendEmailVerification(credential.user);
  await updateProfile(credential.user, { displayName });
  return credential.user;
}

export async function login(email: string, password: string) {
  const credential = await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
  if (!credential.user.emailVerified) {
    // Keep the Firebase session only so the verification screen can resend/check the link.
    // Protected application screens use authUser, which excludes unverified identities.
    throw new Error('EMAIL_NOT_VERIFIED');
  }
  return credential.user;
}

export async function loginWithGoogle() {
  const credential = await signInWithPopup(auth, new GoogleAuthProvider());
  if (!credential.user.emailVerified) throw new Error('EMAIL_NOT_VERIFIED');
  return credential.user;
}

export async function resendVerificationEmail(email: string, password: string) {
  const normalizedEmail = normalizeEmail(email);
  let user = auth.currentUser;
  if (!user || normalizeEmail(user.email || '') !== normalizedEmail) {
    if (user) await signOut(auth);
    user = (await signInWithEmailAndPassword(auth, normalizedEmail, password)).user;
  }
  await reload(user);
  if (user.emailVerified) throw new Error('EMAIL_ALREADY_VERIFIED');
  await sendEmailVerification(user);
}

/** Refreshes Firebase's cached verification flag; a subsequent credential sign-in
 * gives the app observer a clean verified auth event. */
export async function refreshVerifiedLogin(email: string, password: string) {
  const normalizedEmail = normalizeEmail(email);
  let user = auth.currentUser;
  if (!user || normalizeEmail(user.email || '') !== normalizedEmail) {
    if (user) await signOut(auth);
    user = (await signInWithEmailAndPassword(auth, normalizedEmail, password)).user;
  }
  await reload(user);
  if (!user.emailVerified) return null;
  await user.getIdToken(true);
  await signOut(auth);
  return (await signInWithEmailAndPassword(auth, normalizedEmail, password)).user;
}

export async function isAdminUser(user: User) {
  const token = await user.getIdTokenResult(true);
  const email = normalizeEmail(user.email || String(token.claims.email || ''));
  return email === 'ahmedm2004stv@gmail.com' && user.emailVerified;
}

export const logout = () => signOut(auth);
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, normalizeEmail(email));

export function authErrorMessage(error: unknown, language: 'ar' | 'en') {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  const ar: Record<string, string> = {
    'auth/invalid-email': 'صيغة البريد الإلكتروني غير صحيحة.',
    'auth/email-already-in-use': 'هذا البريد مسجل مسبقاً. سجّل الدخول أو أعد إرسال رسالة التأكيد.',
    'auth/weak-password': 'كلمة المرور ضعيفة؛ استخدم 6 أحرف على الأقل.',
    'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة.',
    'auth/user-not-found': 'لا يوجد حساب بهذا البريد.',
    'auth/wrong-password': 'كلمة المرور غير صحيحة.',
    'auth/too-many-requests': 'أوقفت Firebase المحاولات مؤقتاً. انتظر قليلاً ثم أعد المحاولة.',
    'auth/operation-not-allowed': 'تسجيل البريد وكلمة المرور غير مفعّل في Firebase Authentication لهذا المشروع.',
    'auth/invalid-api-key': 'إعداد Firebase غير صحيح. راجع VITE_FIREBASE_API_KEY في بيئة النشر.',
    'auth/network-request-failed': 'تعذر الاتصال بخدمة Firebase. تحقق من الإنترنت وحاول مجدداً.',
    'auth/quota-exceeded': 'وصل المشروع إلى حد إرسال الرسائل. راجع حصص Firebase Authentication.',
    'auth/unauthorized-continue-uri': 'نطاق التطبيق غير مصرح به في Firebase Authentication؛ أضفه إلى Authorized domains.',
    'auth/invalid-continue-uri': 'رابط التطبيق غير صالح. راجع نطاقات Firebase المصرح بها.',
    'auth/email-already-verified': 'هذا البريد مؤكد بالفعل. سجّل الدخول للمتابعة.',
    'EMAIL_ALREADY_VERIFIED': 'هذا البريد مؤكد بالفعل. سجّل الدخول للمتابعة.',
    EMAIL_NOT_VERIFIED: 'هذا البريد غير مؤكد بعد. أعد إرسال الرسالة أو أكد الرابط ثم اختر «تحققت من بريدي».',
    ADMIN_UNAUTHORIZED: 'هذا الحساب لا يملك صلاحية دخول لوحة الإدارة.',
    INVALID_NAME: 'اكتب الاسم بطول يتراوح بين حرفين و100 حرف.',
  };
  const en: Record<string, string> = {
    'auth/invalid-email': 'The email address is invalid.',
    'auth/email-already-in-use': 'This email is already registered. Sign in or resend the verification email.',
    'auth/weak-password': 'The password is too weak; use at least 6 characters.',
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/user-not-found': 'No account exists for this email.',
    'auth/wrong-password': 'The password is incorrect.',
    'auth/too-many-requests': 'Firebase temporarily blocked attempts. Wait and try again.',
    'auth/operation-not-allowed': 'Email/password sign-in is not enabled in Firebase Authentication for this project.',
    'auth/invalid-api-key': 'Firebase configuration is invalid. Check VITE_FIREBASE_API_KEY in the deployment environment.',
    'auth/network-request-failed': 'Could not reach Firebase. Check your internet connection and retry.',
    'auth/quota-exceeded': 'The project reached its email quota. Check Firebase Authentication quotas.',
    'auth/unauthorized-continue-uri': 'This app domain is not authorized in Firebase Authentication. Add it to Authorized domains.',
    'auth/invalid-continue-uri': 'The app link is invalid. Check Firebase authorized domains.',
    'auth/email-already-verified': 'This email is already verified. Sign in to continue.',
    'EMAIL_ALREADY_VERIFIED': 'This email is already verified. Sign in to continue.',
    EMAIL_NOT_VERIFIED: 'This email is not verified yet. Resend the email or verify the link, then choose “I verified my email”.',
    ADMIN_UNAUTHORIZED: 'This account is not authorized to access the admin dashboard.',
    INVALID_NAME: 'Enter a name between 2 and 100 characters.',
  };
  const messages = language === 'ar' ? ar : en;
  const message = error instanceof Error ? error.message : '';
  return messages[code] || messages[message] || (language === 'ar' ? 'تعذر إكمال العملية. تحقق من إعداد Firebase والاتصال ثم حاول مجدداً.' : 'Could not complete the request. Check Firebase configuration and connectivity, then retry.');
}
