// Vercel Serverless Function: GET /api/auth/me
// Returns the current session user (stateless — based on header token)

import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  // On Vercel, sessions are managed client-side (localStorage).
  // This endpoint returns a 401 so the client uses its stored session.
  return res.status(401).json({ error: 'Session managed client-side.' });
}
