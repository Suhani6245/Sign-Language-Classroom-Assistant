import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  MessageSquareWarning,
  MessageSquarePlus,
  Send,
  CheckCircle2,
  AlertCircle,
  Clock,
  History,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import type {
  FeedbackCategory,
  FeedbackComplaint,
  FeedbackSeverity,
  FeedbackStatus,
  FeedbackType,
  User,
} from '../types';
import { feedbackService } from '../services/feedbackService';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  roomId: string;
}

const CATEGORY_OPTIONS: { value: FeedbackCategory; label: string }[] = [
  { value: 'video_meeting', label: 'Meeting Video / Participant Visibility' },
  { value: 'audio_captions', label: 'Audio Broadcast & Live Captions' },
  { value: 'isl_camera', label: 'ISL Gesture Camera / Recognition' },
  { value: 'accessibility_ui', label: 'Accessibility & Screen Responsiveness' },
  { value: 'classroom_conduct', label: 'Classroom / Participant Complaint' },
  { value: 'other', label: 'Other Issue or Suggestion' },
];

const SEVERITY_OPTIONS: { value: FeedbackSeverity; label: string; style: string }[] = [
  { value: 'low', label: 'Low', style: 'border-slate-700 bg-slate-800 text-slate-300' },
  { value: 'medium', label: 'Medium', style: 'border-amber-500/40 bg-amber-500/15 text-amber-300' },
  { value: 'high', label: 'High / Urgent', style: 'border-rose-500/40 bg-rose-500/15 text-rose-300' },
];

