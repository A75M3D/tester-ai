# Firestore setup and deployment

The repository contains the complete schema contract, rules, Storage rules, and indexes. It does not create fake user documents because user documents must use real Firebase Authentication UIDs.

## Deploy rules and indexes

Install the Firebase CLI, authenticate with an account that has access to `tester-ai-4518`, then run:

```bash
npm install -g firebase-tools
firebase login
firebase use tester-ai-4518
bash scripts/deploy-firestore.sh
```

The current execution environment does not have the Firebase CLI or a Firebase deployment credential, so no remote deployment is claimed from this session.

## First real user document

The app creates `users/{uid}` after successful registration using the authenticated UID. Do not manually create a user profile with a guessed UID and do not grant `role: admin` from the client.

## Security decision

Do not replace the rules with open read/write access. Open rules allow anyone who discovers the project ID to read, overwrite, or delete user profiles, exams, notifications, files, and settings.
