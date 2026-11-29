// Vercel Serverless Function: GET /api/auth/users
// Returns list of demo users (registered users are stored client-side on Vercel)

import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return res.status(200).json({
    users: [
      {
        id: 'usr-teacher-01',
        name: 'Prof. Sharma',
        email: 'sharma@signvani.edu',
        role: 'teacher',
        roomId: 'class-101',
        qrToken: 'sv_qrm_teacher_sharma_01',
        createdAt: 1700000000000,
      },
      {
        id: 'usr-student-01',
        name: 'Priya',
        email: 'priya@signvani.edu',
        role: 'student',
        roomId: 'class-101',
        qrToken: 'sv_qrm_student_priya_01',
        createdAt: 1700000000000,
      },
    ],
    ormStatus: 'VERCEL_SERVERLESS',
  });
}
