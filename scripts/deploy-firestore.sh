#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="${FIREBASE_PROJECT_ID:-tester-ai-4518b}"

command -v firebase >/dev/null 2>&1 || {
  echo "Firebase CLI is required. Install it with: npm install -g firebase-tools" >&2
  exit 1
}

echo "Deploying Firestore rules, indexes, and Storage rules to ${PROJECT_ID}"
firebase use "${PROJECT_ID}"
firebase deploy --only firestore:rules,firestore:indexes,storage
