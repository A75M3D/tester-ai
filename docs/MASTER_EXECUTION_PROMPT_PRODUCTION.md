# MASTER EXECUTION PROMPT — TESTER AI PRODUCTION RELEASE

## Role and mission

Act as the senior full-stack engineering team responsible for taking the existing Tester AI repository to a secure, tested, production-ready release. Work directly in the repository, inspect the current implementation before changing it, preserve working behavior, and implement the missing infrastructure instead of producing a plan only.

The product is a free, Arabic-first and English-supported AI exam-generation platform. Users authenticate, upload supported educational documents, configure an exam, generate questions through a secure backend, take the exam, receive server-validated results, and review or export their results. The original `A75M3D/knoz-tipp` project is reference-only and must never be modified or copied over.

## Non-negotiable rules

1. Never expose Gemini, OpenRouter, Firebase Admin, service-account, or other server-side secrets in the frontend, browser storage, Firestore, GitHub, logs, screenshots, or API responses.
2. Never use open production rules such as `allow read, write: if true`.
3. Never trust a client-supplied role, score, ownership field, statistics counter, answer key, provider, model, or account status.
4. Never create public admin registration. Administrator access must be assigned only by a trusted server-side process using Firebase Authentication custom claims.
5. Support only PDF, DOC, DOCX, PPT, and PPTX uploads. Reject all other extensions and MIME types.
6. Do not claim that a feature, test, index, Firebase resource, or deployment succeeded unless it was actually verified and the evidence is recorded.
7. Do not delete or overwrite unrelated Firebase resources. Use migrations and additive changes where possible.
8. Do not add subscriptions, payment gateways, premium tiers, or hidden charges.
9. Keep the UI fully usable in Arabic RTL and English LTR, including mobile layouts and accessibility states.
10. If credentials or permissions are unavailable, implement and test locally, report the exact limitation, and provide exact commands. Do not fabricate production access.

## Existing repository and target stack

Inspect the current repository before implementation. Preserve the current React/Vite web app and evolve it rather than creating a duplicate application.

Required target stack:

- React with Vite and TypeScript for new application code.
- Modern CSS using variables, grid/flex layouts, responsive breakpoints, and reusable components.
- React Router for protected and public routes.
- Firebase modular Web SDK for client authentication and safe Firestore reads.
- Firebase Authentication for email/password, password recovery, persistence, logout, and auth state.
- Cloud Firestore as the primary database.
- Firebase Cloud Functions or an equivalent authenticated server runtime for all sensitive operations.
- Firebase Storage for private source documents when required.
- Firebase App Check where supported and practical.
- Firebase Emulator Suite for local rules and function tests.
- Vercel or the approved hosting target for the frontend; GitHub Actions for repeatable checks and deployment.

The Firebase project must be supplied through environment configuration or the existing authorized project connection. Use project ID `tester-ai-4518b` only after verifying that the authenticated deployment target is correct. Firebase browser configuration values may be public client configuration, but must never be confused with server secrets. Do not place live credentials in this prompt or in committed source files.

## Repository inspection and implementation order

Before coding:

1. Inspect the current routes, components, package manager, build scripts, Firebase configuration, rules, functions, and environment templates.
2. Identify duplicate modules, stale prototypes, unimplemented buttons, and any secrets accidentally committed in history or files.
3. Produce a short architecture note describing what will be retained, migrated, or removed.
4. Implement in small verifiable stages: Firebase client setup, auth, data model, rules, functions, uploads, AI orchestration, exam flow, admin controls, tests, and deployment.
5. Run formatting, type checking, unit tests, rules tests, production build, and security checks after each relevant stage.

## Canonical data model

Use consistent timestamps, enums, ownership fields, and server-controlled fields. Prefer user-owned subcollections for private user data and top-level operational collections only where cross-user administrative queries are required. Document the final choice and keep client paths consistent.

### `users/{uid}`

