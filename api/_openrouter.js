const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_MODEL = 'openrouter/free';
const SUPPORTED_OPENROUTER_MODELS = new Set([
  OPENROUTER_MODEL,
  'prime-intellect/intellect-4:free',
  'z-ai/glm-5.3:free',
  'google/gemma-4-31b-it:free',
]);
const NUMBERED_KEY_NAMES = Array.from({ length: 5 }, (_, index) => `OPENROUTER_API_KEY_${index + 1}`);
const RETRYABLE_STATUS = new Set([500, 502, 503, 504]);
const DEFAULT_MAX_ATTEMPTS = 3;
const MIN_KEY_LENGTH = 8;
const MAX_KEY_LENGTH = 512;
const RUNTIME_STATE_KEY = '__testerAiOpenRouterRuntime';

function runtimeState() {
  if (!globalThis[RUNTIME_STATE_KEY]) {
    globalThis[RUNTIME_STATE_KEY] = { successfulRequests: 0, failedRequests: 0, lastError: null, lastModel: OPENROUTER_MODEL, keys: Object.create(null) };
  }
  return globalThis[RUNTIME_STATE_KEY];
}

function validateKey(value) {
  return typeof value === 'string' && value.length >= MIN_KEY_LENGTH && value.length <= MAX_KEY_LENGTH && !/\s/.test(value);
}

export function getOpenRouterKeys(env = process.env) {
  const keys = [];
  const seen = new Set();
  const legacy = typeof env.OPENROUTER_API_KEY === 'string' ? env.OPENROUTER_API_KEY.trim() : '';
  if (legacy) {
    seen.add(legacy);
    keys.push({ slot: 'OPENROUTER_API_KEY', value: legacy, valid: validateKey(legacy) });
  }
  for (const name of NUMBERED_KEY_NAMES) {
    const raw = typeof env[name] === 'string' ? env[name].trim() : '';
    if (!raw || seen.has(raw)) continue;
    seen.add(raw);
    keys.push({ slot: name, value: raw, valid: validateKey(raw) });
  }
  return keys;
}

function recordOutcome(slot, error = null) {
  const state = runtimeState();
  const keyStatus = state.keys[slot] || { successCount: 0, failedCount: 0, lastResult: null, lastError: null };
  if (error) {
    state.failedRequests += 1;
    keyStatus.failedCount += 1;
    keyStatus.lastResult = 'failed';
    keyStatus.lastError = { code: error.code || 'OPENROUTER_REQUEST_FAILED', providerStatus: error.providerStatus || null, at: new Date().toISOString() };
    state.lastError = { ...keyStatus.lastError, keySlot: slot };
  } else {
    state.successfulRequests += 1;
    keyStatus.successCount += 1;
    keyStatus.lastResult = 'success';
    keyStatus.lastError = null;
  }
  state.keys[slot] = keyStatus;
}

