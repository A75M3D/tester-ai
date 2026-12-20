import test from 'node:test';
import assert from 'node:assert/strict';
import { assertAdminIdentity } from '../api/_admin.js';

test('allows identities explicitly approved by the server-side admin policy', () => {
  const identity = { uid: 'admin-1', email: 'admin@example.test' };
  assert.equal(assertAdminIdentity(identity, (email) => email === 'admin@example.test'), identity);
});

test('rejects unapproved, missing, or empty administrator identities', () => {
  assert.throws(() => assertAdminIdentity({ uid: 'user-1', email: 'user@example.test' }, () => false), (error) => error.statusCode === 403 && error.code === 'ADMIN_UNAUTHORIZED');
  assert.throws(() => assertAdminIdentity({ uid: 'user-2' }, () => true), (error) => error.statusCode === 403);
  assert.throws(() => assertAdminIdentity(null, () => true), (error) => error.statusCode === 403);
});
