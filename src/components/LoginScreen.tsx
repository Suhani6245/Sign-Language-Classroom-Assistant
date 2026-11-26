import React, { useState } from 'react';
import { 
  Mic, 
  HandMetal, 
  Lock, 
  Mail, 
  User as UserIcon, 
  DoorOpen, 
  Sparkles, 
  Eye, 
  EyeOff, 
  ArrowRight,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import type { User, UserRole } from '../types';
import { authService, DEMO_TEACHER, DEMO_STUDENT } from '../services/authService';

interface LoginScreenProps {
  onLogin: (user: User) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roomId, setRoomId] = useState('class-101');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(selectedRole === 'teacher' ? 'Please enter your Teacher name / title' : 'Please enter your Student name');
      return;
    }

    if (!roomId.trim()) {
      setError('Please provide a Classroom Room ID (e.g. class-101)');
      return;
    }

    const user = authService.login(
      trimmedName,
      email || `${trimmedName.toLowerCase().replace(/\s+/g, '.')}@signvani.edu`,
      selectedRole,
      roomId.trim()
    );
    onLogin(user);
  };

  const handleQuickLogin = (demoUser: User) => {
    authService.saveUser(demoUser);
    onLogin(demoUser);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 selection:bg-sky-500 selection:text-white">
      {/* Background glow accents */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md flex flex-col gap-6">
        {/* Brand Header */}
        <div className="text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 shadow-xl shadow-sky-500/20 text-white font-extrabold text-2xl flex items-center justify-center mb-3 border border-sky-400/30">
            SV
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-1">
            SignVani Classroom
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-xs m-0">
            Bi-Directional Indian Sign Language (ISL) & Real-Time Classroom Captions
          </p>
        </div>

        {/* Role Selector Tabs */}
        <div 
          role="radiogroup" 
          aria-label="Select classroom sign-in role"
          className="grid grid-cols-2 gap-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-800"
        >
          <button
            type="button"
            role="radio"
            id="login-role-student-btn"
            aria-checked={selectedRole === 'student'}
            onClick={() => {
              setSelectedRole('student');
              setError(null);
            }}
            className={`min-h-[48px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all border ${
              selectedRole === 'student'
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800 border-transparent'
            }`}
          >
            <HandMetal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Student (ISL)</span>
          </button>

          <button
            type="button"
            role="radio"
            id="login-role-teacher-btn"
            aria-checked={selectedRole === 'teacher'}
            onClick={() => {
              setSelectedRole('teacher');
              setError(null);
            }}
            className={`min-h-[48px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all border ${
              selectedRole === 'teacher'
                ? 'bg-sky-500 text-white border-sky-400 shadow-lg shadow-sky-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800 border-transparent'
            }`}
          >
            <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Teacher (Speech)</span>
          </button>
        </div>

        {/* Login Card */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-7 shadow-2xl backdrop-blur-md flex flex-col gap-5">
          <div className="flex items-center gap-2 pb-1 border-b border-slate-800/80">
            {selectedRole === 'teacher' ? (
              <>
                <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/30 flex items-center justify-center shrink-0">
                  <Mic className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white m-0">Teacher Portal Sign-In</h2>
                  <p className="text-[11px] text-slate-400 m-0">Microphone broadcast & live classroom monitor</p>
                </div>
              </>
            ) : (
              <>
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0">
                  <HandMetal className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white m-0">Student Portal Sign-In</h2>
                  <p className="text-[11px] text-slate-400 m-0">ISL gesture camera & live speech captions</p>
                </div>
              </>
            )}
          </div>

          {error && (
            <div 
              role="alert" 
              className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Full Name */}
            <div>
              <label htmlFor="login-name-input" className="block text-xs font-semibold text-slate-300 mb-1.5">
                {selectedRole === 'teacher' ? 'Teacher / Professor Name' : 'Student Name'}
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={selectedRole === 'teacher' ? 'e.g. Prof. Sharma' : 'e.g. Priya'}
                  className="w-full min-h-[46px] bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                />
              </div>
            </div>

            {/* Email / ID */}
            <div>
              <label htmlFor="login-email-input" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Academic Email or User ID <span className="text-slate-500 font-normal">(optional)</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={selectedRole === 'teacher' ? 'sharma@signvani.edu' : 'priya@signvani.edu'}
                  className="w-full min-h-[46px] bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label htmlFor="login-password-input" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Classroom PIN / Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter classroom PIN or password"
                  className="w-full min-h-[46px] bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-10 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                />
                <button
                  type="button"
                  id="toggle-password-visibility-btn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 rounded-lg"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Room ID */}
            <div>
              <label htmlFor="login-room-input" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Classroom Room ID
              </label>
              <div className="relative">
                <DoorOpen className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-room-input"
                  type="text"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  placeholder="e.g. class-101"
                  className="w-full min-h-[46px] bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 font-mono"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              id="submit-login-btn"
              aria-label={`Enter classroom as ${selectedRole === 'teacher' ? 'Teacher' : 'Student'}`}
              className={`w-full min-h-[48px] mt-2 flex items-center justify-center gap-2 rounded-xl text-white font-bold text-sm shadow-xl transition-all border ${
                selectedRole === 'teacher'
                  ? 'bg-sky-500 hover:bg-sky-400 border-sky-400 shadow-sky-500/25'
                  : 'bg-indigo-600 hover:bg-indigo-500 border-indigo-500 shadow-indigo-600/25'
              }`}
            >
              <span>Enter Classroom as {selectedRole === 'teacher' ? 'Teacher' : 'Student'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* 1-Click Demo Accounts */}
          <div className="pt-3 border-t border-slate-800 flex flex-col gap-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Or Quick 1-Click Demo Access</span>
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                id="demo-teacher-login-btn"
                aria-label="Instant Demo Sign-in as Teacher"
                onClick={() => handleQuickLogin(DEMO_TEACHER)}
                className="min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Mic className="w-3.5 h-3.5 text-sky-400" />
                  <span>Prof. Sharma</span>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">Teacher</span>
              </button>

              <button
                type="button"
                id="demo-student-login-btn"
                aria-label="Instant Demo Sign-in as Student"
                onClick={() => handleQuickLogin(DEMO_STUDENT)}
                className="min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <HandMetal className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Priya</span>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">Student</span>
              </button>
            </div>
          </div>
        </div>

        {/* Security & Accessibility Notes */}
        <div className="flex items-center justify-center gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>On-Device Privacy</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-sky-400" />
            <span>WCAG Accessible</span>
          </div>
        </div>
      </div>
    </div>
  );
};
