export type Language = 'ar' | 'en';
export type AccountStatus = 'active' | 'suspended' | 'pending';
export type UserRole = 'user' | 'admin';
export type ExamStatus = 'processing' | 'ready' | 'failed';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'mixed';
export type QuestionType = 'mcq' | 'true_false' | 'multiple_select' | 'direct';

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
  sourceFileType: 'pdf' | 'doc' | 'docx' | 'ppt' | 'pptx';
  aiProvider: 'gemini' | 'openrouter';
  modelId: string;
  language: Language;
  difficulty: Difficulty;
  totalQuestions: number;
  status: ExamStatus;
  createdAt: unknown;
  updatedAt: unknown;
}
