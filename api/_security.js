import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';

const DEFAULT_ADMIN_EMAIL = 'ahmedm2004stv@gmail.com';

export function json(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  return res.status(status).json(payload);
}

export function methodNotAllowed(req, res, method = 'POST') {
  const rawOrigin = req.headers?.origin;
  if (rawOrigin) {
    if (!isSameSite(req)) {
      json(res, 403, { error: 'Request not allowed.' });
      return true;
    }
    const candidate = Array.isArray(rawOrigin) ? rawOrigin[0] : rawOrigin;
    res.setHeader('Access-Control-Allow-Origin', new URL(candidate).origin);
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') {
    const requestedMethod = String(req.headers?.['access-control-request-method'] || '').toUpperCase();
    const requestedHeaders = String(req.headers?.['access-control-request-headers'] || '')
      .split(',').map((header) => header.trim().toLowerCase()).filter(Boolean);
    if (!rawOrigin || requestedMethod !== method || requestedHeaders.some((header) => !['authorization', 'content-type'].includes(header))) {
      json(res, 403, { error: 'Request not allowed.' });
      return true;
    }
    res.setHeader('Access-Control-Allow-Methods', `${method}, OPTIONS`);
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Max-Age', '600');
    res.setHeader('Allow', `${method}, OPTIONS`);
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.status(204).end();
    return true;
  }
  if (req.method === method) return false;
  res.setHeader('Allow', method);
  json(res, 405, { error: 'Method not allowed.' });
  return true;
}

function normalizePrivateKey(raw) {
  if (!raw) return '';
  let value = raw.trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1).trim();
  }
  return value.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\r\n/g, '\n').trim();
}

export function getAdminApp() {
  const existing = getApps()[0];
  if (existing) return existing;
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL || process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = normalizePrivateKey(process.env.FIREBASE_ADMIN_PRIVATE_KEY || process.env.FIREBASE_PRIVATE_KEY);
  if (!projectId || !clientEmail || !privateKey) throw new Error('Firebase Admin is not configured.');
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
}

function isSameSite(req) {
  const rawOrigin = req.headers?.origin;
  if (!rawOrigin) return true;
  let origin;
  try { origin = new URL(Array.isArray(rawOrigin) ? rawOrigin[0] : rawOrigin); } catch { return false; }
  const requestHost = String(req.headers?.host || '').toLowerCase();
  if (!requestHost) return false;
  if (origin.host.toLowerCase() === requestHost) return true;
  const allowed = String(process.env.APP_ALLOWED_ORIGINS || '').split(',').map((item) => item.trim()).filter(Boolean);
  return allowed.some((entry) => {
    try { return new URL(entry).origin === origin.origin; } catch { return false; }
  });
}

export async function requireVerifiedUser(req) {
  if (!isSameSite(req)) {
    const error = new Error('Origin is not allowed.');
    error.statusCode = 403;
    throw error;
  }
  const raw = req.headers?.authorization;
  const authorization = Array.isArray(raw) ? raw[0] : raw;
  if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) {
    const error = new Error('Authentication required.');
    error.statusCode = 401;
    throw error;
  }
  const token = authorization.slice(7).trim();
  if (!token || token.length > 8192) {
    const error = new Error('Authentication required.');
    error.statusCode = 401;
    throw error;
  }
  let decoded;
  try {
    decoded = await getAuth(getAdminApp()).verifyIdToken(token, true);
  } catch {
    const error = new Error('Authentication required.');
    error.statusCode = 401;
    throw error;
  }
  if (decoded.email_verified !== true) {
    const error = new Error('Email verification required.');
    error.statusCode = 403;
    throw error;
  }
  return { uid: decoded.uid, email: String(decoded.email || '').trim().toLowerCase() };
}

export function isAdminEmail(email) {
  const allowed = String(process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  return Boolean(email) && email === allowed;
}

export async function consumeRateLimit(uid, action, { limit = 8, windowMs = 60 * 60 * 1000 } = {}) {
  const firestore = getFirestore(getAdminApp());
  const ref = firestore.collection('api_rate_limits').doc(`${uid}_${action}`);
  const now = Date.now();
  return firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const startedAt = snapshot.exists ? snapshot.get('windowStartedAt')?.toMillis?.() : null;
    const currentCount = snapshot.exists ? Number(snapshot.get('count') || 0) : 0;
    const sameWindow = Number.isFinite(startedAt) && now - startedAt < windowMs;
    if (!sameWindow) {
      transaction.set(ref, { uid, action, count: 1, windowStartedAt: Timestamp.fromMillis(now), updatedAt: FieldValue.serverTimestamp() });
      return { allowed: true, remaining: limit - 1, resetAt: new Date(now + windowMs).toISOString() };
    }
    if (currentCount >= limit) {
      return { allowed: false, remaining: 0, resetAt: new Date(startedAt + windowMs).toISOString() };
    }
    transaction.update(ref, { count: currentCount + 1, updatedAt: FieldValue.serverTimestamp() });
    return { allowed: true, remaining: limit - currentCount - 1, resetAt: new Date(startedAt + windowMs).toISOString() };
  });
}

export { FieldValue, getFirestore, Timestamp };
