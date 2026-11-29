// Vercel Serverless Function: POST /api/auth/signup
// Handles user registration with client-side ORM fallback

import type { VercelRequest, VercelResponse } from '@vercel/node';

interface SignupBody {
  name: string;
  email: string;
  password: string;
  role: 'teacher' | 'student';
  roomId?: string;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { name, email, password, role, roomId = 'class-101' } = req.body as SignupBody;

  if (!name?.trim() || !email?.trim() || !password?.trim() || !role) {
    return res.status(400).json({ error: 'Name, email, password, and role are required.' });
  }

  if (!['teacher', 'student'].includes(role)) {
    return res.status(400).json({ error: 'Role must be either "teacher" or "student".' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  // Generate user ID and QR token
  const userId = `usr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const qrToken = `sv_qrm_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const sessionToken = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;

  const user = {
    id: userId,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role,
    roomId: roomId.trim() || 'class-101',
    qrToken,
    createdAt: Date.now(),
  };

  return res.status(201).json({
    success: true,
    user,
    token: sessionToken,
    ormStatus: 'VERCEL_SERVERLESS',
  });
}
