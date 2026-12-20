import { assertAdminIdentity } from './_admin.js';
import { isAdminEmail, json, methodNotAllowed, requireVerifiedUser } from './_security.js';
import { getOpenRouterStatus } from './_openrouter.js';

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
  return json(res, 200, getOpenRouterStatus());
}
