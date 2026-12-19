# Tester AI — Mandatory Technology Stack

## Frontend

The frontend uses React with Vite, modern CSS, React Hooks, React Router, and a lightweight shared state approach. The interface is mobile-first, responsive, and supports Arabic RTL and English LTR.

## Firebase platform

Firebase is the primary platform for application data and identity:

- Firestore stores user profiles, exam history, generated questions, results, settings, provider configuration, usage statistics, and monitoring data.
- Firebase Authentication handles email/password registration, login, logout, password recovery, persistence, protected routes, and role-based authorization.
- Firebase Cloud Functions or another secure server-side runtime handles sensitive operations.

Firestore security rules must ensure that users can only access their own private data. Administrative access must be role-based and server-validated.

## Backend and AI security

Gemini and OpenRouter requests must run server-side. API keys must never be included in React code, browser storage, or public client requests. AI provider integrations should remain modular so approved models can be added or removed without restructuring the frontend.

## Supported documents

Only PDF, Word (`.doc`, `.docx`), and PowerPoint (`.ppt`, `.pptx`) files are supported. Document extraction and OCR for scanned PDFs belong in the secure backend processing layer.

## Deployment

The target deployment is Vercel for the frontend, Firebase for Firestore and Authentication, and Firebase Cloud Functions or an equivalent secure backend. Production environment variables must be configured through the hosting provider's secret management and must not be committed.

## Engineering standards

Prefer TypeScript for new code, reusable React components, clear folder boundaries, explicit error handling, automated tests, performance-aware implementations, and backward-compatible data changes. Avoid unnecessary dependencies and never hardcode secrets.
