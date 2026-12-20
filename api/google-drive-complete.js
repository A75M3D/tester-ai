import { deleteDriveFile, getDriveFile, verifyDriveFileSignature } from './_googleDrive.js';
import { consumeRateLimit, getAdminApp, getFirestore, json, methodNotAllowed, requireVerifiedUser, FieldValue } from './_security.js';

export default async function handler(req, res) {
  if (methodNotAllowed(req, res)) return;
  let identity;
  try { identity = await requireVerifiedUser(req); }
  catch (error) { return json(res, error.statusCode || 401, { error: error.statusCode === 403 ? 'Email verification required.' : error.statusCode === 401 ? 'Authentication required.' : 'Request not allowed.' }); }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const uploadId = typeof body.uploadId === 'string' && /^[0-9a-f-]{36}$/i.test(body.uploadId) ? body.uploadId : '';
  const fileId = typeof body.fileId === 'string' && /^[A-Za-z0-9_-]{10,200}$/.test(body.fileId) ? body.fileId : '';
  if (!uploadId || !fileId) return json(res, 400, { error: 'Invalid upload confirmation.' });

  try {
    const quota = await consumeRateLimit(identity.uid, 'drive_complete', { limit: 20, windowMs: 60 * 60 * 1000 });
    if (!quota.allowed) return json(res, 429, { error: 'Hourly upload verification limit reached.' });
    const firestore = getFirestore(getAdminApp());
    const sessionRef = firestore.doc(`drive_upload_sessions/${uploadId}`);
    const snapshot = await sessionRef.get();
    if (!snapshot.exists || snapshot.get('userId') !== identity.uid || snapshot.get('expiresAt')?.toMillis?.() < Date.now()) {
      return json(res, 404, { error: 'Upload session not found or expired.' });
    }
    const session = snapshot.data();
    const driveFile = await getDriveFile(identity.uid, fileId);
    const belongsToSession = driveFile.appProperties?.ownerUid === identity.uid
      && driveFile.appProperties?.uploadId === uploadId
      // Drive returns the actual root-folder ID, not the literal "root" alias.
      && Array.isArray(driveFile.parents)
      && (session.folderId === 'root' ? driveFile.parents.length > 0 : driveFile.parents.includes(session.folderId));
    if (driveFile.id !== fileId || driveFile.name !== session.fileName || driveFile.mimeType !== session.mimeType
      || Number(driveFile.size) !== Number(session.size) || !belongsToSession) {
      if (belongsToSession) await deleteDriveFile(identity.uid, fileId).catch(() => false);
      return json(res, 400, { error: 'Uploaded file does not match the authorized session.' });
    }
    if (!(await verifyDriveFileSignature(identity.uid, fileId, session.mimeType, Number(session.size)))) {
      await deleteDriveFile(identity.uid, fileId).catch(() => false);
      return json(res, 400, { error: 'The uploaded file content does not match its declared type.' });
    }

    const fileRef = firestore.doc(`users/${identity.uid}/files/${fileId}`);
    await firestore.runTransaction(async (transaction) => {
      const current = await transaction.get(sessionRef);
      if (!current.exists || current.get('userId') !== identity.uid || current.get('expiresAt')?.toMillis?.() < Date.now()) {
        const error = new Error('Upload session expired.');
        error.statusCode = 404;
        throw error;
      }
      transaction.delete(sessionRef);
      transaction.set(fileRef, {
        fileId,
        userId: identity.uid,
        fileName: session.fileName,
        mimeType: session.mimeType,
        size: session.size,
        createdAt: FieldValue.serverTimestamp(),
      });
    });
    return json(res, 201, { fileId, fileName: session.fileName, mimeType: session.mimeType, size: session.size });
  } catch (error) {
    return json(res, error.statusCode || 503, { error: error.statusCode === 404 ? 'Upload session expired.' : 'Could not verify the uploaded file.' });
  }
}
