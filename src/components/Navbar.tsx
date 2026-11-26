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
  LogOut
} from 'lucide-react';

interface NavbarProps {
  role: UserRole;
  setRole: (r: UserRole) => void;
  ttsEnabled: boolean;
  setTtsEnabled: (enabled: boolean) => void;
  onOpenGuide: () => void;
  onOpenNotes: () => void;
  roomId: string;
  currentUser?: User | null;
  onLogout?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  role,
  setRole,
  ttsEnabled,
  setTtsEnabled,
  onOpenGuide,
  onOpenNotes,
  roomId,
  currentUser,
  onLogout,
}) => {
  return (
    <header 
      role="banner"
      aria-label="Classroom navigation and accessibility controls"
      className="border-b border-slate-800 bg-slate-900/95 backdrop-blur-md px-3 sm:px-4 py-3 sticky top-0 z-40"
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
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

          {/* Mobile-only Controls (TTS & Logout) */}
          <div className="flex items-center gap-1.5 sm:hidden">
            <button
              type="button"
              id="mobile-tts-toggle"
              aria-label={ttsEnabled ? 'Mute Sign Vocalization' : 'Enable Sign Vocalization'}
              onClick={() => setTtsEnabled(!ttsEnabled)}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors ${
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
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 border border-slate-700 transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Center: Role Switcher & User Profile Pill */}
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {currentUser && (
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800">
              <div 
                className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold select-none ${
                  currentUser.role === 'teacher'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                    : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                }`}
                title={`Signed in as ${currentUser.name} (${currentUser.role})`}
              >
                {currentUser.name.trim().slice(0, 2).toUpperCase()}
              </div>
              <div className="flex flex-col text-left">
                <span className="text-xs font-bold text-white leading-tight max-w-[120px] sm:max-w-[160px] truncate">
                  {currentUser.name}
                </span>
                <span className="text-[10px] text-slate-400 capitalize flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${currentUser.role === 'teacher' ? 'bg-sky-400' : 'bg-indigo-400'}`} />
                  <span>{currentUser.role}</span>
                </span>
              </div>
            </div>
          )}

          {/* Role Switcher */}
          <div 
            role="radiogroup" 
            aria-label="User classroom role"
            className="flex items-center bg-slate-950/90 p-1 rounded-xl border border-slate-800 shadow-inner"
          >
            <button
              type="button"
              id="role-teacher-btn"
              role="radio"
              aria-checked={role === 'teacher'}
              aria-label="Switch to Teacher Speech Mode"
              onClick={() => setRole('teacher')}
              className={`flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all border ${
                role === 'teacher'
                  ? 'bg-sky-500 text-white border-sky-400 shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60 border-transparent'
              }`}
            >
              <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Teacher</span>
            </button>
            <button
              type="button"
              id="role-student-btn"
              role="radio"
              aria-checked={role === 'student'}
              aria-label="Switch to Student Sign Language and Captions Mode"
              onClick={() => setRole('student')}
              className={`flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all border ${
                role === 'student'
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60 border-transparent'
              }`}
            >
              <HandMetal className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Student (ISL)</span>
            </button>
          </div>
        </div>

        {/* Right Tools (ISL Guide, Notes, Desktop TTS, Logout) */}
        <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
          {/* ISL Guide Trigger */}
          <button
            type="button"
            id="nav-isl-guide-btn"
            aria-label="Open Indian Sign Language Reference Guide"
            onClick={onOpenGuide}
            className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
          >
            <BookOpen className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">ISL Guide</span>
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
            <span className="hidden md:inline">AI Notes</span>
          </button>

          {/* Desktop TTS Toggle */}
          <button
            type="button"
            id="desktop-tts-toggle"
            aria-label={ttsEnabled ? 'Mute Sign Vocalization' : 'Enable Sign Vocalization'}
            onClick={() => setTtsEnabled(!ttsEnabled)}
            className={`hidden sm:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition-colors ${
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
              className="hidden sm:flex min-h-[44px] items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/60 hover:text-rose-400 text-slate-300 text-xs font-semibold border border-slate-700 hover:border-rose-800/60 transition-colors"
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
