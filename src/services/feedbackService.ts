import type {
  FeedbackCategory,
  FeedbackComplaint,
  FeedbackSeverity,
  FeedbackStatus,
  FeedbackType,
  UserRole,
} from '../types';

const LOCAL_FEEDBACK_KEY = 'signvani_feedback_complaints';

export interface SubmitFeedbackInput {
  userId?: string;
  userName: string;
  userEmail?: string;
  userRole: UserRole;
  roomId: string;
  type: FeedbackType;
  category: FeedbackCategory;
  severity: FeedbackSeverity;
  subject: string;
  description: string;
}

function readLocalFeedback(): FeedbackComplaint[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_FEEDBACK_KEY);
    return raw ? (JSON.parse(raw) as FeedbackComplaint[]) : [];
  } catch {
    return [];
  }
}

function writeLocalFeedback(items: FeedbackComplaint[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_FEEDBACK_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // Ignore storage quota errors
  }
}

export const feedbackService = {
  async submit(input: SubmitFeedbackInput): Promise<{ item: FeedbackComplaint; savedRemotely: boolean }> {
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit complaint or feedback.');
      }

      const item = data.item as FeedbackComplaint;
      const existing = readLocalFeedback().filter((entry) => entry.id !== item.id);
      writeLocalFeedback([item, ...existing]);
      return { item, savedRemotely: true };
    } catch (err) {
      // Fallback to local storage only if network/server is unreachable,
      // rethrowing validation errors from the server.
      if (err instanceof TypeError) {
        const localItem: FeedbackComplaint = {
          id: `fb-local-${Date.now()}`,
          ...input,
          status: 'open',
          createdAt: Date.now(),
        };
        writeLocalFeedback([localItem, ...readLocalFeedback()]);
        return { item: localItem, savedRemotely: false };
      }
      throw err;
    }
  },

  async list(filters?: { roomId?: string; userId?: string }): Promise<FeedbackComplaint[]> {
    try {
      const params = new URLSearchParams();
      if (filters?.roomId) params.set('roomId', filters.roomId);
      if (filters?.userId) params.set('userId', filters.userId);
      const query = params.toString();
      const res = await fetch(`/api/feedback${query ? `?${query}` : ''}`);
      if (!res.ok) throw new Error('Failed to load feedback');
      const data = await res.json();
      const items = (data.items || []) as FeedbackComplaint[];
      return items;
    } catch {
      const local = readLocalFeedback();
      return local.filter((item) => {
        if (filters?.roomId && item.roomId !== filters.roomId) return false;
        if (filters?.userId && item.userId !== filters.userId) return false;
        return true;
      });
    }
  },

  async updateStatus(id: string, status: FeedbackStatus): Promise<FeedbackComplaint | null> {
    try {
      const res = await fetch(`/api/feedback/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      return (data.item as FeedbackComplaint) || null;
    } catch {
      const local = readLocalFeedback();
      const updated = local.map((item) => (item.id === id ? { ...item, status } : item));
      writeLocalFeedback(updated);
      return updated.find((item) => item.id === id) || null;
    }
  },
};
