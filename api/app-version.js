export default async function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  return res.status(200).json({ release: process.env.VERCEL_GIT_COMMIT_SHA || process.env.VITE_RELEASE_ID || 'local-development' });
}
