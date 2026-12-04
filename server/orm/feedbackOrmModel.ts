import crypto from 'node:crypto';
import { getDatabase } from './database.js';

export type FeedbackType = 'complaint' | 'feedback';
export type FeedbackSeverity = 'low' | 'medium' | 'high';
export type FeedbackStatus = 'open' | 'in_review' | 'resolved';

export interface FeedbackRecord {
  id: string;
  userId?: string;
  userName: string;
  userEmail?: string;
  userRole: 'teacher' | 'student';
  roomId: string;
  type: FeedbackType;
  category: string;
  severity: FeedbackSeverity;
  subject: string;
  description: string;
  status: FeedbackStatus;
  createdAt: number;
}

export interface CreateFeedbackInput {
  userId?: string;
  userName: string;
  userEmail?: string;
  userRole: 'teacher' | 'student';
  roomId?: string;
  type: FeedbackType;
  category: string;
  severity?: FeedbackSeverity;
  subject: string;
  description: string;
}

export class FeedbackOrmModel {
  private static mapRow(row: any): FeedbackRecord {
    return {
      id: row.id,
      userId: row.user_id || undefined,
      userName: row.user_name,
      userEmail: row.user_email || undefined,
      userRole: row.user_role,
      roomId: row.room_id,
      type: row.type,
      category: row.category,
      severity: row.severity,
      subject: row.subject,
      description: row.description,
      status: row.status,
      createdAt: Number(row.created_at),
    };
  }

  public static create(input: CreateFeedbackInput): FeedbackRecord {
    const db = getDatabase();
    const id = `fb-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const createdAt = Date.now();
    const roomId = (input.roomId || 'class-101').trim();
    const severity: FeedbackSeverity = input.severity || 'medium';
    const status: FeedbackStatus = 'open';

    db.prepare(`
      INSERT INTO feedback_complaints (
        id, user_id, user_name, user_email, user_role, room_id,
        type, category, severity, subject, description, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.userId || null,
      input.userName.trim(),
      input.userEmail ? input.userEmail.trim().toLowerCase() : null,
      input.userRole,
      roomId,
      input.type,
      input.category.trim(),
      severity,
      input.subject.trim(),
      input.description.trim(),
      status,
      createdAt
    );

    return {
      id,
      userId: input.userId,
      userName: input.userName.trim(),
      userEmail: input.userEmail ? input.userEmail.trim().toLowerCase() : undefined,
      userRole: input.userRole,
      roomId,
      type: input.type,
      category: input.category.trim(),
      severity,
      subject: input.subject.trim(),
      description: input.description.trim(),
      status,
      createdAt,
    };
  }

  public static list(filters?: { roomId?: string; userId?: string }): FeedbackRecord[] {
    const db = getDatabase();
    const conditions: string[] = [];
    const params: any[] = [];

    if (filters?.roomId) {
      conditions.push('room_id = ?');
      params.push(filters.roomId.trim());
    }
    if (filters?.userId) {
      conditions.push('user_id = ?');
      params.push(filters.userId.trim());
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM feedback_complaints ${whereClause} ORDER BY created_at DESC LIMIT 100`)
      .all(...params) as any[];
    return rows.map((row) => this.mapRow(row));
  }

  public static updateStatus(id: string, status: FeedbackStatus): FeedbackRecord | null {
    const db = getDatabase();
    db.prepare('UPDATE feedback_complaints SET status = ? WHERE id = ?').run(status, id);
    const row = db.prepare('SELECT * FROM feedback_complaints WHERE id = ? LIMIT 1').get(id) as any;
    return row ? this.mapRow(row) : null;
  }
}
