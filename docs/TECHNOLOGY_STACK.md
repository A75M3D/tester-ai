# Tester AI — Technology Stack

The free deployment uses React + Vite, modern responsive CSS, React Router, Firebase Authentication, Cloud Firestore, and private Firebase Storage. The interface supports Arabic RTL and English LTR with automatic or manual language selection.

Cloud Functions are intentionally not enabled in this free deployment. Gemini/OpenRouter calls, OCR, server-side scoring, provider key management, rate limiting, and administrator custom-claim assignment must not be moved into the React client because that would expose secrets and allow tampering. These operations remain disabled until a trusted backend with secret management is available.

Firebase browser configuration values are public client configuration only. No provider keys, Firebase Admin credentials, service-account JSON, or other server-side secrets may be stored in the repository, Vite environment variables, browser storage, Firestore, or Storage.

See `docs/FREE_SECURITY_ARCHITECTURE.md` for the security boundary and intentional free-plan limitations.
