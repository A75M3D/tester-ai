# Tester AI Firestore schema

Project: `tester-ai-4518`

The following schema is the canonical application contract. Every document has a server timestamp where marked, and every user-owned document must include the authenticated UID in `userId` or use the UID as its document path.

## Collections

| Collection/path | Document ID | Purpose | Client access |
|---|---|---|---|
| `users/{uid}` | Firebase Auth UID | Profile, status, language, counters | Owner read; limited owner update; admin read |
| `users/{uid}/files/{fileId}` | Google Drive file ID | Verified Drive file metadata; never a public download link | Owner/admin read; backend-only write |
| `users/{uid}/exams/{examId}` | UUID / `examId` | Exam configuration and lifecycle | Owner read; backend-only write; admin read |
| `users/{uid}/exams/{examId}/questions/{questionId}` | UUID / `questionId` | Public question content without answer keys | Owner read; backend-only write |
| `users/{uid}/attempts/{attemptId}` | UUID / `attemptId` | Submitted answers and server-scored review | Owner/admin read; backend-only write |
| `users/{uid}/notifications/{notificationId}` | Auto ID | User notifications | Owner read and `isRead` update |
| `users/{uid}/support_messages/{messageId}` | Auto ID | Support conversations | Owner create/read; admin update |
| `user_statistics/{uid}` | User UID | Aggregated learning statistics | Owner/admin read; backend-only write except an optional zero-only initialization |
| `ai_models/{modelId}` | Stable model ID | Approved model catalog | Enabled models read; admin write |
| `ai_api_keys/{keyId}` | Auto ID | Non-secret key metadata only | Admin only |
| `ai_usage_logs/{logId}` | Auto ID | Sanitized usage telemetry | Owner/admin read; backend-only write |
| `system_settings/{settingId}` | Stable setting ID | Runtime settings and limits | Admin only |
| `security_audit_logs/{logId}` | Auto ID | Administrative security events | Admin read; backend-only write |

## Document fields

### `users/{uid}`

`uid` string, `fullName` string, `email` string, `photoURL` string or null, `phoneNumber` string or null, `accountStatus` enum (`active|suspended|pending`), `role` enum (`user|admin`), `preferredLanguage` enum (`ar|en`), `createdAt` timestamp, `updatedAt` timestamp, `lastLoginAt` timestamp, `emailVerified` boolean, and numeric counters `totalExamsCreated`, `totalExamsCompleted`, `totalQuestionsAnswered`.

The client may update only `fullName`, `photoURL`, `phoneNumber`, `preferredLanguage`, `updatedAt`, and `lastLoginAt`. Role, status, verification, ownership, timestamps, and counters are protected.

### `users/{uid}/exams/{examId}`

`examId`, `userId`, `title`, `sourceFileName`, `sourceFileType` (`pdf|docx|pptx`), `sourceFileSize`, `sourceFileId` (private Drive identifier), `aiProvider`, `modelId`, `language`, `difficulty`, `totalQuestions`, `status`, `createdAt`, `updatedAt`, and `completedAt`.

Status values used by the API are `ready` and `completed`. A completed exam remains available for additional attempts; each submission creates a separate attempt. Trusted answer keys and final scoring data are not client-writable.

### Questions, attempts, and operational documents

Questions contain `questionId`, `examId`, `userId`, `questionNumber`, `text`, `type` (`single|multiple|true-false`), `options`, `explanation`, optional `source`, and server timestamps. They never contain correct answer indexes.

Attempts contain `attemptId`, `examId`, `userId`, `answers` (per-question `selected`, `correct`, and `isCorrect`, written only after submission), `totalQuestions`, `answeredQuestions`, `correctAnswers`, `incorrectAnswers`, `unansweredQuestions`, `score`, `percentage`, `durationSeconds`, `status`, `startedAt`, `submittedAt`, and `createdAt`. Firebase rules make all attempt writes server-only.

`user_statistics/{uid}` contains `userId`, `totalExamsCreated`, `totalExamsCompleted` (submitted attempts), `totalQuestionsAnswered`, `totalCorrectAnswers`, `totalIncorrectAnswers`, `averageScore`, `highestScore`, `totalStudyTimeSeconds`, `lastActivityAt`, and `updatedAt`.

Notifications contain `notificationId`, `userId`, `title`, `message`, `type`, `isRead`, and `createdAt`. Support messages contain `messageId`, `userId`, `subject`, `message`, `status`, `adminReply`, `createdAt`, and `updatedAt`.

`ai_models` contains `modelId`, `provider`, `displayName`, `description`, `enabled`, `isDefault`, `isFree`, `availabilityStatus`, `supportedFileTypes`, `supportedLanguages`, `createdAt`, and `updatedAt`. `ai_api_keys` must contain metadata and a secret reference only; raw keys are forbidden. Usage logs must never contain keys, passwords, full documents, or sensitive prompts.

## Server-only collections and security boundary

`private_exam_answer_keys/{examId}`, `drive_upload_sessions/{uploadId}`, and `api_rate_limits/{uid_action}` are inaccessible to clients. `/api/generate-exam` writes public question documents and the separate private key in one Firestore batch. `/api/submit-exam` checks answers inside a transaction and only then returns/persists the answer review, so a client cannot fetch correct indexes before its first submission. Vercel Functions require Firebase Admin credentials, provider keys and Google OAuth credentials in server-only environment variables; each user refresh token remains encrypted under that user’s integration document. Local builds do not prove those credentials or live services are configured.
