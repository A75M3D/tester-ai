# Free-plan security architecture

This deployment uses Firebase Authentication, Firestore, and private Storage only. Cloud Functions are intentionally not enabled.

## Security guarantees

- No Gemini, OpenRouter, Firebase Admin, service-account, or other server secret is included in React, Vite environment variables, Firestore, Storage, GitHub, or browser storage.
- Firebase browser configuration is treated as public client configuration; authorization is enforced by Authentication and Firestore/Storage rules.
- User profiles, exams, attempts, notifications, and support messages are isolated by Firebase UID.
- Answer keys, statistics, admin settings, API-key metadata, audit logs, and server-controlled collections cannot be written by regular clients.
- Uploaded documents are private and limited to PDF, DOC, DOCX, PPT, and PPTX with a 25 MB rule limit.

## Deliberate free-plan limitation

Secure Gemini/OpenRouter calls, OCR workers, server-side exam scoring, provider key rotation, rate limiting, and administrator custom-claim assignment require a trusted server environment. They are not implemented in the client-only free deployment because putting those operations in React would expose secrets and allow tampering.

Until a trusted backend is enabled, the application must present these capabilities as unavailable rather than pretending that client-side generation or scoring is secure. A later backend can be added without changing the protected data model.

## Safe next step

If AI generation is required, connect a separately secured backend or a managed serverless provider and store credentials in its secret manager. Do not solve this by adding `VITE_GEMINI_API_KEY`, `VITE_OPENROUTER_API_KEY`, or raw keys to Firestore.