Fields: `uid`, `fullName`, `email`, `photoURL`, `phoneNumber`, `accountStatus`, `preferredLanguage`, `createdAt`, `updatedAt`, `lastLoginAt`, `emailVerified`, `totalExamsCreated`, `totalExamsCompleted`, and `totalQuestionsAnswered`.

Users may read their own profile and update only explicitly allowed profile fields. `role`, `accountStatus`, verification state, timestamps, and counters are server-controlled. Admin authorization must use a verified custom claim, not the writable document role.

### `users/{uid}/exams/{examId}`

Fields: `examId`, `userId`, `title`, `description`, source file metadata, `aiProvider`, approved `modelId`, `language`, `difficulty`, `totalQuestions`, `questionTypes`, timer and shuffle settings, `status`, `createdAt`, `updatedAt`, and `completedAt`.

Keep trusted answer keys and protected scoring metadata out of client-readable documents. Store large question sets in `users/{uid}/exams/{examId}/questions/{questionId}` or another documented structure that respects Firestore document limits.

### Questions

Each question includes `questionId`, `examId`, `userId`, `questionNumber`, `questionText`, `questionType`, safe answer options, difficulty, explanation, source reference, and `createdAt`. Correct answers must be stored separately or returned only through trusted submission/result functions. Clients must not write or alter answer keys.

### `users/{uid}/attempts/{attemptId}`

Fields: `attemptId`, `examId`, `userId`, submitted answers, question counts, server-calculated score fields, duration, status, and lifecycle timestamps. Clients may save permitted in-progress answers only after ownership and schema validation. Final scoring and submission are server-side and idempotent.

### Operational collections

Create and secure the following as top-level collections where needed: `ai_models`, `ai_api_keys`, `ai_usage_logs`, `system_settings`, `notifications`, `support_messages`, and `security_audit_logs`.

- `ai_models` contains only administrator-managed, approved model metadata. The frontend loads enabled models dynamically and never hardcodes the model list.
- `ai_api_keys` contains labels, provider, priority, health metadata, and a secret reference only. Raw keys live in Secret Manager or the hosting secret store.
- `ai_usage_logs` contains non-sensitive provider, model, operation, status, timing, and error metadata. Never log keys, passwords, complete documents, prompts containing private data, or full personal information.
- `system_settings` is admin-only and contains limits, defaults, supported languages, supported file types, and maintenance state.
- `notifications` and `support_messages` enforce strict user ownership; creation and administrator changes are server-validated.
- `security_audit_logs` is append-only from trusted backend code and records actor, action, target type/id, result, timestamp, and sanitized metadata.

## Firestore and Storage security

Implement production-grade rules with reusable functions such as `isAuthenticated()`, `isOwner(uid)`, `isAdmin()`, field allowlists, required-field checks, immutable ownership checks, and type validation. Explicitly deny all unmatched paths.

Rules must verify that:

- unauthenticated users cannot read or write private data;
- users cannot access another user's documents;
- users cannot promote themselves, change status, alter trusted counters, or change ownership;
- non-admins cannot manage models, settings, keys, audit logs, or other users;
- answer keys and trusted result fields are never exposed before permitted submission;
- support and notification ownership is enforced;
- server-controlled writes are performed through Cloud Functions or Admin SDK.

If Storage is used, add `storage.rules` with authenticated ownership checks, private paths, content-type and size constraints, and no public read access. Store file metadata in Firestore and delete temporary files after processing or retention expiry.

## File processing

Accept only `.pdf`, `.doc`, `.docx`, `.ppt`, and `.pptx`. Validate extension, MIME type, size, empty files, corruption, ownership, and upload status on the server. Extract text and structure in a trusted worker. Use OCR only for scanned PDFs when necessary. Never send unsupported files to an AI provider. Provide clear processing states: uploaded, extracting, ready, failed, and expired.

## AI provider layer

Gemini is the default engine. OpenRouter may expose up to five administrator-approved models. All provider calls run server-side through a modular adapter interface.

