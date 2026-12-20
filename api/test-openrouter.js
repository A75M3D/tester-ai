import { randomUUID } from 'node:crypto';
import { assertAdminIdentity } from './_admin.js';
import { consumeRateLimit, isAdminEmail, json, methodNotAllowed, requireVerifiedUser } from './_security.js';
import { getOpenRouterKeys, requestOpenRouter } from './_openrouter.js';

const terminalAccountErrors = new Set(['OPENROUTER_BILLING_REQUIRED', 'OPENROUTER_RATE_LIMITED']);

export default async function handler(req, res) {
  if (methodNotAllowed(req, res)) return;
  let identity;
  try {
    identity = await requireVerifiedUser(req);
    assertAdminIdentity(identity, isAdminEmail);
  } catch (error) {
    const status = error.statusCode || 401;
    return json(res, status, { error: status === 403 ? 'Administrator access required.' : status === 401 ? 'Authentication required.' : 'Request not allowed.' });
  }

  const keys = getOpenRouterKeys().filter((key) => key.valid);
  if (!keys.length) {
    const configured = getOpenRouterKeys().length > 0;
    return json(res, 503, {
      ok: false,
      provider: 'OpenRouter',
      error: configured ? 'No valid OpenRouter keys are configured.' : 'No OpenRouter keys are configured. Add OPENROUTER_API_KEY_1 through OPENROUTER_API_KEY_5 in Vercel.',
      code: configured ? 'OPENROUTER_KEYS_INVALID' : 'OPENROUTER_KEY_MISSING',
      results: [],
    });
  }

  const quota = await consumeRateLimit(identity.uid, 'test_openrouter', { limit: 1, windowMs: 10 * 60_000 });
  if (!quota.allowed) return json(res, 429, { ok: false, error: 'Key diagnostics are limited to one run every 10 minutes to protect provider quota.', code: 'APP_RATE_LIMITED' });

  const requestId = randomUUID();
  const results = [];
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    try {
      await requestOpenRouter({
        keySlot: key.slot,
        model: 'openrouter/free',
        timeoutMs: 7_000,
        maxAttempts: 1,
        allowKeyFallback: false,
        messages: [
          { role: 'system', content: 'Respond with the single word OK.' },
          { role: 'user', content: 'Reply with OK.' },
        ],
      });
      results.push({ slot: key.slot, status: 'success' });
    } catch (error) {
      const code = error?.code || 'OPENROUTER_REQUEST_FAILED';
      results.push({ slot: key.slot, status: 'failed', code });
      console.warn('[test-openrouter]', { requestId, slot: key.slot, code, providerStatus: error?.providerStatus || null });
      if (terminalAccountErrors.has(code)) {
        for (const pending of keys.slice(index + 1)) results.push({ slot: pending.slot, status: 'not_tested', reason: 'account_limit' });
        break;
      }
    }
  }

  const failed = results.filter((result) => result.status === 'failed').length;
  const notTested = results.filter((result) => result.status === 'not_tested').length;
  const ok = failed === 0 && notTested === 0;
  return json(res, ok ? 200 : 502, {
    ok,
    provider: 'OpenRouter',
    model: 'openrouter/free',
    results,
    summary: notTested
      ? 'Remaining key tests stopped because the OpenRouter account reached a shared billing or rate limit.'
      : `Tested ${results.length} configured key(s); ${results.length - failed} succeeded and ${failed} failed.`,
    requestId,
  });
}

export const config = { maxDuration: 45 };
