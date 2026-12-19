import { auth } from '../lib/firebase';
import { extractDocumentText, type DocumentFileType } from '../lib/documentText';
import type { ExamQuestion, Difficulty } from '../lib/examDomain';

export type GeneratedExam = { questions: ExamQuestion[]; difficulty: Difficulty; sourceFileName?: string };

export async function extractExamDocument(file: File, type: DocumentFileType) {
  return extractDocumentText(file, type);
}

export async function generateExamFromDocument(input: {
  sourceText: string;
  questionCount: number;
  difficulty: Difficulty;
  sourceFileName?: string;
}) {
  const user = auth.currentUser;
  const testMode = import.meta.env.VITE_TEST_MODE === 'true';
  if (!user && !testMode) throw new Error('يجب تسجيل الدخول قبل إنشاء الاختبار.');
  const token = user ? await user.getIdToken() : '';
  const response = await fetch('/api/generate-exam', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(testMode ? { 'X-Tester-Test-Mode': 'true' } : {}) },
    body: JSON.stringify(input),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof payload.error === 'string' ? payload.error : 'تعذر إنشاء الاختبار حالياً.');
  return payload.exam as GeneratedExam;
}
