import type { User, UserRole } from '../types';

const STORAGE_KEY = 'signvani_authenticated_user';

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
   * Retrieves the current authenticated user from localStorage, if available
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
   * Persists the user session into localStorage
   */
  saveUser(user: User): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    } catch {
      // Ignored if storage is blocked
    }
  },

  /**
   * Clears the user session on logout
   */
  clearUser(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignored
    }
  },

  /**
   * Creates and stores a session for teacher or student
   */
  login(name: string, email: string, role: UserRole, roomId = 'class-101'): User {
    const user: User = {
      id: `usr-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      name: name.trim() || (role === 'teacher' ? 'Teacher' : 'Student'),
      email: email.trim().toLowerCase() || `${role}@signvani.edu`,
      role,
      roomId: roomId.trim() || 'class-101',
      loggedInAt: Date.now(),
    };
    this.saveUser(user);
    return user;
  },
};
