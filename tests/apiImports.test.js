import test from 'node:test';
import assert from 'node:assert/strict';

const endpoints = [
  '../api/google-drive-upload.js',
  '../api/google-drive-complete.js',
  '../api/google-drive-connect.js',
  '../api/google-drive-oauth-callback.js',
  '../api/app-version.js',
  '../api/generate-exam.js',
  '../api/submit-exam.js',
];

test('all Vercel API endpoints import successfully with their shared server helpers', async () => {
  for (const path of endpoints) {
    const module = await import(path);
    assert.equal(typeof module.default, 'function', `${path} should export a handler`);
  }
});
