// Vercel Serverless Function: POST /api/auth/qr-login
// Handles QR Code Classroom Pass authentication

import type { VercelRequest, VercelResponse } from '@vercel/node';

interface QrLoginBody {
  qrToken: string;
  roomId?: string;
}

const DEMO_QR_TOKENS: Record<string, { id: string; name: string; role: 'teacher' | 'student'; email: string }> = {
  'sv_qrm_teacher_sharma_01': {
    id: 'usr-teacher-01',
    name: 'Prof. Sharma',
    role: 'teacher',
    email: 'sharma@signvani.edu',
  },
  'sv_qrm_student_priya_01': {
    id: 'usr-student-01',
    name: 'Priya',
    role: 'student',
    email: 'priya@signvani.edu',
  },
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { qrToken, roomId = 'class-101' } = req.body as QrLoginBody;

  if (!qrToken?.trim()) {
    return res.status(400).json({ error: 'QR token is required.' });
  }

  const matched = DEMO_QR_TOKENS[qrToken.trim()];
  if (!matched) {
    return res.status(401).json({
      error: 'Unrecognized QR Classroom Pass token.',
      fallback: true,
    });
  }

  const sessionToken = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  return res.status(200).json({
    success: true,
    user: {
      ...matched,
      roomId: roomId.trim() || 'class-101',
      qrToken,
    },
    token: sessionToken,
    ormStatus: 'VERCEL_QRM',
  });
}
