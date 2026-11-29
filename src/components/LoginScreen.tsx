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
  CheckCircle2,
  Database,
  QrCode,
  Download,
  KeyRound,
  Loader2,
  Check
} from 'lucide-react';
import type { User, UserRole } from '../types';
import { authService, DEMO_TEACHER, DEMO_STUDENT } from '../services/authService';
import { downloadQrClassroomPass, generateQrSvgString } from '../services/qrService';

interface LoginScreenProps {
  onLogin: (user: User) => void;
}

type AuthMode = 'login' | 'signup' | 'qr';

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [roomId, setRoomId] = useState(() =>
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('room') || 'class-101'
      : 'class-101'
  );
  const [qrInput, setQrInput] = useState('');

  // UI state
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [savedUserForPass, setSavedUserForPass] = useState<User | null>(null);

  // Handle Sign In (Login)
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your registered email address');
      return;
    }
    if (!password) {
      setError('Please enter your password');
      return;
    }

    setIsLoading(true);
    try {
      const res = await authService.login(cleanEmail, password, roomId.trim() || 'class-101');
      if (res.success && res.user) {
        setSavedUserForPass(res.user);
        setSuccessMessage('Authenticated successfully via SQLite ORM!');
        setTimeout(() => {
          onLogin(res.user!);
        }, 600);
      } else {
        setError(res.error || 'Authentication failed. Please verify your credentials or register.');
      }
    } catch (err: any) {
      setError(err.message || 'Server error occurred during login');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Registration (Sign Up)
  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const cleanName = name.trim();
    const cleanEmail = email.trim();

    if (!cleanName) {
      setError(selectedRole === 'teacher' ? 'Please enter your Teacher / Professor name' : 'Please enter your Student name');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please provide a valid email address');
      return;
    }
    if (password.length < 5) {
      setError('Password must be at least 5 characters');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      const res = await authService.signup(
        cleanName,
        cleanEmail,
        password,
        selectedRole,
        roomId.trim() || 'class-101'
      );

      if (res.success && res.user) {
        setSavedUserForPass(res.user);
        setSuccessMessage('Account registered and saved into database using SQLite ORM!');
        setTimeout(() => {
          onLogin(res.user!);
        }, 800);
      } else {
        setError(res.error || 'Registration failed');
      }
    } catch (err: any) {
      setError(err.message || 'Server error during account creation');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle QRM QR Code / Pass Login
  const handleQrLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const cleanToken = qrInput.trim();
    if (!cleanToken) {
      setError('Please paste or scan your QR Classroom Pass token or JSON payload');
      return;
    }

    setIsLoading(true);
    try {
      const res = await authService.qrLogin(cleanToken, roomId.trim() || 'class-101');
      if (res.success && res.user) {
        setSuccessMessage('QR Classroom Pass verified successfully via QRM!');
        setTimeout(() => {
          onLogin(res.user!);
        }, 600);
      } else {
        setError(res.error || 'Invalid or unrecognized QR Classroom Pass');
      }
    } catch (err: any) {
      setError(err.message || 'QR verification failed');
    } finally {
      setIsLoading(false);
    }
  };

  // 1-Click Quick Demo Sign In
  const handleQuickDemo = async (demoUser: User) => {
    setIsLoading(true);
    try {
      // Check ORM login or fallback
      const res = await authService.login(
        demoUser.email,
        demoUser.role === 'teacher' ? 'teacher123' : 'student123',
        roomId.trim() || demoUser.roomId
      );
      if (res.success && res.user) {
        onLogin(res.user);
      } else {
        const roomUser = { ...demoUser, roomId: roomId.trim() || demoUser.roomId };
        authService.saveUser(roomUser);
        onLogin(roomUser);
      }
    } catch {
      const roomUser = { ...demoUser, roomId: roomId.trim() || demoUser.roomId };
      authService.saveUser(roomUser);
      onLogin(roomUser);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-3 sm:p-5 selection:bg-sky-500 selection:text-white">
      {/* Background glow accents */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md flex flex-col gap-5">
        {/* Brand Header */}
        <div className="text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 shadow-xl shadow-sky-500/20 text-white font-extrabold text-2xl flex items-center justify-center mb-2.5 border border-sky-400/30">
            SV
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-0.5">
            SignVani Classroom
          </h1>
          <p className="text-xs text-slate-400 max-w-xs m-0">
            Inclusive ISL & Speech Platform with SQLite ORM Authentication
          </p>

          {/* Database & QRM Badge */}
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[11px] px-2.5 py-0.5 rounded-full font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
              <Database className="w-3 h-3 text-emerald-400" />
              <span>SQLite ORM Active</span>
            </span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30 flex items-center gap-1.5">
              <QrCode className="w-3 h-3 text-sky-400" />
              <span>QRM Pass Enabled</span>
            </span>
          </div>
        </div>

        {/* 1. Main Navigation Modes (Login vs Sign Up vs QR Pass) */}
        <div 
          role="tablist" 
          aria-label="Authentication mode selection"
          className="grid grid-cols-3 gap-1.5 bg-slate-900 p-1.5 rounded-2xl border border-slate-800"
        >
          <button
            type="button"
            role="tab"
            id="tab-login-mode"
            aria-selected={authMode === 'login'}
            onClick={() => {
              setAuthMode('login');
              setError(null);
              setSuccessMessage(null);
            }}
            className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl font-bold text-xs sm:text-sm transition-all border ${
              authMode === 'login'
                ? 'bg-sky-500 text-white border-sky-400 shadow-md shadow-sky-500/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800 border-transparent'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span>Sign In</span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-signup-mode"
            aria-selected={authMode === 'signup'}
            onClick={() => {
              setAuthMode('signup');
              setError(null);
              setSuccessMessage(null);
            }}
            className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl font-bold text-xs sm:text-sm transition-all border ${
              authMode === 'signup'
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800 border-transparent'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Sign Up</span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-qr-mode"
            aria-selected={authMode === 'qr'}
            onClick={() => {
              setAuthMode('qr');
              setError(null);
              setSuccessMessage(null);
            }}
            className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl font-bold text-xs sm:text-sm transition-all border ${
              authMode === 'qr'
                ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800 border-transparent'
            }`}
          >
            <QrCode className="w-3.5 h-3.5 shrink-0" />
            <span>QRM Pass</span>
          </button>
        </div>

        {/* 2. Main Auth Card */}
        <div className="bg-slate-900/95 border border-slate-800 rounded-3xl p-5 sm:p-7 shadow-2xl backdrop-blur-md flex flex-col gap-4">
          {/* Role Selector Tabs (Visible in Sign In and Sign Up modes) */}
          {authMode !== 'qr' && (
            <div 
              role="radiogroup" 
              aria-label="Select classroom user role"
              className="grid grid-cols-2 gap-2 bg-slate-950 p-1.5 rounded-xl border border-slate-800"
            >
              <button
                type="button"
                role="radio"
                id="role-student-select-btn"
                aria-checked={selectedRole === 'student'}
                onClick={() => setSelectedRole('student')}
                className={`min-h-[40px] flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg font-bold text-xs transition-all border ${
                  selectedRole === 'student'
                    ? 'bg-indigo-600/90 text-white border-indigo-500 shadow-sm'
                    : 'text-slate-400 hover:text-white border-transparent'
                }`}
              >
                <HandMetal className="w-3.5 h-3.5" />
                <span>Student (ISL Sign)</span>
              </button>

              <button
                type="button"
                role="radio"
                id="role-teacher-select-btn"
                aria-checked={selectedRole === 'teacher'}
                onClick={() => setSelectedRole('teacher')}
                className={`min-h-[40px] flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg font-bold text-xs transition-all border ${
                  selectedRole === 'teacher'
                    ? 'bg-sky-500/90 text-white border-sky-400 shadow-sm'
                    : 'text-slate-400 hover:text-white border-transparent'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Teacher (Speech)</span>
              </button>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div 
              role="alert" 
              className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Success Banner */}
          {successMessage && (
            <div 
              role="status" 
              className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2"
            >
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* ===================================== */}
          {/* A. SIGN IN / LOGIN FORM */}
          {/* ===================================== */}
          {authMode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="flex flex-col gap-3.5">
              <div>
                <label htmlFor="login-email-input" className="block text-xs font-semibold text-slate-300 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={selectedRole === 'teacher' ? 'sharma@signvani.edu' : 'priya@signvani.edu'}
                    required
                    className="w-full min-h-[46px] bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password-input" className="block text-xs font-semibold text-slate-300 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password-input"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your account password"
                    required
                    className="w-full min-h-[46px] bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-10 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                  />
                  <button
                    type="button"
                    id="toggle-login-pwd-btn"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 rounded-lg"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="login-room-input" className="block text-xs font-semibold text-slate-300 mb-1">
                  Classroom Room ID
                </label>
                <div className="relative">
                  <DoorOpen className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-room-input"
                    type="text"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    placeholder="class-101"
                    className="w-full min-h-[46px] bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                id="submit-login-btn"
                disabled={isLoading}
                className="w-full min-h-[48px] mt-1.5 flex items-center justify-center gap-2 rounded-xl text-white font-bold text-sm bg-sky-500 hover:bg-sky-400 border border-sky-400 shadow-lg shadow-sky-500/25 transition-all disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying with ORM...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Classroom</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="text-center mt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setError(null);
                  }}
                  className="text-xs text-slate-400 hover:text-sky-300 transition-colors"
                >
                  Don&apos;t have an account yet? <strong className="text-sky-400 underline">Sign Up here</strong>
                </button>
              </div>
            </form>
          )}

          {/* ===================================== */}
          {/* B. SIGN UP / REGISTER FORM */}
          {/* ===================================== */}
          {authMode === 'signup' && (
            <form onSubmit={handleSignupSubmit} className="flex flex-col gap-3">
              <div>
                <label htmlFor="signup-name-input" className="block text-xs font-semibold text-slate-300 mb-1">
                  Full Name ({selectedRole === 'teacher' ? 'Teacher / Professor' : 'Student'})
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="signup-name-input"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={selectedRole === 'teacher' ? 'e.g. Prof. Arvind Kumar' : 'e.g. Rahul Verma'}
                    required
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3 py-1.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="signup-email-input" className="block text-xs font-semibold text-slate-300 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="signup-email-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@signvani.edu"
                    required
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3 py-1.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="signup-password-input" className="block text-xs font-semibold text-slate-300 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="signup-password-input"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 5 chars"
                      required
                      className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-2 py-1.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-confirm-pwd-input" className="block text-xs font-semibold text-slate-300 mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="signup-confirm-pwd-input"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      required
                      className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-2 py-1.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="signup-room-input" className="block text-xs font-semibold text-slate-300 mb-1">
                  Default Room ID
                </label>
                <div className="relative">
                  <DoorOpen className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="signup-room-input"
                    type="text"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    placeholder="class-101"
                    className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3 py-1.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center gap-2 text-[11px] text-slate-400">
                <Database className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Login info will be saved securely into SQLite database using our typed ORM model.</span>
              </div>

              <button
                type="submit"
                id="submit-signup-btn"
                disabled={isLoading}
                className="w-full min-h-[48px] mt-1 flex items-center justify-center gap-2 rounded-xl text-white font-bold text-sm bg-indigo-600 hover:bg-indigo-500 border border-indigo-500 shadow-lg shadow-indigo-600/25 transition-all disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving with ORM...</span>
                  </>
                ) : (
                  <>
                    <span>Create Account (Save with ORM)</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="text-center mt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setError(null);
                  }}
                  className="text-xs text-slate-400 hover:text-indigo-300 transition-colors"
                >
                  Already have an account? <strong className="text-indigo-400 underline">Sign In here</strong>
                </button>
              </div>
            </form>
          )}

          {/* ===================================== */}
          {/* C. QRM PASS / QR CODE LOGIN */}
          {/* ===================================== */}
          {authMode === 'qr' && (
            <form onSubmit={handleQrLoginSubmit} className="flex flex-col gap-3.5">
              <div className="text-center p-3 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center">
                <div 
                  className="w-28 h-28 my-1 flex items-center justify-center"
                  dangerouslySetInnerHTML={{
                    __html: generateQrSvgString(qrInput || 'sv_qrm_preview_sample_classroom_token', 110),
                  }}
                />
                <span className="text-xs font-bold text-white mt-1">Classroom QRM Scanner</span>
                <span className="text-[11px] text-slate-400">Paste your digital QR pass token or JSON payload</span>
              </div>

              <div>
                <label htmlFor="qr-token-input" className="block text-xs font-semibold text-slate-300 mb-1">
                  QR Classroom Pass Token / Payload
                </label>
                <textarea
                  id="qr-token-input"
                  rows={3}
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Paste QR Pass token (e.g. sv_qrm_... or JSON payload)"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <button
                type="submit"
                id="submit-qr-login-btn"
                disabled={isLoading}
                className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl text-white font-bold text-sm bg-emerald-600 hover:bg-emerald-500 border border-emerald-500 shadow-lg shadow-emerald-600/25 transition-all disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying QRM...</span>
                  </>
                ) : (
                  <>
                    <QrCode className="w-4 h-4" />
                    <span>Authenticate via QRM Pass</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Download Digital QRM Pass Button (if user is identified) */}
          {savedUserForPass && (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-sky-400" />
                <span className="text-xs font-bold text-white">Save Your QRM Pass</span>
              </div>
              <button
                type="button"
                id="download-my-qrm-pass-btn"
                onClick={() => downloadQrClassroomPass(savedUserForPass)}
                className="min-h-[36px] flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-all shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Pass</span>
              </button>
            </div>
          )}

          {/* 3. Pre-Seeded Instant Demo Logins (1-Click) */}
          <div className="pt-3 border-t border-slate-800 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Instant 1-Click Demo Accounts</span>
              </span>
              <span className="text-[10px] text-emerald-400 font-mono">ORM Seeded</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                id="demo-teacher-login-btn"
                aria-label="Instant Sign-in as Demo Teacher"
                onClick={() => handleQuickDemo(DEMO_TEACHER)}
                className="min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Mic className="w-3.5 h-3.5 text-sky-400" />
                  <span>Prof. Sharma</span>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono">Teacher</span>
              </button>

              <button
                type="button"
                id="demo-student-login-btn"
                aria-label="Instant Sign-in as Demo Student"
                onClick={() => handleQuickDemo(DEMO_STUDENT)}
                className="min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <HandMetal className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Priya</span>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono">Student</span>
              </button>
            </div>
          </div>
        </div>

        {/* Security & Architecture Indicators */}
        <div className="flex items-center justify-center gap-4 text-xs text-slate-400 flex-wrap">
          <div className="flex items-center gap-1.5">
            <Database className="w-4 h-4 text-emerald-400" />
            <span>SQLite ORM Layer</span>
          </div>
          <div className="flex items-center gap-1.5">
            <QrCode className="w-4 h-4 text-sky-400" />
            <span>QRM Digital Pass</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
            <span>Cryptographic Salt Hash</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-cyan-400" />
            <span>WCAG Accessible</span>
          </div>
        </div>
      </div>
    </div>
  );
};
