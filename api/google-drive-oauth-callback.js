import { getAdminApp, getFirestore } from './_security.js';
import { saveGoogleDriveToken, verifyOAuthState } from './_googleDrive.js';

export default async function handler(req, res) {
  const query = req.query || {};
  const state = verifyOAuthState(query.state);
  const fallback = '/?drive=error';
  if (!state?.uid || !state?.nonce) return res.redirect(303, fallback);
  const stateRef = getFirestore(getAdminApp()).doc(`google_drive_oauth_states/${state.nonce}`);
  try {
    const stateSnapshot = await stateRef.get();
    if (!stateSnapshot.exists || stateSnapshot.get('uid') !== state.uid || stateSnapshot.get('expiresAt')?.toMillis?.() < Date.now()) return res.redirect(303, fallback);
    await stateRef.delete();
    if (query.error || typeof query.code !== 'string' || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return res.redirect(303, '/?drive=cancelled');
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code: query.code, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: stateSnapshot.get('redirectUri'), grant_type: 'authorization_code' }), signal: AbortSignal.timeout(12_000) });
    if (!tokenResponse.ok) return res.redirect(303, fallback);
    await saveGoogleDriveToken(state.uid, await tokenResponse.json());
    return res.redirect(303, '/?drive=connected');
  } catch { return res.redirect(303, fallback); }
}
