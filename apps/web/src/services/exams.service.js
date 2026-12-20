import { collection, doc, getDocs, orderBy, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';

async function authenticatedPost(path, user, payload) {
  if (!user?.emailVerified) throw new Error('يلزم تسجيل الدخول ببريد مؤكد.');
  const token = await user.getIdToken();
  const response = await fetch(path, {
    method: 'POST',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    credentials: 'same-origin',
    signal: AbortSignal.timeout(70_000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(typeof result.error === 'string' ? result.error : 'تعذر إكمال الطلب.');
    error.code = typeof result.code === 'string' ? result.code : 'UNKNOWN_ERROR';
    error.requestId = typeof result.requestId === 'string' ? result.requestId : '';
    throw error;
  }
  return result;
}

export async function generateExam(user, { sourceText, title, fileId, sourceFileType, sourceFileSize, questionCount, difficulty, provider, model }) {
  return authenticatedPost('/api/generate-exam', user, {
    sourceText, title, fileId, sourceFileName: title, sourceFileType, sourceFileSize,
    questionCount, difficulty, provider, model,
  });
}

export async function submitExam(user, examId, answers, durationSeconds) {
  return authenticatedPost('/api/submit-exam', user, { examId, answers, durationSeconds });
}

export async function listUserExams(uid) {
  const exams = collection(db, 'users', uid, 'exams');
  const snapshot = await getDocs(query(exams, orderBy('createdAt', 'desc')));
  return snapshot.docs.map(item => ({ examId: item.id, ...item.data() }));
}

export async function getExamQuestions(uid, examId) {
  const questions = collection(db, 'users', uid, 'exams', examId, 'questions');
  const snapshot = await getDocs(query(questions, orderBy('questionNumber', 'asc')));
  return snapshot.docs.map(item => ({ questionId: item.id, ...item.data() }));
}

export async function listExamAttempts(uid, examId) {
  const attempts = collection(db, 'users', uid, 'attempts');
  const snapshot = await getDocs(query(attempts, where('examId', '==', examId), orderBy('submittedAt', 'desc')));
  return snapshot.docs.map(item => ({ attemptId: item.id, ...item.data() }));
}

export function userExamRef(uid, examId) {
  return doc(db, 'users', uid, 'exams', examId);
}