function providerError(code, statusCode, providerStatus = null) {
  return Object.assign(new Error(code), { code, statusCode, providerStatus });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getOpenRouterStatus(env = process.env) {
  const state = runtimeState();
  const keys = getOpenRouterKeys(env);
  return {
    provider: 'OpenRouter',
    currentModel: state.lastModel || OPENROUTER_MODEL,
    configuredKeyCount: keys.filter((key) => key.valid).length,
    keys: keys.map(({ slot, valid }) => ({
      slot,
      status: !valid ? 'invalid' : state.keys[slot]?.lastResult || 'configured_untested',
      successfulRequests: state.keys[slot]?.successCount || 0,
      failedRequests: state.keys[slot]?.failedCount || 0,
      lastError: state.keys[slot]?.lastError || null,
    })),
    successfulRequests: state.successfulRequests,
    failedRequests: state.failedRequests,
    lastError: state.lastError,
    metricsScope: 'This warm serverless function instance only; counters are volatile and are not account-wide totals.',
  };
}

/**
 * Server-only OpenRouter client. Exam requests use the first configured valid key.
 * Keys are never rotated in response to provider errors: in particular, 402/429 stop
 * immediately and can never be retried through another key to evade account limits.
 */
export async function requestOpenRouter({
  model,
  messages,
  env = process.env,
  fetchImpl = fetch,
  sleepImpl = wait,
  timeoutMs = 15_000,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  keySlot,
  allowKeyFallback = true,
} = {}) {
  const keys = getOpenRouterKeys(env).filter((key) => key.valid);
  const selectedIndex = keySlot ? keys.findIndex((key) => key.slot === keySlot) : 0;
  const selected = selectedIndex >= 0 ? keys[selectedIndex] : null;
  if (!selected) {
    const configured = getOpenRouterKeys(env).length > 0;
    throw providerError(configured ? 'OPENROUTER_KEYS_INVALID' : 'OPENROUTER_KEY_MISSING', 503);
  }
  if (typeof model !== 'string' || !SUPPORTED_OPENROUTER_MODELS.has(model) || !Array.isArray(messages)) throw providerError('OPENROUTER_INVALID_REQUEST', 400);

  let lastError;
  runtimeState().lastModel = model;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetchImpl(OPENROUTER_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${selected.value}`,
          'Content-Type': 'application/json',
          'X-Title': 'Tester AI',
          ...(env.VERCEL_URL ? { 'HTTP-Referer': `https://${env.VERCEL_URL}` } : {}),
        },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify({ model, temperature: 0.25, messages }),
      });

      if (response.ok) {
        let data;
        try { data = await response.json(); }
        catch { throw providerError('OPENROUTER_INVALID_RESPONSE', 502, response.status); }
        const content = data?.choices?.[0]?.message?.content;
        if (typeof content !== 'string' || !content.trim()) throw providerError('OPENROUTER_INVALID_RESPONSE', 502, response.status);
        recordOutcome(selected.slot, null, model);
        return content;
      }

      const status = Number(response.status) || 502;
      const code = status === 401
        ? 'OPENROUTER_AUTH_FAILED'
        : status === 403
          ? 'OPENROUTER_FORBIDDEN'
          : status === 402
            ? 'OPENROUTER_BILLING_REQUIRED'
            : status === 429
              ? 'OPENROUTER_RATE_LIMITED'
              : RETRYABLE_STATUS.has(status)
                ? 'OPENROUTER_TEMPORARY_FAILURE'
                : 'OPENROUTER_REQUEST_FAILED';
      lastError = providerError(code, status === 402 || status === 429 ? status : status >= 500 ? 503 : 502, status);
      if (!RETRYABLE_STATUS.has(status) || attempt === maxAttempts) throw lastError;
    } catch (error) {
      if (error?.code?.startsWith('OPENROUTER_')) {
        lastError = error;
        if (error.code === 'OPENROUTER_AUTH_FAILED' && allowKeyFallback && selectedIndex < keys.length - 1) {
          recordOutcome(selected.slot, error);
          return requestOpenRouter({ model, messages, env, fetchImpl, sleepImpl, timeoutMs, maxAttempts, keySlot: keys[selectedIndex + 1].slot, allowKeyFallback });
        }
        if (error.code !== 'OPENROUTER_TEMPORARY_FAILURE' || attempt === maxAttempts) {
          recordOutcome(selected.slot, error, model);
          throw error;
        }
      } else {
        const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
        lastError = providerError(timedOut ? 'OPENROUTER_TIMEOUT' : 'OPENROUTER_NETWORK_ERROR', 503);
        if (attempt === maxAttempts) {
          recordOutcome(selected.slot, lastError, model);
          throw lastError;
        }
      }
    }

    const backoff = Math.min(500 * (2 ** (attempt - 1)), 2_000);
    await sleepImpl(backoff);
  }
  recordOutcome(selected.slot, lastError || providerError('OPENROUTER_REQUEST_FAILED', 503), model);
  throw lastError || providerError('OPENROUTER_REQUEST_FAILED', 503);
}

export { OPENROUTER_ENDPOINT, OPENROUTER_MODEL, SUPPORTED_OPENROUTER_MODELS };
