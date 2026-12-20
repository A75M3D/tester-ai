import { createSign } from 'node:crypto';
import { getAdminApp, getFirestore } from './_security.js';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const MIME_BY_EXTENSION = Object.freeze({
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
});
const MAX_FILE_BYTES = 25 * 1024 * 1024;
let cachedToken;
let tokenExpiresAt = 0;

function normalizePrivateKey(value) {
  return String(value || '').trim().replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\r\n/g, '\n');
}

function base64url(value) {
  return Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
}

export function validateUploadMetadata(body) {
  const rawName = typeof body?.fileName === 'string' ? body.fileName : '';
  const fileName = rawName.normalize('NFKC').replace(/[\u0000-\u001f\u007f/\\]/g, '_').trim().slice(0, 160);
  const extension = fileName.match(/\.[a-z0-9]+$/i)?.[0]?.toLowerCase() || '';
  const expectedMime = MIME_BY_EXTENSION[extension];
  const inputMime = typeof body?.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
  const size = Number(body?.size);
  if (!fileName || !expectedMime || (inputMime && inputMime !== expectedMime)
      || !Number.isSafeInteger(size) || size < 1 || size > MAX_FILE_BYTES) return null;
  return { fileName, mimeType: expectedMime, size };
}

export async function getDriveAccessToken() {
  if (cachedToken && tokenExpiresAt > Date.now() + 60_000) return cachedToken;
  const clientEmail = process.env.GOOGLE_DRIVE_CLIENT_EMAIL;
  const privateKey = normalizePrivateKey(process.env.GOOGLE_DRIVE_PRIVATE_KEY);
  if (!clientEmail || !privateKey) throw new Error('Google Drive is not configured.');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${base64url({ alg: 'RS256', typ: 'JWT' })}.${base64url({ iss: clientEmail, scope: DRIVE_SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3300 })}`;
  const signer = createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const assertion = `${unsigned}.${signer.sign(privateKey, 'base64url')}`;
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('Google Drive authorization failed.');
  const data = await response.json();
  if (typeof data.access_token !== 'string' || !Number.isFinite(Number(data.expires_in))) throw new Error('Google Drive authorization failed.');
  cachedToken = data.access_token;
  tokenExpiresAt = Date.now() + Number(data.expires_in) * 1000;
  return cachedToken;
}

export async function createDriveUploadSession({ identity, uploadId, metadata, origin }) {
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
  if (!folderId || !/^[A-Za-z0-9_-]{8,200}$/.test(folderId)) throw new Error('Google Drive folder is not configured.');
  const accessToken = await getDriveAccessToken();
  const response = await fetch(`${DRIVE_UPLOAD_URL}?uploadType=resumable&supportsAllDrives=true&fields=id,name,mimeType,size,parents,appProperties`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': metadata.mimeType,
      'X-Upload-Content-Length': String(metadata.size),
      ...(origin ? { Origin: origin } : {}),
    },
    body: JSON.stringify({
      name: metadata.fileName,
      mimeType: metadata.mimeType,
      parents: [folderId],
      appProperties: { ownerUid: identity.uid, uploadId },
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error('Could not create a Google Drive upload session.');
  const sessionUrl = response.headers.get('location');
  if (!sessionUrl) throw new Error('Google Drive did not return an upload session.');
  const parsed = new URL(sessionUrl);
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'www.googleapis.com') throw new Error('Invalid Google Drive upload session.');
  return { sessionUrl, folderId };
}

export async function getDriveFile(fileId) {
  const accessToken = await getDriveAccessToken();
  const url = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`);
  url.searchParams.set('fields', 'id,name,mimeType,size,parents,appProperties');
  url.searchParams.set('supportsAllDrives', 'true');
  const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error('Could not verify the uploaded file.');
  return response.json();
}

