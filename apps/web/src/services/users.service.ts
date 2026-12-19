import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { UserProfile } from '../types/domain';

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snapshot = await getDoc(doc(db, 'users', uid));
  return snapshot.exists() ? (snapshot.data() as UserProfile) : null;
}

export interface UserStatistics {
  totalExamsCreated: number;
  totalExamsCompleted: number;
  totalQuestionsAnswered: number;
  totalCorrectAnswers: number;
  totalIncorrectAnswers: number;
  averageScore: number;
  highestScore: number;
  totalStudyTimeSeconds: number;
}

export async function getUserStatistics(uid: string): Promise<UserStatistics | null> {
  const snapshot = await getDoc(doc(db, 'user_statistics', uid));
  return snapshot.exists() ? (snapshot.data() as UserStatistics) : null;
}
