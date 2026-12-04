import React from 'react';
import type { UserRole, User } from '../types';
import { 
  Mic, 
  HandMetal, 
  Volume2, 
  VolumeX, 
  BookOpen, 
  Sparkles, 
  Users,
  LogOut,
  Video,
  VideoOff,
  MessageSquareWarning
} from 'lucide-react';

interface NavbarProps {
  role: UserRole;
  ttsEnabled: boolean;
  setTtsEnabled: (enabled: boolean) => void;
  onOpenGuide: () => void;
  onOpenNotes: () => void;
  onOpenFeedback?: () => void;
  roomId: string;
  currentUser?: User | null;
  onLogout?: () => void;
  isMeetingOpen?: boolean;
  onToggleMeeting?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  role,
  ttsEnabled,
  setTtsEnabled,
  onOpenGuide,
  onOpenNotes,
  onOpenFeedback,
  roomId,
  currentUser,
  onLogout,
  isMeetingOpen,
  onToggleMeeting,
}) => {
  return (
    <header 
      role="banner"
      aria-label="Classroom navigation and accessibility controls"
      className="border-b border-slate-800 bg-slate-900/95 backdrop-blur-md px-3 sm:px-4 py-2.5 sm:py-3 sticky top-0 z-40"
    >
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 lg:gap-3">
        {/* Brand & Room Info */}
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <div className="flex items-center gap-2.5">
            <div 
              aria-hidden="true" 
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 shadow-md shadow-sky-500/20 text-white font-bold text-lg select-none"
            >
              SV
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight text-white">SignVani</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-sky-500/10 text-sky-400 border border-sky-500/20">
                  ISL & Speech
                </span>
              </div>
              <p className="text-xs text-slate-400 m-0 flex items-center gap-1.5">
                <Users className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                <span>Room: <strong className="font-mono text-emerald-400 font-semibold">{roomId}</strong></span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true"></span>
                <span className="text-emerald-400/90 text-[11px]">Live Sync</span>
              </p>
            </div>
          </div>

          {/* Mobile-only Controls */}
          <div className="flex items-center gap-1.5 lg:hidden">
            {onToggleMeeting && (
              <button
                type="button"
                id="mobile-meet-toggle"
                aria-label={isMeetingOpen ? 'Exit Meeting Room' : 'Join Live Meeting Room'}
                onClick={onToggleMeeting}
                className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border transition-colors ${
                  isMeetingOpen
                    ? 'bg-rose-600 text-white border-rose-500 shadow-md'
                    : 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                }`}
              >
                {isMeetingOpen ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
              </button>
            )}

            {onOpenFeedback && (
              <button
                type="button"
                id="mobile-feedback-btn"
                aria-label="Submit complaint or feedback"
                onClick={onOpenFeedback}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-rose-950/60 text-rose-400 border border-slate-700 transition-colors"
                title="Complaint / Feedback"
              >
                <MessageSquareWarning className="w-5 h-5" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              id="mobile-tts-toggle"
              aria-label={ttsEnabled ? 'Mute Sign Vocalization' : 'Enable Sign Vocalization'}
              onClick={() => setTtsEnabled(!ttsEnabled)}
              className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border transition-colors ${
                ttsEnabled
                  ? 'bg-emerald-950/60 text-emerald-400 border-emerald-700/50'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {ttsEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>

            {onLogout && (
              <button
                type="button"
                id="mobile-logout-btn"
                aria-label="Log out of classroom"
                onClick={onLogout}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 border border-slate-700 transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Center: Authoritative User Profile & Role Portal Badge */}
        <div className="flex items-center justify-center gap-2.5 flex-wrap">
          {currentUser && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 shadow-inner">
              <div 
                className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold select-none ${
                  currentUser.role === 'teacher'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                    : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                }`}
                title={`Signed in as ${currentUser.name}`}
              >
                {currentUser.name.trim().slice(0, 2).toUpperCase()}
              </div>
              <div className="flex flex-col text-left">
                <span className="text-xs font-bold text-white leading-tight max-w-[130px] sm:max-w-[180px] truncate">
                  {currentUser.name}
                </span>
                <span className="text-[10px] text-slate-400 flex items-center gap-1 font-mono">
                  {currentUser.email}
                </span>
              </div>
            </div>
          )}

          {/* Dedicated Non-switchable Role Mode Badge */}
          {role === 'teacher' ? (
            <div 
              aria-label="Teacher Audio Broadcast Portal"
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-sky-500/15 text-sky-300 border border-sky-500/30 text-xs font-bold shadow-md shadow-sky-500/5"
            >
              <Mic className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <span>Teacher Portal (Speech Mode)</span>
            </div>
          ) : (
            <div 
              aria-label="Student Indian Sign Language Portal"
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-xs font-bold shadow-md shadow-indigo-500/5"
            >
              <HandMetal className="w-4 h-4 text-indigo-400 shrink-0" aria-hidden="true" />
              <span>Student Portal (ISL Sign Mode)</span>
            </div>
          )}
        </div>

        {/* Right Tools (Live Meet, ISL Guide, Notes, Desktop TTS, Logout) */}
        <div className="flex items-center justify-center lg:justify-end gap-2 flex-wrap">
          {/* Live Meeting Room Trigger */}
          {onToggleMeeting && (
            <button
              type="button"
              id="nav-meeting-room-btn"
              aria-label={isMeetingOpen ? 'Exit Meeting Room' : 'Start or Join Live Meeting Room'}
              onClick={onToggleMeeting}
              className={`min-h-[44px] flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold shadow-md transition-all border ${
                isMeetingOpen
                  ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-500 shadow-rose-600/20'
                  : 'bg-gradient-to-r from-emerald-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 text-white border-emerald-400/40 shadow-emerald-600/20'
              }`}
            >
              {isMeetingOpen ? (
                <>
                  <VideoOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Exit Meet</span>
                </>
              ) : (
                <>
                  <Video className="w-4 h-4 shrink-0 animate-pulse text-emerald-200" aria-hidden="true" />
                  <span>Live Meet</span>
                </>
              )}
            </button>
          )}

          {/* ISL Guide Trigger */}
          <button
            type="button"
            id="nav-isl-guide-btn"
            aria-label="Open Indian Sign Language Reference Guide"
            onClick={onOpenGuide}
            className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
          >
            <BookOpen className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>ISL Guide</span>
          </button>

          {/* AI Notes Trigger */}
          <button
            type="button"
            id="nav-ai-notes-btn"
            aria-label="Open AI Lecture Copilot Study Notes"
            onClick={onOpenNotes}
            className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-950/60 hover:bg-indigo-900/60 text-indigo-300 text-xs font-semibold border border-indigo-700/50 transition-colors"
          >
            <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" aria-hidden="true" />
            <span>AI Notes</span>
          </button>

          {/* Complaint & Feedback Trigger */}
          {onOpenFeedback && (
            <button
              type="button"
              id="nav-feedback-btn"
              aria-label="Open Complaint and Feedback Center"
              onClick={onOpenFeedback}
              className="hidden lg:flex min-h-[44px] items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/60 text-slate-200 hover:text-rose-200 text-xs font-semibold border border-slate-700 hover:border-rose-700/60 transition-colors"
            >
              <MessageSquareWarning className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
              <span>Complaint</span>
            </button>
          )}

          {/* Desktop TTS Toggle */}
          <button
            type="button"
            id="desktop-tts-toggle"
            aria-label={ttsEnabled ? 'Mute Sign Vocalization' : 'Enable Sign Vocalization'}
            onClick={() => setTtsEnabled(!ttsEnabled)}
            className={`hidden lg:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition-colors ${
              ttsEnabled
                ? 'bg-emerald-950/60 text-emerald-400 border-emerald-700/50'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
            title={ttsEnabled ? 'Sign-to-Speech Vocalization Enabled' : 'Sign-to-Speech Vocalization Muted'}
          >
            {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Logout Button */}
          {onLogout && (
            <button
              type="button"
              id="nav-logout-btn"
              aria-label="Log out of classroom"
              onClick={onLogout}
              className="hidden lg:flex min-h-[44px] items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/60 hover:text-rose-400 text-slate-300 text-xs font-semibold border border-slate-700 hover:border-rose-800/60 transition-colors"
              title="Sign Out of Classroom"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Logout</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