export function officeZipHasRequiredEntries(bytes, mimeType) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 22 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) return false;
  const eocdSearchStart = Math.max(0, bytes.length - 65_557);
  let eocdOffset = -1;
  for (let offset = bytes.length - 22; offset >= eocdSearchStart; offset -= 1) {
    if (bytes.readUInt32LE(offset) === 0x06054b50 && offset + 22 <= bytes.length
      && offset + 22 + bytes.readUInt16LE(offset + 20) === bytes.length) {
      eocdOffset = offset;
      break;
    }
  }
  if (eocdOffset < 0 || eocdOffset + 22 > bytes.length) return false;
  const diskNumber = bytes.readUInt16LE(eocdOffset + 4);
  const centralDisk = bytes.readUInt16LE(eocdOffset + 6);
  const entriesOnDisk = bytes.readUInt16LE(eocdOffset + 8);
  const entryCount = bytes.readUInt16LE(eocdOffset + 10);
  const centralSize = bytes.readUInt32LE(eocdOffset + 12);
  const centralOffset = bytes.readUInt32LE(eocdOffset + 16);
  const commentLength = bytes.readUInt16LE(eocdOffset + 20);
  if (diskNumber !== 0 || centralDisk !== 0 || entryCount < 1 || entryCount !== entriesOnDisk
    || entryCount === 0xffff || centralOffset === 0xffffffff || centralSize === 0xffffffff
    || entryCount > 50_000 || eocdOffset + 22 + commentLength !== bytes.length
    || centralOffset + centralSize > eocdOffset) return false;

  const names = new Set();
  let offset = centralOffset;
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > bytes.length || bytes.readUInt32LE(offset) !== 0x02014b50) return false;
    const nameLength = bytes.readUInt16LE(offset + 28);
    const extraLength = bytes.readUInt16LE(offset + 30);
    const entryCommentLength = bytes.readUInt16LE(offset + 32);
    const next = offset + 46 + nameLength + extraLength + entryCommentLength;
    if (!nameLength || nameLength > 4096 || next > centralOffset + centralSize || next > bytes.length) return false;
    const name = bytes.toString('utf8', offset + 46, offset + 46 + nameLength);
    if (names.has(name)) return false;
    names.add(name);
    offset = next;
  }
  if (offset !== centralOffset + centralSize || !names.has('[Content_Types].xml')) return false;
  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return names.has('word/document.xml') && names.has('_rels/.rels');
  }
  if (mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
    return names.has('ppt/presentation.xml') && names.has('ppt/slides/slide1.xml') && names.has('_rels/.rels');
  }
  return false;
}

async function readBoundedBody(response, maxBytes) {
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks, total);
}

export async function verifyDriveFileSignature(fileId, mimeType, expectedSize) {
  if (!Number.isSafeInteger(expectedSize) || expectedSize < 1 || expectedSize > MAX_FILE_BYTES) return false;
  const isOfficeZip = mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    || mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  const accessToken = await getDriveAccessToken();
  const url = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`);
  url.searchParams.set('alt', 'media');
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}`, ...(!isOfficeZip ? { Range: 'bytes=0-4095' } : {}) },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) return false;
  const bytes = await readBoundedBody(response, isOfficeZip ? expectedSize : Math.min(MAX_FILE_BYTES, Math.max(expectedSize, 4096)));
  if (!bytes || (isOfficeZip && bytes.length !== expectedSize)) return false;
  if (mimeType === 'application/pdf') return bytes.subarray(0, 1024).includes(Buffer.from('%PDF-'));
  if (mimeType === 'application/msword' || mimeType === 'application/vnd.ms-powerpoint') {
    return bytes.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  }
  if (isOfficeZip) return officeZipHasRequiredEntries(bytes, mimeType);
  return false;
}

export async function deleteDriveFile(fileId) {
  const accessToken = await getDriveAccessToken();
  const response = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  });
  return response.ok || response.status === 404;
}

export async function saveUploadSession({ uploadId, identity, metadata, sessionUrl, folderId, Timestamp, FieldValue }) {
  const firestore = getFirestore(getAdminApp());
  await firestore.doc(`drive_upload_sessions/${uploadId}`).set({
    userId: identity.uid,
    fileName: metadata.fileName,
    mimeType: metadata.mimeType,
    size: metadata.size,
    folderId,
    sessionUrl,
    expiresAt: Timestamp.fromMillis(Date.now() + 30 * 60 * 1000),
    createdAt: FieldValue.serverTimestamp(),
  });
}

export { MAX_FILE_BYTES };
