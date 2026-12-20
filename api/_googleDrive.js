import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';
import { getAdminApp, getFirestore } from './_security.js';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const DRIVE_API_URL = 'https://www.googleapis.com/drive/v3/files';
const MIME_BY_EXTENSION = Object.freeze({
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
});
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const TOKEN_CACHE = new Map();

function oauthSecret() {
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!secret) throw new Error('Google OAuth is not configured.');
  return secret;
}
function encryptionKey() { return createHash('sha256').update(oauthSecret()).digest(); }
function base64url(value) { return Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url'); }

export function signOAuthState(payload) {
  const body = base64url(payload);
  const signature = createHmac('sha256', oauthSecret()).update(body).digest('base64url');
  return `${body}.${signature}`;
}
export function verifyOAuthState(state) {
  const [body, signature] = String(state || '').split('.');
  if (!body || !signature) return null;
  const expected = createHmac('sha256', oauthSecret()).update(body).digest('base64url');
  const a = Buffer.from(signature); const b = Buffer.from(expected);
  if (a.length !== b.length || !createHmac('sha256', oauthSecret()).update(a).digest().equals(createHmac('sha256', oauthSecret()).update(b).digest())) return null;
  try { const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); return parsed?.exp > Math.floor(Date.now() / 1000) ? parsed : null; } catch { return null; }
}
export function encryptToken(token) {
  const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(token), 'utf8'), cipher.final()]);
  return `${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${encrypted.toString('base64url')}`;
}
export function decryptToken(value) {
  const [iv, tag, encrypted] = String(value || '').split('.');
  if (!iv || !tag || !encrypted) throw new Error('Invalid encrypted token.');
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(encrypted, 'base64url')), decipher.final()]).toString('utf8');
}

