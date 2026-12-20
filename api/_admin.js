import { isAdminEmail } from './_security.js';

export function assertAdminIdentity(identity, checkEmail = isAdminEmail) {
  if (!identity?.email || !checkEmail(identity.email)) {
    throw Object.assign(new Error('Administrator access required.'), { statusCode: 403, code: 'ADMIN_UNAUTHORIZED' });
  }
  return identity;
}
