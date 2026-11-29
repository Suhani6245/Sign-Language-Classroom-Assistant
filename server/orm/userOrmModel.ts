import crypto from 'node:crypto';
import { getDatabase } from './database.js';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  salt: string;
  role: 'teacher' | 'student';
  room_id: string;
  qr_token: string;
  created_at: number;
  last_login_at: number | null;
}

export interface SanitizedUser {
  id: string;
  name: string;
  email: string;
  role: 'teacher' | 'student';
  roomId: string;
  qrToken: string;
  createdAt: number;
  lastLoginAt?: number | null;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: 'teacher' | 'student';
  roomId?: string;
}

export class UserOrmModel {
  /**
   * Hashes password using PBKDF2/scrypt with cryptographic salt
   */
  private static hashPassword(password: string, salt: string): string {
    return crypto.scryptSync(password, salt, 64).toString('hex');
  }

  /**
   * Generates secure unique QR login token
   */
  public static generateQrToken(email: string, role: string): string {
    const payload = `${email}:${role}:${Date.now()}:${crypto.randomBytes(8).toString('hex')}`;
    return `sv_qrm_${crypto.createHash('sha256').update(payload).digest('hex').slice(0, 32)}`;
  }

  /**
   * Maps raw database row to sanitized user object
   */
  private static toSanitized(row: any): SanitizedUser {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      roomId: row.room_id || 'class-101',
      qrToken: row.qr_token,
      createdAt: Number(row.created_at),
      lastLoginAt: row.last_login_at ? Number(row.last_login_at) : null,
    };
  }

  /**
   * Finds a user by email address
   */
  public static findByEmail(email: string): UserRecord | null {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1');
    const row = stmt.get(email.trim()) as any;
    return row ? (row as UserRecord) : null;
  }

  /**
   * Finds a user by ID
   */
  public static findById(id: string): SanitizedUser | null {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
    const row = stmt.get(id) as any;
    return row ? this.toSanitized(row) : null;
  }

  /**
   * Creates a new user record in the SQLite database via ORM
   */
  public static create(input: CreateUserInput): SanitizedUser {
    const db = getDatabase();
    const normalizedEmail = input.email.trim().toLowerCase();

    // Check if user already exists
    const existing = this.findByEmail(normalizedEmail);
    if (existing) {
      throw new Error(`User with email "${normalizedEmail}" is already registered. Please sign in.`);
    }

    const id = `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = this.hashPassword(input.password, salt);
    const roomId = (input.roomId || 'class-101').trim();
    const qrToken = this.generateQrToken(normalizedEmail, input.role);
    const createdAt = Date.now();

    const insertStmt = db.prepare(`
      INSERT INTO users (id, name, email, password_hash, salt, role, room_id, qr_token, created_at, last_login_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertStmt.run(
      id,
      input.name.trim(),
      normalizedEmail,
      passwordHash,
      salt,
      input.role,
      roomId,
      qrToken,
      createdAt,
      createdAt
    );

    return {
      id,
      name: input.name.trim(),
      email: normalizedEmail,
      role: input.role,
      roomId,
      qrToken,
      createdAt,
      lastLoginAt: createdAt,
    };
  }

  /**
   * Validates user credentials and updates last login timestamp
   */
  public static verifyPassword(email: string, password: string): SanitizedUser | null {
    const user = this.findByEmail(email);
    if (!user) return null;

    const computedHash = this.hashPassword(password, user.salt);
    const isValid = crypto.timingSafeEqual(
      Buffer.from(computedHash, 'hex'),
      Buffer.from(user.password_hash, 'hex')
    );

    if (!isValid) return null;

    // Update last login timestamp in ORM
    const db = getDatabase();
    const now = Date.now();
    db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now, user.id);

    return {
      ...this.toSanitized(user),
      lastLoginAt: now,
    };
  }

  /**
   * Finds user by QR authentication token
   */
  public static findByQrToken(qrToken: string): SanitizedUser | null {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM users WHERE qr_token = ? LIMIT 1');
    const row = stmt.get(qrToken.trim()) as any;
    if (!row) return null;

    const now = Date.now();
    db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now, row.id);
    return {
      ...this.toSanitized(row),
      lastLoginAt: now,
    };
  }

  /**
   * Creates an active authentication session
   */
  public static createSession(userId: string): string {
    const db = getDatabase();
    const token = `sv_sess_${crypto.randomBytes(32).toString('hex')}`;
    const id = `sess-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const createdAt = Date.now();
    const expiresAt = createdAt + 7 * 24 * 60 * 60 * 1000; // 7 days

    db.prepare(`
      INSERT INTO sessions (id, user_id, token, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, userId, token, expiresAt, createdAt);

    return token;
  }

  /**
   * Verifies an active session token
   */
  public static verifySession(token: string): SanitizedUser | null {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT u.* FROM sessions s
      JOIN users u ON s.user_id = u.id
      WHERE s.token = ? AND s.expires_at > ?
      LIMIT 1
    `);
    const now = Date.now();
    const row = stmt.get(token, now) as any;
    return row ? this.toSanitized(row) : null;
  }

  /**
   * Lists all registered users for classroom status / directory
   */
  public static listAll(): SanitizedUser[] {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM users ORDER BY created_at DESC');
    const rows = stmt.all() as any[];
    return rows.map((r) => this.toSanitized(r));
  }

  /**
   * Pre-seeds initial demo accounts if database is fresh
   */
  public static seedDemoUsers(): void {
    const teacherEmail = 'sharma@signvani.edu';
    const studentEmail = 'priya@signvani.edu';

    if (!this.findByEmail(teacherEmail)) {
      this.create({
        name: 'Prof. Sharma',
        email: teacherEmail,
        password: 'teacher123',
        role: 'teacher',
        roomId: 'class-101',
      });
      console.log('✅ [ORM] Pre-seeded demo teacher: Prof. Sharma (sharma@signvani.edu)');
    }

    if (!this.findByEmail(studentEmail)) {
      this.create({
        name: 'Priya',
        email: studentEmail,
        password: 'student123',
        role: 'student',
        roomId: 'class-101',
      });
      console.log('✅ [ORM] Pre-seeded demo student: Priya (priya@signvani.edu)');
    }
  }
}