export function validateUploadMetadata(body) {
  const rawName = typeof body?.fileName === 'string' ? body.fileName : '';
  const fileName = rawName.normalize('NFKC').replace(/[\u0000-\u001f\u007f/\\]/g, '_').trim().slice(0, 160);
  const extension = fileName.match(/\.[a-z0-9]+$/i)?.[0]?.toLowerCase() || '';
  const expectedMime = MIME_BY_EXTENSION[extension];
  const inputMime = typeof body?.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
  const size = Number(body?.size);
  if (!fileName || !expectedMime || (inputMime && inputMime !== expectedMime) || !Number.isSafeInteger(size) || size < 1 || size > MAX_FILE_BYTES) return null;
  return { fileName, mimeType: expectedMime, size };
}
async function getStoredRefreshToken(uid) {
  const snapshot = await getFirestore(getAdminApp()).doc(`users/${uid}/integrations/google_drive`).get();
  const encrypted = snapshot.exists ? snapshot.get('encryptedRefreshToken') : '';
  return encrypted ? decryptToken(encrypted) : null;
}
export async function hasDriveConnection(uid) {
  const snapshot = await getFirestore(getAdminApp()).doc(`users/${uid}/integrations/google_drive`).get();
  return snapshot.exists && typeof snapshot.get('encryptedRefreshToken') === 'string';
}
export async function getDriveAccessToken(uid) {
  const cached = TOKEN_CACHE.get(uid);
  if (cached?.token && cached.expiresAt > Date.now() + 60_000) return cached.token;
  const refreshToken = await getStoredRefreshToken(uid);
  if (!refreshToken) { const error = new Error('Google Drive account is not connected.'); error.code = 'DRIVE_NOT_CONNECTED'; throw error; }
  const response = await fetch(TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID || '', client_secret: oauthSecret(), refresh_token: refreshToken, grant_type: 'refresh_token' }), signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error('Google Drive authorization failed.');
  const data = await response.json();
  if (typeof data.access_token !== 'string') throw new Error('Google Drive authorization failed.');
  TOKEN_CACHE.set(uid, { token: data.access_token, expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000 });
  return data.access_token;
}
export async function saveGoogleDriveToken(uid, tokenResponse) {
  if (!tokenResponse?.refresh_token) throw new Error('Google OAuth did not return a refresh token.');
  await getFirestore(getAdminApp()).doc(`users/${uid}/integrations/google_drive`).set({ provider: 'google_drive', encryptedRefreshToken: encryptToken(tokenResponse.refresh_token), scope: DRIVE_SCOPE, connectedAt: new Date(), updatedAt: new Date() }, { merge: true });
  TOKEN_CACHE.delete(uid);
}
export async function createDriveUploadSession({ identity, uploadId, metadata, origin }) {
  const accessToken = await getDriveAccessToken(identity.uid);
  const response = await fetch(`${DRIVE_UPLOAD_URL}?uploadType=resumable&fields=id,name,mimeType,size,parents,appProperties`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': metadata.mimeType, 'X-Upload-Content-Length': String(metadata.size), ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify({ name: metadata.fileName, mimeType: metadata.mimeType, parents: ['root'], appProperties: { ownerUid: identity.uid, uploadId } }), signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error('Could not create a Google Drive upload session.');
  const sessionUrl = response.headers.get('location');
  if (!sessionUrl) throw new Error('Google Drive did not return an upload session.');
  const parsed = new URL(sessionUrl); if (parsed.protocol !== 'https:' || parsed.hostname !== 'www.googleapis.com') throw new Error('Invalid Google Drive upload session.');
  return { sessionUrl, folderId: 'root' };
}
export async function getDriveFile(uid, fileId) {
  const accessToken = await getDriveAccessToken(uid); const url = new URL(`${DRIVE_API_URL}/${encodeURIComponent(fileId)}`); url.searchParams.set('fields', 'id,name,mimeType,size,parents,appProperties');
  const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10_000) }); if (!response.ok) throw new Error('Could not verify the uploaded file.'); return response.json();
}
async function readBoundedBody(response, maxBytes) { if (!response.body) return null; const reader = response.body.getReader(); const chunks = []; let total = 0; while (true) { const { done, value } = await reader.read(); if (done) break; total += value.byteLength; if (total > maxBytes) { await reader.cancel().catch(() => {}); return null; } chunks.push(Buffer.from(value)); } return Buffer.concat(chunks, total); }
export function officeZipHasRequiredEntries(bytes, mimeType) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 22 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) return false; const start = Math.max(0, bytes.length - 65_557); let eocd = -1;
  for (let offset = bytes.length - 22; offset >= start; offset -= 1) if (bytes.readUInt32LE(offset) === 0x06054b50 && offset + 22 + bytes.readUInt16LE(offset + 20) === bytes.length) { eocd = offset; break; }
  if (eocd < 0) return false; const count = bytes.readUInt16LE(eocd + 10); const centralSize = bytes.readUInt32LE(eocd + 12); const centralOffset = bytes.readUInt32LE(eocd + 16); if (!count || count > 50_000 || centralOffset + centralSize > eocd) return false;
  const names = new Set(); let offset = centralOffset; for (let i = 0; i < count; i += 1) { if (offset + 46 > bytes.length || bytes.readUInt32LE(offset) !== 0x02014b50) return false; const nameLength = bytes.readUInt16LE(offset + 28); const extra = bytes.readUInt16LE(offset + 30); const comment = bytes.readUInt16LE(offset + 32); const next = offset + 46 + nameLength + extra + comment; if (!nameLength || next > centralOffset + centralSize) return false; const name = bytes.toString('utf8', offset + 46, offset + 46 + nameLength); if (names.has(name)) return false; names.add(name); offset = next; }
  if (offset !== centralOffset + centralSize || !names.has('[Content_Types].xml') || !names.has('_rels/.rels')) return false; return mimeType.endsWith('wordprocessingml.document') ? names.has('word/document.xml') : mimeType.endsWith('presentationml.presentation') && names.has('ppt/presentation.xml') && names.has('ppt/slides/slide1.xml');
}
export async function verifyDriveFileSignature(uid, fileId, mimeType, expectedSize) {
  if (!Number.isSafeInteger(expectedSize) || expectedSize < 1 || expectedSize > MAX_FILE_BYTES) return false; const isOfficeZip = mimeType.includes('wordprocessing') || mimeType.includes('presentationml'); const accessToken = await getDriveAccessToken(uid); const url = new URL(`${DRIVE_API_URL}/${encodeURIComponent(fileId)}`); url.searchParams.set('alt', 'media'); const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}`, ...(!isOfficeZip ? { Range: 'bytes=0-4095' } : {}) }, signal: AbortSignal.timeout(20_000) }); if (!response.ok) return false; const bytes = await readBoundedBody(response, isOfficeZip ? expectedSize : Math.min(MAX_FILE_BYTES, Math.max(expectedSize, 4096))); if (!bytes || (isOfficeZip && bytes.length !== expectedSize)) return false; if (mimeType === 'application/pdf') return bytes.subarray(0, 1024).includes(Buffer.from('%PDF-')); if (mimeType.includes('msword') || mimeType.includes('ms-powerpoint')) return bytes.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])); return isOfficeZip && officeZipHasRequiredEntries(bytes, mimeType);
}
export async function deleteDriveFile(uid, fileId) { const token = await getDriveAccessToken(uid); const response = await fetch(`${DRIVE_API_URL}/${encodeURIComponent(fileId)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) }); return response.ok || response.status === 404; }
export async function saveUploadSession({ uploadId, identity, metadata, sessionUrl, folderId, Timestamp, FieldValue }) { await getFirestore(getAdminApp()).doc(`drive_upload_sessions/${uploadId}`).set({ userId: identity.uid, fileName: metadata.fileName, mimeType: metadata.mimeType, size: metadata.size, folderId, sessionUrl, expiresAt: Timestamp.fromMillis(Date.now() + 30 * 60 * 1000), createdAt: FieldValue.serverTimestamp() }); }
export { MAX_FILE_BYTES, DRIVE_SCOPE };
