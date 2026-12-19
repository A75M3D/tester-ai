# Tester AI Firestore schema

Project: `tester-ai-4518`

The following schema is the canonical application contract. Every document has a server timestamp where marked, and every user-owned document must include the authenticated UID in `userId` or use the UID as its document path.

## Collections

| Collection/path | Document ID | Purpose | Client access |
|---|---|---|---|
| `users/{uid}` | Firebase Auth UID | Profile, status, language, counters | Owner read; limited owner update; admin read |
| `users/{uid}/exams/{examId}` | Auto ID / `examId` | Exam configuration and lifecycle | Owner read/create/update; admin read |
| `users/{uid}/exams/{examId}/questions/{questionId}` | Auto ID | Question content and protected answer reference | Owner read; backend-only write |
| `users/{uid}/attempts/{attemptId}` | Auto ID | In-progress and submitted attempts | Owner read/create/update; no delete |
| `users/{uid}/notifications/{notificationId}` | Auto ID | User notifications | Owner read and `isRead` update |
| `users/{uid}/support_messages/{messageId}` | Auto ID | Support conversations | Owner create/read; admin update |
| `user_statistics/{uid}` | User UID | Aggregated learning statistics | Owner/admin read; backend-only write |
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

`examId`, `userId`, `title`, `description`, `sourceFileName`, `sourceFileType`, `sourceFileSize`, `sourceFilePath`, `aiProvider`, `modelId`, `language`, `difficulty`, `totalQuestions`, `questionTypes`, `durationMinutes`, `shuffleQuestions`, `shuffleAnswers`, `showAnswersAfterEachQuestion`, `status`, `createdAt`, `updatedAt`, and `completedAt`.

Allowed status values are `processing`, `ready`, and `failed`. Trusted answer keys and final scoring data are not client-writable.

### Questions, attempts, and operational documents

Questions contain `questionId`, `examId`, `userId`, `questionNumber`, `questionText`, `questionType`, `options`, `explanation`, `difficulty`, `sourceReference`, and `createdAt`. Correct answers must not be exposed before permitted submission.

Attempts contain `attemptId`, `examId`, `userId`, `answers`, `totalQuestions`, `answeredQuestions`, `correctAnswers`, `incorrectAnswers`, `unansweredQuestions`, `score`, `percentage`, `durationSeconds`, `status`, `startedAt`, `submittedAt`, and `createdAt`. Final score fields are backend-controlled; the free client-only deployment must not claim server-validated scoring.

Notifications contain `notificationId`, `userId`, `title`, `message`, `type`, `isRead`, and `createdAt`. Support messages contain `messageId`, `userId`, `subject`, `message`, `status`, `adminReply`, `createdAt`, and `updatedAt`.

`ai_models` contains `modelId`, `provider`, `displayName`, `description`, `enabled`, `isDefault`, `isFree`, `availabilityStatus`, `supportedFileTypes`, `supportedLanguages`, `createdAt`, and `updatedAt`. `ai_api_keys` must contain metadata and a secret reference only; raw keys are forbidden. Usage logs must never contain keys, passwords, full documents, or sensitive prompts.

## Free-plan security boundary

The rules and schema are prepared now. Server-controlled writes, AI generation, OCR, and final scoring remain unavailable until a trusted backend is connected. Do not weaken rules to make these operations appear to work from the browser.