Implement provider selection, approved-model validation, request timeouts, bounded retries, rate limiting, concurrency control, health checks, usage logging, circuit breaking, controlled failover, and idempotency keys. Load balance across available secret references based on health, recent errors, configured priority, and current load. Do not claim that multiple keys increase a provider's quota; respect provider terms and limits.

Prompts must require questions to be grounded in extracted source content, include a structured schema, reject unsupported claims, and preserve the requested language and question types. Validate AI output against a server-side schema before saving it.

## Authentication and roles

Implement email/password registration, login, logout, password reset, persistence, verified-email handling, suspended-account blocking, protected routes, and clear loading/error states. Use a centralized auth context or equivalent hook.

Initialize admins only through a documented, authenticated server-side command that sets Firebase custom claims and creates an audit record. Refresh ID tokens after claim changes. Test that a user cannot become an admin by editing Firestore or sending a forged request.

## Frontend requirements

Organize the frontend into reusable routes, components, hooks, services, types, and contexts. Required user routes include landing/splash, authentication, dashboard, document upload, AI model selection, exam configuration, generation progress, interactive exam, results, answer review, history, profile, language settings, notifications, help, and admin routes where authorized.

Every visible control must either work, navigate to an implemented state, or be clearly disabled with an explanation. Implement loading, empty, error, offline, upload-progress, and permission-denied states. Use accessible labels, keyboard navigation, sufficient color contrast, responsive mobile layouts, and correct Arabic/English text direction.

## Indexes and configuration

Inspect actual Firestore queries and create only verified required composite indexes, including user exam history by date, attempts by user and date, exams by status and date, notifications by user/read state, usage logs by provider/date, user administration queries, and support messages by status/date. Deploy and verify index status rather than assuming it exists.

Keep `.env.example` updated with names only. Use separate development, staging, and production values. Do not commit `.env`, service-account JSON, Firebase Admin credentials, provider keys, or generated private artifacts.

## Testing and release gates

Use the Firebase Emulator Suite and automated tests. Cover:

- authentication, persistence, password reset, verified and suspended accounts;
- ownership isolation across two users;
- privilege-escalation and custom-claim behavior;
- field-level Firestore rule restrictions;
- protected answer keys and forged-score rejection;
- idempotent exam submission and server scoring;
- upload extension/MIME/size/corruption checks;
- private Storage access;
- dynamic model authorization and API-key non-disclosure;
- provider timeout, retry, failover, and rate-limit behavior;
- Arabic RTL, English LTR, mobile responsiveness, and accessible states.

Release gates are: formatting passes, typecheck passes, unit tests pass, rules tests pass, production build passes, dependency audit is reviewed, no secrets are detected, and the deployed smoke test loads the correct application shell and core navigation.

## Deployment and evidence

Deploy only the verified Firebase resources for `tester-ai-4518`, without overwriting unrelated resources. Deploy rules, indexes, Storage rules, Functions, and frontend through the approved authenticated channels. Verify Authentication, Firestore, Storage, Functions, and the production frontend with smoke tests.

If a deployment cannot be performed because permissions or credentials are missing, stop short of claiming success. Provide the exact command, required permission, affected resource, and local verification result.

## Definition of done

The release is complete only when:

1. The repository builds from a clean checkout.
2. The frontend is available in Arabic and English with automatic and manual language selection.
3. Protected authentication and ownership flows work in emulator/integration tests.
4. Firestore and Storage rules deny unauthorized access.
5. Admin capabilities use custom claims and audit logs.
6. Documents are privately uploaded, validated, extracted, and cleaned up.
7. Gemini/OpenRouter calls are server-side, validated, rate-limited, and secret-safe.
8. Exam generation, taking, submission, scoring, review, history, and export are functionally verified.
9. Production configuration is secret-free and deployment status is evidenced.
10. The final report lists implemented resources, test results, deployment URLs, known limitations, and the exact remaining manual steps.

Do not stop at configuration files or a visual prototype. Implement, integrate, test, debug, and verify the release. Report facts, not assumptions.
