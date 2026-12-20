export type Language = 'ar' | 'en';
export type AccountStatus = 'active' | 'suspended' | 'pending';
export type UserRole = 'user' | 'admin';
export type ExamStatus = 'ready' | 'completed';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'mixed';
export type QuestionType = 'single' | 'true-false' | 'multiple';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  photoURL: string | null;
  phoneNumber: string | null;
  accountStatus: AccountStatus;
  role: UserRole;
  preferredLanguage: Language;
  createdAt: unknown;
  updatedAt: unknown;
  lastLoginAt: unknown;
  emailVerified: boolean;
  totalExamsCreated: number;
  totalExamsCompleted: number;
  totalQuestionsAnswered: number;
}

export interface ExamSummary {
  examId: string;
  userId: string;
  title: string;
  sourceFileName: string;
  sourceFileType: 'pdf' | 'docx' | 'pptx';
  sourceFileSize: number;
  sourceFileId: string;
  aiProvider: 'gemini' | 'openrouter';
  modelId: string;
  language: Language;
  difficulty: Difficulty;
  totalQuestions: number;
  status: ExamStatus;
  createdAt: unknown;
  updatedAt: unknown;
}
