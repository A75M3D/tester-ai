import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

/**
 * Creates only user-owned documents and is safe to call on every auth event.
 * It never overwrites protected profile fields or creates admin/system data.
 */
export async function bootstrapUserData(user) {
  if (!user?.uid) return { createdProfile: false, createdStatistics: false };

  const userRef = doc(db, 'users', user.uid);
  const statisticsRef = doc(db, 'user_statistics', user.uid);
  const [userSnapshot, statisticsSnapshot] = await Promise.all([
    getDoc(userRef),
    getDoc(statisticsRef),
  ]);

  const writes = [];
  let createdProfile = false;
  let createdStatistics = false;

  if (!userSnapshot.exists()) {
    writes.push(setDoc(userRef, {
      uid: user.uid,
      fullName: user.displayName || '',
      email: user.email || '',
      photoURL: user.photoURL || null,
      phoneNumber: user.phoneNumber || null,
      accountStatus: 'active',
      role: 'user',
      preferredLanguage: navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en',
      emailVerified: user.emailVerified,
      totalExamsCreated: 0,
      totalExamsCompleted: 0,
      totalQuestionsAnswered: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    }, { merge: false }));
    createdProfile = true;
  } else {
    // Only refresh a non-sensitive activity timestamp on an existing profile.
    writes.push(setDoc(userRef, {
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true }));
  }

  if (!statisticsSnapshot.exists()) {
    writes.push(setDoc(statisticsRef, {
      userId: user.uid,
      totalExamsCreated: 0,
      totalExamsCompleted: 0,
      totalQuestionsAnswered: 0,
      totalCorrectAnswers: 0,
      totalIncorrectAnswers: 0,
      averageScore: 0,
      highestScore: 0,
      totalStudyTimeSeconds: 0,
      lastActivityAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: false }));
    createdStatistics = true;
  }

  await Promise.all(writes);
  return { createdProfile, createdStatistics };
}
