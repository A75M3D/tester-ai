import test from 'node:test';
import assert from 'node:assert/strict';
import { OPENROUTER_ENDPOINT, getOpenRouterKeys, getOpenRouterStatus, requestOpenRouter } from '../api/_openrouter.js';

function response(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}
const success = response(200, { choices: [{ message: { content: 'OK' } }] });
const messages = [{ role: 'user', content: 'Reply OK' }];

test('loads the legacy key first followed by five numbered server-only keys', () => {
  const keys = getOpenRouterKeys({
    OPENROUTER_API_KEY_1: 'first-secret', OPENROUTER_API_KEY_2: 'second-secret', OPENROUTER_API_KEY_3: 'short',
    OPENROUTER_API_KEY_4: 'fourth-secret', OPENROUTER_API_KEY_5: 'fifth-secret', OPENROUTER_API_KEY: 'legacy-secret',
  });
  assert.deepEqual(keys.map(({ slot, valid }) => [slot, valid]), [
    ['OPENROUTER_API_KEY', true],
    ['OPENROUTER_API_KEY_1', true], ['OPENROUTER_API_KEY_2', true], ['OPENROUTER_API_KEY_3', false],
    ['OPENROUTER_API_KEY_4', true], ['OPENROUTER_API_KEY_5', true],
  ]);
  assert.equal(getOpenRouterKeys({ OPENROUTER_API_KEY_1: 'same-secret', OPENROUTER_API_KEY_2: 'same-secret' }).length, 1);
  assert.deepEqual(getOpenRouterKeys({ OPENROUTER_API_KEY: 'legacy-secret' }).map(({ slot }) => slot), ['OPENROUTER_API_KEY']);
});

test('uses the first configured key and keeps all secret values out of request bodies and status responses', async () => {
  let request;
  const result = await requestOpenRouter({
    model: 'openrouter/free', messages,
    env: { OPENROUTER_API_KEY: 'server-secret-0', OPENROUTER_API_KEY_1: 'server-secret-1', OPENROUTER_API_KEY_2: 'server-secret-2', VERCEL_URL: 'tester.example' },
    fetchImpl: async (url, options) => { request = { url, ...options }; return success; },
  });
  assert.equal(result, 'OK');
  assert.equal(request.url, OPENROUTER_ENDPOINT);
  assert.equal(request.headers.Authorization, 'Bearer server-secret-0');
  assert.equal(request.headers['HTTP-Referer'], 'https://tester.example');
  assert.equal(JSON.parse(request.body).model, 'openrouter/free');
  assert.equal(request.body.includes('server-secret-0'), false);
  const status = getOpenRouterStatus({ OPENROUTER_API_KEY: 'server-secret-0', OPENROUTER_API_KEY_1: 'server-secret-1', OPENROUTER_API_KEY_2: 'server-secret-2' });
  assert.equal(status.provider, 'OpenRouter');
  assert.equal(status.currentModel, 'openrouter/free');
  assert.equal(status.configuredKeyCount, 3);
  assert.equal(JSON.stringify(status).includes('server-secret'), false);
  assert.equal(status.keys[0].status, 'success');
});

test('rejects models not present in the approved free-model list', async () => {
  await assert.rejects(requestOpenRouter({
    model: 'GPT-4.1', messages, env: { OPENROUTER_API_KEY: 'legacy-secret' },
    fetchImpl: async () => { throw new Error('Must reject before fetch'); },
  }), (error) => error.code === 'OPENROUTER_INVALID_REQUEST' && error.statusCode === 400);
});

test('retries 500/503 with exponential backoff on the same key only', async () => {
  let attempts = 0;
  const usedKeys = [];
  const waits = [];
  const result = await requestOpenRouter({
    model: 'openrouter/free', messages,
    env: { OPENROUTER_API_KEY_1: 'first-secret', OPENROUTER_API_KEY_2: 'second-secret' },
    fetchImpl: async (_url, options) => { usedKeys.push(options.headers.Authorization); return ++attempts === 1 ? response(503, {}) : success; },
    sleepImpl: async (ms) => waits.push(ms),
  });
  assert.equal(result, 'OK');
  assert.equal(attempts, 2);
  assert.deepEqual(usedKeys, ['Bearer first-secret', 'Bearer first-secret']);
  assert.deepEqual(waits, [500]);
});

