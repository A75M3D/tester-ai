# Tester AI — Technology Stack

The application uses React + Vite, responsive CSS, Firebase Authentication, Cloud Firestore, Vercel Functions, and private Google Drive uploads. The interface supports Arabic RTL and English LTR with automatic or manual language selection. Firebase Storage is deny-all because it is not part of the active upload flow.

Gemini/OpenRouter calls, server-side exam scoring, provider key management, and rate limiting run only in Vercel Functions. Google Drive credentials, Firebase Admin credentials, and AI provider keys must remain in Vercel server environment variables; the React client never receives them. OCR/text extraction for supported documents runs locally in the browser, while the server owns answer keys and final scoring.

Firebase browser configuration values are public client configuration only. No provider keys, Firebase Admin credentials, service-account JSON, or other server-side secrets may be stored in the repository, Vite environment variables, browser storage, Firestore, or Storage. Live service behavior depends on deploying the Vercel Functions and configuring their secrets.

See `docs/VERCEL_DRIVE_SETUP.md` for deployment requirements and `docs/FREE_SECURITY_ARCHITECTURE.md` for the security boundary.
