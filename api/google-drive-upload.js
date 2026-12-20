import { randomUUID } from 'node:crypto';
import { createDriveUploadSession, saveUploadSession, validateUploadMetadata } from './_googleDrive.js';
import { consumeRateLimit, FieldValue, json, methodNotAllowed, requireVerifiedUser, Timestamp } from './_security.js';

export default async function handler(req, res) {
  if (methodNotAllowed(req, res)) return;
  let identity;
  try { identity = await requireVerifiedUser(req); }
  catch (error) { return json(res, error.statusCode || 401, { error: error.statusCode === 403 ? 'Email verification required.' : error.statusCode === 401 ? 'Authentication required.' : 'Request not allowed.' }); }

  const rawOrigin = Array.isArray(req.headers?.origin) ? req.headers.origin[0] : req.headers?.origin;
  let origin = '';
  try { if (rawOrigin) origin = new URL(rawOrigin).origin; } catch { return json(res, 403, { error: 'Request not allowed.' }); }
  const metadata = validateUploadMetadata(req.body);
  if (!metadata) return json(res, 400, { error: 'Unsupported file or invalid file size.' });
  try {
    const quota = await consumeRateLimit(identity.uid, 'drive_upload', { limit: 10, windowMs: 60 * 60 * 1000 });
    if (!quota.allowed) return json(res, 429, { error: 'Hourly upload limit reached.' });
    const uploadId = randomUUID();
    const { sessionUrl, folderId } = await createDriveUploadSession({ identity, uploadId, metadata, origin });
    await saveUploadSession({ uploadId, identity, metadata, sessionUrl, folderId, Timestamp, FieldValue });
    return json(res, 201, { uploadId, sessionUrl, expiresInSeconds: 1800 });
  } catch (error) {
    // Never return Google OAuth errors, private keys, or session URLs in error responses.
    if (error?.code === 'DRIVE_NOT_CONNECTED') return json(res, 412, { code: 'DRIVE_NOT_CONNECTED', error: 'Google Drive account connection required.' });
    return json(res, 503, { error: 'Secure Google Drive upload is temporarily unavailable.' });
  }
}
