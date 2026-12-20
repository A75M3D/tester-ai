export async function getAdminApp() {
  const { cert, getApps, getApp, initializeApp } = await import('firebase-admin/app');
  if (getApps().length) return getApp();
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL || process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = normalizeFirebasePrivateKey(process.env.FIREBASE_ADMIN_PRIVATE_KEY || process.env.FIREBASE_PRIVATE_KEY);
  if (!projectId || !clientEmail || !privateKey) throw new Error('Firebase Admin is not configured on the server.');
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
}

export function normalizeFirebasePrivateKey(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let key = raw.trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) key = key.slice(1, -1).trim();
  return key.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\r\n/g, '\n').trim();
}

export async function requireIdentity(req: { headers?: Record<string, string | string[] | undefined> }) {
  const raw = req.headers?.authorization;
  const authorization = Array.isArray(raw) ? raw[0] : raw;
  if (!authorization?.startsWith('Bearer ')) throw new Error('Authentication required.');
  const { getAuth } = await import('firebase-admin/auth');
  const decoded = await getAuth(await getAdminApp()).verifyIdToken(authorization.slice(7));
  return { uid: decoded.uid };
}
