import test from 'node:test';
import assert from 'node:assert/strict';
import { callGemini, getGeminiKeys } from '../api/_gemini.js';

function response(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

const successResponse = response(200, {
  candidates: [{ content: { parts: [{ text: '{"questions":[]}' }] } }],
});
const source = { sourceText: 'A short study source.', count: 2, difficulty: 'medium' };

test('reads and de-duplicates key lists while preserving configured order', () => {
  assert.deepEqual(
    getGeminiKeys({
      GEMINI_API_KEYS: 'first, second\nthird',
      GEMINI_API_KEY_1: 'second',
      GEMINI_API_KEY: 'legacy',
    }),
    ['first', 'second', 'third', 'legacy'],
  );
});

test('rotates to the next key after a quota response', async () => {
  const requestedKeys = [];
  const events = [];
  const result = await callGemini({
    ...source,
    env: { GEMINI_API_KEYS: 'key-one,key-two' },
    fetchImpl: async (url) => {
      const key = new URL(url).searchParams.get('key');
      requestedKeys.push(key);
      return key === 'key-one'
        ? response(429, { error: { status: 'RESOURCE_EXHAUSTED' } })
        : successResponse;
    },
    onAttempt: (event) => events.push(event),
    sleepImpl: async () => {},
  });
  assert.deepEqual(result, []);
  assert.deepEqual(requestedKeys, ['key-one', 'key-two']);
  assert.deepEqual(
    events.map((event) => event.outcome),
    ['quota', 'success'],
  );
  assert.equal(events[0].providerCode, 'RESOURCE_EXHAUSTED');
});

test('retries a transient server error before succeeding', async () => {
  let attempts = 0;
  const events = [];
  const result = await callGemini({
    ...source,
    env: { GEMINI_API_KEY: 'single-key' },
    fetchImpl: async () =>
      ++attempts === 1 ? response(503, { error: { status: 'UNAVAILABLE' } }) : successResponse,
    onAttempt: (event) => events.push(event),
    sleepImpl: async () => {},
  });
  assert.deepEqual(result, []);
  assert.equal(attempts, 2);
  assert.deepEqual(
    events.map((event) => event.outcome),
    ['transient_failure', 'success'],
  );
});

test('tries another key when a key is rejected', async () => {
  const requestedKeys = [];
  const result = await callGemini({
    ...source,
    env: { GEMINI_API_KEYS: 'bad-key,good-key' },
    fetchImpl: async (url) => {
      const key = new URL(url).searchParams.get('key');
      requestedKeys.push(key);
      return key === 'bad-key'
        ? response(403, { error: { status: 'PERMISSION_DENIED' } })
        : successResponse;
    },
    sleepImpl: async () => {},
  });
  assert.deepEqual(result, []);
  assert.deepEqual(requestedKeys, ['bad-key', 'good-key']);
});

test('returns a diagnostic quota error when every key is rate-limited', async () => {
  await assert.rejects(
    callGemini({
      ...source,
      env: { GEMINI_API_KEYS: 'key-one,key-two' },
      fetchImpl: async () => response(429, { error: { status: 'RESOURCE_EXHAUSTED' } }),
      sleepImpl: async () => {},
    }),
    (error) => error.code === 'AI_QUOTA_EXHAUSTED' && error.providerStatus === 429,
  );
});

test('returns a clear configuration error when no keys are set', async () => {
  await assert.rejects(
    callGemini({ ...source, env: {} }),
    (error) => error.code === 'AI_KEYS_MISSING',
  );
});

test('classifies repeated request timeouts separately from other provider failures', async () => {
  await assert.rejects(
    callGemini({
      ...source,
      env: { GEMINI_API_KEY: 'single-key' },
      fetchImpl: async () => {
        const error = new Error('timed out');
        error.name = 'TimeoutError';
        throw error;
      },
      sleepImpl: async () => {},
    }),
    (error) => error.code === 'AI_REQUEST_TIMEOUT',
  );
});

test('classifies repeated network errors separately from timeouts', async () => {
  await assert.rejects(
    callGemini({
      ...source,
      env: { GEMINI_API_KEY: 'single-key' },
      fetchImpl: async () => {
        throw new Error('network unavailable');
      },
      sleepImpl: async () => {},
    }),
    (error) => error.code === 'AI_NETWORK_ERROR',
  );
});
