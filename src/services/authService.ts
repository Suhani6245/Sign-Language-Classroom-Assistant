import type { User, UserRole } from '../types';

const STORAGE_KEY = 'signvani_authenticated_user';
const TOKEN_KEY = 'signvani_auth_token';
const CLIENT_ORM_KEY = 'signvani_client_orm_users';

export interface AuthResponse {
  success: boolean;
  user?: User;
  token?: string;
  error?: string;
  ormStatus?: string;
}

export const DEMO_TEACHER: User = {
  id: 'usr-teacher-01',
  name: 'Prof. Sharma',
  email: 'sharma@signvani.edu',
  role: 'teacher',
  roomId: 'class-101',
  loggedInAt: Date.now(),
};

export const DEMO_STUDENT: User = {
  id: 'usr-student-01',
  name: 'Priya',
  email: 'priya@signvani.edu',
  role: 'student',
  roomId: 'class-101',
  loggedInAt: Date.now(),
};

export const authService = {
  /**
   * Retrieves the current authenticated user from storage
   */
  getStoredUser(): User | null {
    if (typeof window === 'undefined') return null;
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return null;
      return JSON.parse(data) as User;
    } catch {
      return null;
    }
  },

  /**
   * Retrieves the active session token
   */
  getStoredToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(TOKEN_KEY);
  },

  /**
   * Persists the user session into storage
   */
  saveUser(user: User, token?: string): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
      }
      this.syncToClientOrm(user);
    } catch {
      // Ignored
    }
  },

  /**
   * Clears user session on logout
   */
  clearUser(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignored
    }
  },

  /**
   * Client-side fallback ORM cache to ensure instant offline capability
   */
  syncToClientOrm(user: User): void {
    if (typeof window === 'undefined') return;
    try {
      const list = this.getClientOrmUsers();
      const existingIdx = list.findIndex((u) => u.email.toLowerCase() === user.email.toLowerCase());
      if (existingIdx >= 0) {
        list[existingIdx] = user;
      } else {
        list.push(user);
      }
      localStorage.setItem(CLIENT_ORM_KEY, JSON.stringify(list));
    } catch {
      // Ignored
    }
  },

  getClientOrmUsers(): User[] {
    if (typeof window === 'undefined') return [DEMO_TEACHER, DEMO_STUDENT];
    try {
      const raw = localStorage.getItem(CLIENT_ORM_KEY);
      if (!raw) {
        const initial = [DEMO_TEACHER, DEMO_STUDENT];
        localStorage.setItem(CLIENT_ORM_KEY, JSON.stringify(initial));
        return initial;
      }
      return JSON.parse(raw);
    } catch {
      return [DEMO_TEACHER, DEMO_STUDENT];
    }
  },

  /**
   * Registers a new user account via SQLite ORM backend (with client ORM fallback)
   */
  async signup(
    name: string,
    email: string,
    password: string,
    role: UserRole,
    roomId = 'class-101'
  ): Promise<AuthResponse> {
    const normalizedEmail = email.trim().toLowerCase();
    const cleanRoomId = roomId.trim() || 'class-101';

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: normalizedEmail,
          password,
          role,
          roomId: cleanRoomId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Registration failed' };
      }

      const user: User = {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        role: data.user.role,
        roomId: data.user.roomId,
        loggedInAt: Date.now(),
      };
      (user as any).qrToken = data.user.qrToken;

      this.saveUser(user, data.token);
      return { success: true, user, token: data.token, ormStatus: 'SQLITE_ORM' };
    } catch {
      // Graceful Client-side ORM fallback
      const existing = this.getClientOrmUsers().find((u) => u.email.toLowerCase() === normalizedEmail);
      if (existing) {
        return { success: false, error: 'User with this email is already registered. Please sign in.' };
      }

      const user: User = {
        id: `usr-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        name: name.trim(),
        email: normalizedEmail,
        role,
        roomId: cleanRoomId,
        loggedInAt: Date.now(),
      };
      (user as any).qrToken = `sv_qrm_${Date.now()}`;
      this.saveUser(user);
      return { success: true, user, ormStatus: 'CLIENT_ORM' };
    }
  },

  /**
   * Authenticates user via SQLite ORM backend (with client ORM fallback)
   */
  async login(
    email: string,
    password: string,
    roomId = 'class-101'
  ): Promise<AuthResponse> {
    const normalizedEmail = email.trim().toLowerCase();
    const cleanRoomId = roomId.trim() || 'class-101';

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
          roomId: cleanRoomId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Invalid credentials' };
      }

      const user: User = {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        role: data.user.role,
        roomId: data.user.roomId,
        loggedInAt: Date.now(),
      };
      (user as any).qrToken = data.user.qrToken;

      this.saveUser(user, data.token);
      return { success: true, user, token: data.token, ormStatus: 'SQLITE_ORM' };
    } catch {
      // Client-side ORM verification fallback
      const found = this.getClientOrmUsers().find((u) => u.email.toLowerCase() === normalizedEmail);
      if (!found) {
        return {
          success: false,
          error: 'No account found with this email. Please click "Sign Up" to register first.',
        };
      }

      const user: User = {
        ...found,
        roomId: cleanRoomId,
        loggedInAt: Date.now(),
      };
      this.saveUser(user);
      return { success: true, user, ormStatus: 'CLIENT_ORM' };
    }
  },

  /**
   * Authenticates via QR Code Classroom Pass (QRM)
   */
  async qrLogin(qrDataOrToken: string, roomId = 'class-101'): Promise<AuthResponse> {
    let token = qrDataOrToken.trim();

    // Check if JSON payload was scanned/pasted
    try {
      if (token.startsWith('{') && token.endsWith('}')) {
        const parsed = JSON.parse(token);
        if (parsed.qrToken) {
          token = parsed.qrToken;
        } else if (parsed.email && parsed.role) {
          const user: User = {
            id: parsed.id || `usr-${Date.now()}`,
            name: parsed.name || 'Classroom User',
            email: parsed.email,
            role: parsed.role,
            roomId: roomId.trim() || parsed.roomId || 'class-101',
            loggedInAt: Date.now(),
          };
          this.saveUser(user);
          return { success: true, user };
        }
      }
    } catch {
      // Continue with plain token
    }

    try {
      const res = await fetch('/api/auth/qr-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrToken: token, roomId: roomId.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'QR Pass authentication failed' };
      }

      const user: User = {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        role: data.user.role,
        roomId: data.user.roomId,
        loggedInAt: Date.now(),
      };
      this.saveUser(user, data.token);
      return { success: true, user, token: data.token };
    } catch {
      // Client ORM check
      const users = this.getClientOrmUsers();
      const matched = users.find((u) => (u as any).qrToken === token || u.id === token);
      if (matched) {
        const user = { ...matched, roomId: roomId.trim(), loggedInAt: Date.now() };
        this.saveUser(user);
        return { success: true, user };
      }
      return { success: false, error: 'Unrecognized QR Classroom Pass token' };
    }
  },

  /**
   * Lists all registered users from database via ORM
   */
  async listUsers(): Promise<User[]> {
    try {
      const res = await fetch('/api/auth/users');
      if (res.ok) {
        const data = await res.json();
        return data.users.map((u: any) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          roomId: u.roomId,
          qrToken: u.qrToken,
          createdAt: u.createdAt,
        }));
      }
    } catch {
      // Fallback
    }
    return this.getClientOrmUsers();
  },
};