const STATUS_BADGE: Record<FeedbackStatus, { label: string; classes: string }> = {
  open: { label: 'Open', classes: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  in_review: { label: 'In Review', classes: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  resolved: { label: 'Resolved', classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
};

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  roomId,
}) => {
  const [activeTab, setActiveTab] = useState<'submit' | 'history'>('submit');
  const [type, setType] = useState<FeedbackType>('complaint');
  const [category, setCategory] = useState<FeedbackCategory>('video_meeting');
  const [severity, setSeverity] = useState<FeedbackSeverity>('medium');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<{ item: FeedbackComplaint; savedRemotely: boolean } | null>(null);

  const [history, setHistory] = useState<FeedbackComplaint[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const items = await feedbackService.list(
        currentUser.role === 'teacher' ? { roomId } : { userId: currentUser.id, roomId }
      );
      setHistory(items);
    } finally {
      setLoadingHistory(false);
    }
  }, [currentUser.id, currentUser.role, roomId]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void feedbackService
      .list(currentUser.role === 'teacher' ? { roomId } : { userId: currentUser.id, roomId })
      .then((items) => {
        if (active) setHistory(items);
      });
    return () => {
      active = false;
    };
  }, [isOpen, currentUser.id, currentUser.role, roomId]);

  const handleClose = useCallback(() => {
    setError(null);
    setSubmittedTicket(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (subject.trim().length < 3) {
      setError('Please enter a short subject (at least 3 characters).');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please describe the complaint or feedback in at least 10 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await feedbackService.submit({
        userId: currentUser.id,
        userName: currentUser.name,
        userEmail: currentUser.email,
        userRole: currentUser.role,
        roomId,
        type,
        category,
        severity: type === 'complaint' ? severity : 'low',
        subject: subject.trim(),
        description: description.trim(),
      });
      setSubmittedTicket(result);
      setSubject('');
      setDescription('');
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: FeedbackStatus) => {
    const updated = await feedbackService.updateStatus(id, nextStatus);
    if (updated) {
      setHistory((prev) => prev.map((item) => (item.id === id ? updated : item)));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Complaint and Feedback Center"
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950/80">
          <div className="flex items-center gap-3 min-w-0">
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center justify-center shrink-0"
            >
              <MessageSquareWarning className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-bold text-white m-0 truncate">
                Complaints & Accessibility Feedback
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 m-0 truncate">
                Room <span className="font-mono text-sky-400">{roomId}</span> • {currentUser.name} ({currentUser.role})
              </p>
            </div>
          </div>

          <button
            type="button"
            id="close-feedback-modal-btn"
            aria-label="Close Feedback and Complaint modal"
            onClick={handleClose}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors border border-slate-700/60 shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Feedback modal views"
          className="px-4 py-2.5 bg-slate-950/50 border-b border-slate-800 flex items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            id="feedback-tab-submit"
            aria-selected={activeTab === 'submit'}
            onClick={() => setActiveTab('submit')}
            className={`flex-1 sm:flex-initial min-h-[40px] flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              activeTab === 'submit'
                ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border-slate-700'
            }`}
          >
            <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
            <span>Submit Report</span>
          </button>

          <button
            type="button"
            role="tab"
            id="feedback-tab-history"
            aria-selected={activeTab === 'history'}
            onClick={() => {
              setActiveTab('history');
              void loadHistory();
            }}
            className={`flex-1 sm:flex-initial min-h-[40px] flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              activeTab === 'history'
                ? 'bg-sky-600 text-white border-sky-500 shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border-slate-700'
            }`}
          >
            <History className="w-4 h-4" aria-hidden="true" />
            <span>
              {currentUser.role === 'teacher' ? 'Room Reports' : 'My Reports'} ({history.length})
            </span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {activeTab === 'submit' ? (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {submittedTicket && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-emerald-300">
                      {submittedTicket.item.type === 'complaint' ? 'Complaint Logged' : 'Feedback Submitted'} ({submittedTicket.item.id})
                    </div>
                    <p className="m-0 mt-0.5 text-emerald-200/90">
                      {submittedTicket.savedRemotely
                        ? 'Your report has been saved to the classroom database and flagged for review.'
                        : 'Saved locally (offline mode). It will remain visible in your report history.'}
                    </p>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {/* Report Type Switch */}
              <div>
                <span className="block text-xs font-semibold text-slate-300 mb-1.5">Report Type</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    id="feedback-type-complaint"
                    onClick={() => setType('complaint')}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all ${
                      type === 'complaint'
                        ? 'bg-rose-600/25 border-rose-500 text-rose-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                    <span>File a Complaint</span>
                  </button>
                  <button
                    type="button"
                    id="feedback-type-general"
                    onClick={() => setType('feedback')}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all ${
                      type === 'feedback'
                        ? 'bg-sky-600/25 border-sky-500 text-sky-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                    <span>General Feedback</span>
                  </button>
                </div>
              </div>

              {/* Category & Severity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="feedback-category-select" className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Issue Category
                  </label>
                  <select
                    id="feedback-category-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                    className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-sky-500"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {type === 'complaint' && (
                  <div>
                    <span className="block text-xs font-semibold text-slate-300 mb-1.5">Urgency / Severity</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {SEVERITY_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setSeverity(opt.value)}
                          className={`min-h-[42px] px-2 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                            severity === opt.value
                              ? `${opt.style} ring-1 ring-white/30`
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Subject */}
              <div>
                <label htmlFor="feedback-subject-input" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Subject / Summary
                </label>
                <input
                  id="feedback-subject-input"
                  type="text"
                  maxLength={120}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={
                    type === 'complaint'
                      ? 'e.g., Student video not visible during meeting / Captions delayed'
                      : 'e.g., Suggestion for larger sign preview controls'
                  }
                  className="w-full min-h-[42px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>

              {/* Description */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="feedback-description-input" className="text-xs font-semibold text-slate-300">
                    Detailed Description
                  </label>
                  <span className="text-[11px] text-slate-500 font-mono">{description.length}/1000</span>
                </div>
                <textarea
                  id="feedback-description-input"
                  rows={4}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what happened, which screen/device you used, and how we can resolve it..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 resize-y"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-400">
                  Submitted as <strong className="text-slate-200">{currentUser.name}</strong> ({currentUser.role})
                </span>

                <button
                  type="submit"
                  id="submit-feedback-btn"
                  disabled={isSubmitting}
                  className="min-h-[44px] flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-lg transition-all"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>{type === 'complaint' ? 'Submit Complaint' : 'Send Feedback'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-3">
              {loadingHistory ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-sky-400" aria-hidden="true" />
                  <span className="text-xs">Loading submitted reports...</span>
                </div>
              ) : history.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <MessageSquareWarning className="w-8 h-8 text-slate-600 mx-auto mb-2" aria-hidden="true" />
                  <p className="text-xs sm:text-sm font-semibold text-slate-300 m-0">No complaints or feedback yet</p>
                  <p className="text-xs text-slate-500 m-0 mt-1">
                    Any issues or suggestions submitted in room <span className="font-mono">{roomId}</span> will appear here.
                  </p>
                </div>
              ) : (
                history.map((item) => {
                  const statusMeta = STATUS_BADGE[item.status] || STATUS_BADGE.open;
                  const categoryLabel =
                    CATEGORY_OPTIONS.find((opt) => opt.value === item.category)?.label || item.category;
                  return (
                    <article
                      key={item.id}
                      className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border ${
                                item.type === 'complaint'
                                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                  : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                              }`}
                            >
                              {item.type}
                            </span>
                            {item.type === 'complaint' && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase bg-slate-800 text-slate-300 border border-slate-700">
                                {item.severity}
                              </span>
                            )}
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${statusMeta.classes}`}>
                              {statusMeta.label}
                            </span>
                          </div>
                          <h3 className="text-xs sm:text-sm font-bold text-white mt-1.5 mb-0 break-words">
                            {item.subject}
                          </h3>
                        </div>

                        <span className="text-[10px] text-slate-500 font-mono flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed m-0 break-words">{item.description}</p>

                      <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-slate-800/80 text-[11px] text-slate-400">
                        <span>
                          {categoryLabel} • By <strong className="text-slate-200">{item.userName}</strong> ({item.userRole})
                        </span>

                        {currentUser.role === 'teacher' && (
                          <div className="flex items-center gap-1.5">
                            <label htmlFor={`status-select-${item.id}`} className="sr-only">
                              Update complaint status
                            </label>
                            <select
                              id={`status-select-${item.id}`}
                              value={item.status}
                              onChange={(e) => handleStatusChange(item.id, e.target.value as FeedbackStatus)}
                              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-sky-500"
                            >
                              <option value="open">Open</option>
                              <option value="in_review">In Review</option>
                              <option value="resolved">Resolved</option>
                            </select>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
