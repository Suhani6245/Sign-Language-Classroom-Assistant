import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

export class SignVaniDatabase {
  private static instance: SignVaniDatabase | null = null;
  public db: DatabaseSync;

  private constructor() {
    const dataDir = path.resolve(process.cwd(), 'server', 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    const dbPath = path.join(dataDir, 'signvani.sqlite');
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }

  public static getInstance(): SignVaniDatabase {
    if (!SignVaniDatabase.instance) {
      SignVaniDatabase.instance = new SignVaniDatabase();
    }
    return SignVaniDatabase.instance;
  }

  private initSchema(): void {
    // 1. Users Table for ORM
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('teacher', 'student')),
        room_id TEXT NOT NULL DEFAULT 'class-101',
        created_at INTEGER NOT NULL,
        last_login_at INTEGER
      );
    `);

    const userColumns = this.db.prepare('PRAGMA table_info(users)').all() as { name: string }[];
    if (userColumns.some((column) => column.name === 'qr_token')) {
      this.db.exec(`
        DROP INDEX IF EXISTS idx_users_qr_token;
        ALTER TABLE users DROP COLUMN qr_token;
      `);
    }

    // 2. Active Authentication Sessions Table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        token TEXT UNIQUE NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);

    // Index for high-performance lookup
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
    `);
  }
}

export const getDatabase = (): DatabaseSync => SignVaniDatabase.getInstance().db;
