# Security architecture

## Active application path

The application uses Firebase Authentication and Cloud Firestore for verified user identity and private user data. Vercel Functions provide authenticated API routes for Google Drive upload sessions, server-side AI question generation, and answer submission/scoring. The browser extracts text locally from PDF, DOCX, and PPTX documents and sends only the bounded text to the authenticated generation endpoint. Google Drive stores the uploaded source file; Firebase Storage rules deny all access because Storage is not used by this flow.

## Security guarantees

- Gemini, OpenRouter, Google Drive service-account credentials, and Firebase Admin credentials are server-only Vercel environment variables. None may use a `VITE_` prefix or be included in the browser bundle.
- Firebase browser configuration is public client configuration; authorization is enforced by Firebase Authentication, Firestore rules, and API token verification.
- API routes require a Firebase ID token and `email_verified: true`, use origin checks and per-user rate limits, and avoid logging source text or provider responses.
- User-owned exams and attempts are isolated by Firebase UID. The browser can read public question content but never receives answer indexes before submitting.
- Answer keys, upload sessions, and API rate-limit records are stored in Firestore collections denied to client SDK access. Trusted writes and grading use Firebase Admin.
- Drive uploads are bound to an authenticated user, a short-lived upload session, a private Drive folder, expected MIME/size metadata, and server-side content-signature checks. DOCX/PPTX require Office package entries, not only a ZIP prefix.
- Office extraction enforces per-entry and aggregate uncompressed-size limits in the browser, and extracted text is capped before it reaches an AI provider.

## Deployment boundary

A local build and unit tests do not prove that Firebase email delivery, Firebase Admin credentials, Vercel secrets, Google Drive permissions, AI provider availability, or production CORS are configured. Configure and test those integrations in their actual consoles before relying on them. Email verification requests accepted by Firebase are not proof of mailbox delivery.

Never move secrets into React, Vite variables, browser storage, Firestore, or source control. See `docs/VERCEL_DRIVE_SETUP.md` for the deployment checklist and live-test requirements.
