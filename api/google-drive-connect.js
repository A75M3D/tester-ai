import { randomUUID } from 'node:crypto';
import { getAdminApp, getFirestore, json, methodNotAllowed, requireVerifiedUser } from './_security.js';
import { DRIVE_SCOPE, hasDriveConnection, signOAuthState } from './_googleDrive.js';

function appOrigin(req) {
  const forwarded = req.headers?.['x-forwarded-proto'] || 'https';
  const host = req.headers?.host;
  if (!host) throw new Error('Missing host.');
  return `${forwarded}://${host}`;
}
export default async function handler(req, res) {
  try {
    if (methodNotAllowed(req, res, req.method === 'GET' ? 'GET' : 'POST')) return;
    let identity;
    try { identity = await requireVerifiedUser(req); } catch (error) { return json(res, error.statusCode || 401, { error: 'Authentication required.' }); }
    const connected = await hasDriveConnection(identity.uid);
    if (req.method === 'GET') return json(res, 200, { connected });
    if (connected && req.body?.force !== true) return json(res, 200, { connected: true });
    const origin = appOrigin(req);
    const redirectUri = `${origin}/api/google-drive-oauth-callback`;
    const nonce = randomUUID();
    const state = signOAuthState({ uid: identity.uid, nonce, exp: Math.floor(Date.now() / 1000) + 600 });
    await getFirestore(getAdminApp()).doc(`google_drive_oauth_states/${nonce}`).set({ uid: identity.uid, redirectUri, expiresAt: new Date(Date.now() + 600_000) });
    const params = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID || '', redirect_uri: redirectUri, response_type: 'code', access_type: 'offline', prompt: 'consent', scope: DRIVE_SCOPE, state });
    return json(res, 200, { connected: false, authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params}` });
  } catch (error) {
    console.error('google-drive-connect failed', error instanceof Error ? error.message : 'unknown error');
    return json(res, 503, { error: 'Google Drive connection is unavailable.' });
  }
}
