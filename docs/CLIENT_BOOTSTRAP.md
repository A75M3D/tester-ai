# Client bootstrap

After Firebase Authentication emits a real signed-in user, `src/auth-bootstrap.js` calls `bootstrapUserData(user)` exactly once per page session. The service is idempotent and creates only:

- `users/{uid}` with the authenticated user's profile and safe zero counters;
- `user_statistics/{uid}` with zeroed counters.

Existing protected profile fields are never overwritten. Statistics cannot be updated by the client after creation.

The browser must not create admin models, API-key metadata, system settings, audit logs, answer keys, trusted scores, or other server-controlled documents. Vercel Functions create answer keys and trusted attempt scores; administrative configuration and audit events remain unavailable until a separately authorized admin service is implemented. This boundary prevents a signed-in user from manufacturing privileged data.