test('allows fallback after invalid-key HTTP 401 only, then stops when a valid key works', async () => {
  const usedKeys = [];
  const result = await requestOpenRouter({
    model: 'openrouter/free', messages,
    env: { OPENROUTER_API_KEY_1: 'invalid-key-1', OPENROUTER_API_KEY_2: 'valid-key-2' },
    fetchImpl: async (_url, options) => {
      usedKeys.push(options.headers.Authorization);
      return usedKeys.length === 1 ? response(401, {}) : success;
    },
    sleepImpl: async () => {},
  });
  assert.equal(result, 'OK');
  assert.deepEqual(usedKeys, ['Bearer invalid-key-1', 'Bearer valid-key-2']);
});

test('never retries or switches keys for billing, forbidden, or account rate limits', async () => {
  for (const [status, expectedCode] of [[402, 'OPENROUTER_BILLING_REQUIRED'], [403, 'OPENROUTER_FORBIDDEN'], [429, 'OPENROUTER_RATE_LIMITED']]) {
    let attempts = 0;
    const usedKeys = [];
    await assert.rejects(requestOpenRouter({
      model: 'openrouter/free', messages,
      env: { OPENROUTER_API_KEY_1: 'first-secret', OPENROUTER_API_KEY_2: 'second-secret' },
      fetchImpl: async (_url, options) => { attempts += 1; usedKeys.push(options.headers.Authorization); return response(status, {}); },
      sleepImpl: async () => {},
    }), (error) => error.code === expectedCode);
    assert.equal(attempts, 1, `HTTP ${status} should not be retried`);
    assert.deepEqual(usedKeys, ['Bearer first-secret'], `HTTP ${status} must not switch keys`);
  }
});

test('manual per-key diagnostics do not fallback to another configured key', async () => {
  let attempts = 0;
  await assert.rejects(requestOpenRouter({
    keySlot: 'OPENROUTER_API_KEY_1', allowKeyFallback: false, model: 'openrouter/free', messages,
    env: { OPENROUTER_API_KEY_1: 'first-secret', OPENROUTER_API_KEY_2: 'second-secret' },
    fetchImpl: async () => { attempts += 1; return response(401, {}); },
  }), (error) => error.code === 'OPENROUTER_AUTH_FAILED');
  assert.equal(attempts, 1);
});

test('retries transient network failures only to the configured attempt bound', async () => {
  let attempts = 0;
  await assert.rejects(requestOpenRouter({
    model: 'openrouter/free', messages, env: { OPENROUTER_API_KEY_1: 'one-secret' },
    fetchImpl: async () => { attempts += 1; throw new Error('network down'); },
    sleepImpl: async () => {}, maxAttempts: 2,
  }), (error) => error.code === 'OPENROUTER_NETWORK_ERROR' && error.statusCode === 503);
  assert.equal(attempts, 2);
});

test('handles missing, invalid, timeout, and malformed responses without revealing secrets', async () => {
  await assert.rejects(requestOpenRouter({ model: 'openrouter/free', messages, env: {} }), (error) => error.code === 'OPENROUTER_KEY_MISSING');
  await assert.rejects(requestOpenRouter({ model: 'openrouter/free', messages, env: { OPENROUTER_API_KEY_1: 'tiny' } }), (error) => error.code === 'OPENROUTER_KEYS_INVALID');
  await assert.rejects(requestOpenRouter({
    model: 'openrouter/free', messages, env: { OPENROUTER_API_KEY_1: 'timeout-secret' },
    fetchImpl: async () => { const error = new Error('timeout'); error.name = 'TimeoutError'; throw error; },
    sleepImpl: async () => {}, maxAttempts: 1,
  }), (error) => error.code === 'OPENROUTER_TIMEOUT');
  await assert.rejects(requestOpenRouter({ model: 'openrouter/free', messages, env: { OPENROUTER_API_KEY_1: 'invalid-secret' }, fetchImpl: async () => response(200, {}) }), (error) => error.code === 'OPENROUTER_INVALID_RESPONSE');
  assert.equal(JSON.stringify(getOpenRouterStatus({ OPENROUTER_API_KEY_1: 'invalid-secret' })).includes('invalid-secret'), false);
});
