// Vercel Serverless Function: POST /api/auth/login
// Handles user authentication — stateless validation with demo accounts

import type { VercelRequest, VercelResponse } from '@vercel/node';

interface LoginBody {
  email: string;
  password: string;
  roomId?: string;
}

// Demo credentials (same as ORM-seeded defaults)
const DEMO_USERS: Record<string, { id: string; name: string; role: 'teacher' | 'student'; passwordHash: string; qrToken: string }> = {
  'sharma@signvani.edu': {
    id: 'usr-teacher-01',
    name: 'Prof. Sharma',
    role: 'teacher',
    passwordHash: 'teacher123',
    qrToken: 'sv_qrm_teacher_sharma_01',
  },
  'priya@signvani.edu': {
    id: 'usr-student-01',
    name: 'Priya',
    role: 'student',
    passwordHash: 'student123',
    qrToken: 'sv_qrm_student_priya_01',
  },
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { email, password, roomId = 'class-101' } = req.body as LoginBody;

  if (!email?.trim() || !password?.trim()) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();

  // Check demo users first
  const demo = DEMO_USERS[normalizedEmail];
  if (demo && demo.passwordHash === password) {
    const sessionToken = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
    return res.status(200).json({
      success: true,
      user: {
        id: demo.id,
        name: demo.name,
        email: normalizedEmail,
        role: demo.role,
        roomId: roomId.trim() || 'class-101',
        qrToken: demo.qrToken,
      },
      token: sessionToken,
      ormStatus: 'VERCEL_DEMO',
    });
  }

  // For registered users stored client-side, we can't verify server-side on Vercel
  // without a persistent database. Return error so client falls back to localStorage ORM.
  return res.status(401).json({
    error: 'Invalid credentials. If you registered via Sign Up, please use the client-stored account.',
    fallback: true,
  });
}
