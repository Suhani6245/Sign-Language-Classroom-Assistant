import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { TeacherPanel } from './components/TeacherPanel';
import { StudentPanel } from './components/StudentPanel';
import { SignCamera } from './components/SignCamera';
import { ISLGuideModal } from './components/ISLGuideModal';
import { LectureNotes } from './components/LectureNotes';
import { LoginScreen } from './components/LoginScreen';
import { MeetingRoom } from './components/MeetingRoom';
import { FeedbackModal } from './components/FeedbackModal';
import { speechService } from './services/speechRecognition';
import { socketClient } from './services/socketClient';
import { cleanStaleIndexedDBCaches } from './services/cacheCleaner';
import { authService } from './services/authService';
import type { 
  CaptionEntry, 
  UserRole, 
  ISLGesture,
  User
} from './types';
import { Sparkles, MessageSquare, HandMetal, MessageCircle, Video } from 'lucide-react';

export const App: React.FC = () => {
  // Authentication session state
  const [currentUser, setCurrentUser] = useState<User | null>(() => authService.getStoredUser());

  const [role, setRole] = useState<UserRole>(() => currentUser?.role || 'student');
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [teacherName, setTeacherName] = useState(() => 
    currentUser?.role === 'teacher' ? currentUser.name : 'Prof. Sharma'
  );
  const [studentName, setStudentName] = useState(() => 
    currentUser?.role === 'student' ? currentUser.name : ''
  );
  const [roomId, setRoomId] = useState(() => {
    const invitedRoom = typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('room')
      : null;
    return invitedRoom || currentUser?.roomId || 'class-101';
  });

  // Meeting Room view state
  const [isMeetingOpen, setIsMeetingOpen] = useState(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('meeting') === '1'
  );

  // Mobile view tab: 'captions' | 'camera'
  const [mobileTab, setMobileTab] = useState<'captions' | 'camera'>('captions');

  const [captions, setCaptions] = useState<CaptionEntry[]>([]);
  const [interimCaption, setInterimCaption] = useState<CaptionEntry | null>(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

  // Clean stale IndexedDB and cache on mount to optimize loading performance
  useEffect(() => {
    cleanStaleIndexedDBCaches();
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const params = new URLSearchParams(window.location.search);
    const activeRoom = params.get('room') || currentUser.roomId || 'class-101';
    socketClient.setRoom(activeRoom);
  }, [currentUser]);

  // Real-time synchronization subscription
  useEffect(() => {
    const unsubscribe = socketClient.onMessage((msg) => {
      if (msg.type === 'NEW_CAPTION') {
        setCaptions((prev) => {
          if (prev.some((c) => c.id === msg.caption.id)) return prev;
          return [...prev, msg.caption];
        });
        setInterimCaption(null);
      } else if (msg.type === 'UPDATE_INTERIM_CAPTION') {
        setInterimCaption(msg.caption);
      } else if (msg.type === 'CLEAR_CAPTIONS') {
        setCaptions([]);
        setInterimCaption(null);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Handle successful login
  const handleLogin = (user: User) => {
    setCurrentUser(user);
    setRole(user.role);
    if (user.role === 'teacher') {
      setTeacherName(user.name);
    } else {
      setStudentName(user.name);
    }
    const activeRoom = new URLSearchParams(window.location.search).get('room') || user.roomId || 'class-101';
    setRoomId(activeRoom);
    socketClient.setRoom(activeRoom);
    setCaptions([]);
    setInterimCaption(null);
    socketClient.send({ type: 'CLEAR_CAPTIONS', roomId: activeRoom });
    setIsMeetingOpen(new URLSearchParams(window.location.search).get('meeting') === '1');
  };

  // Handle logout
  const handleLogout = () => {
    speechService.stop();
    authService.clearUser();
    setCurrentUser(null);
    setIsMeetingOpen(false);
    setCaptions([]);
    setInterimCaption(null);
  };

  // Broadcast new caption
  const handleNewCaption = (caption: CaptionEntry) => {
    setCaptions((prev) => {
      if (prev.some((c) => c.id === caption.id)) return prev;
      return [...prev, caption];
    });
    socketClient.send({
      type: 'NEW_CAPTION',
      caption,
    });
  };

  // Clear captions
  const handleClearCaptions = () => {
    setCaptions([]);
    setInterimCaption(null);
    socketClient.send({
      type: 'CLEAR_CAPTIONS',
      roomId,
    });
  };

  // Seed sample classroom interaction for demo
  const loadDemoData = () => {
    const activeTeacher = role === 'teacher' ? teacherName : 'Prof. Sharma';
    const activeStudent = role === 'student' ? studentName : 'Student';

    const demoCaptions: CaptionEntry[] = [
      {
        id: 'c1',
        sender: activeTeacher,
        role: 'teacher',
        type: 'speech',
        text: 'Good morning everyone! Today we are studying the structure of DNA and double helix replication.',
        timestamp: Date.now() - 65000,
        confidence: 0.96,
      },
      {
        id: 'c2',
        sender: activeTeacher,
        role: 'teacher',
        type: 'speech',
        text: 'Adenine always pairs with Thymine, and Cytosine pairs with Guanine via hydrogen bonds.',
        timestamp: Date.now() - 40000,
        confidence: 0.94,
      },
      {
        id: 'c3',
        sender: `${activeStudent} (ISL)`,
        role: 'student',
        type: 'sign',
        text: 'Teacher, I have a doubt/question (मुझे एक प्रश्न / शंका है)',
        timestamp: Date.now() - 25000,
        confidence: 0.91,
      },
      {
        id: 'c4',
        sender: activeTeacher,
        role: 'teacher',
        type: 'speech',
        text: `Yes ${activeStudent}, please go ahead. What is your doubt regarding hydrogen bonds?`,
        timestamp: Date.now() - 10000,
        confidence: 0.95,
      },
      {
        id: 'c5',
        sender: `${activeStudent} (ISL)`,
        role: 'student',
        type: 'sign',
        text: 'Could you please repeat that? (कृपया इसे दोबारा दोहराएं)',
        timestamp: Date.now() - 2000,
        confidence: 0.89,
      },
    ];
    setCaptions(demoCaptions);
  };

  // If user is not authenticated, display the login portal
  if (!currentUser) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100 selection:bg-sky-500 selection:text-white">
      {/* Top Accessible Navbar with User Profile & Logout */}
      <Navbar
        role={role}
        ttsEnabled={ttsEnabled}
        setTtsEnabled={setTtsEnabled}
        onOpenGuide={() => setIsGuideOpen(true)}
        onOpenNotes={() => setIsNotesOpen(true)}
        onOpenFeedback={() => setIsFeedbackOpen(true)}
        roomId={roomId}
        currentUser={currentUser}
        onLogout={handleLogout}
        isMeetingOpen={isMeetingOpen}
        onToggleMeeting={() => setIsMeetingOpen(!isMeetingOpen)}
      />

      {/* Conditional: Live Zoom/Meet Style Meeting Room or Standard Dashboard */}
      {isMeetingOpen ? (
        <MeetingRoom
          currentUser={currentUser}
          roomId={roomId}
          speechService={speechService}
          captions={captions}
          onNewCaption={handleNewCaption}
          onClearCaptions={handleClearCaptions}
          onOpenNotes={() => setIsNotesOpen(true)}
          onOpenFeedback={() => setIsFeedbackOpen(true)}
          onLeaveMeeting={() => setIsMeetingOpen(false)}
          ttsEnabled={ttsEnabled}
          setTtsEnabled={setTtsEnabled}
        />
      ) : (
        /* Main Workspace Dashboard */
        <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-5 md:p-6 flex flex-col gap-4 sm:gap-6">
          {/* Welcome Banner / Live Meeting Room Quick-Starter */}
          <div className="bg-gradient-to-r from-sky-950/40 via-indigo-950/40 to-slate-900 border border-sky-800/40 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-3">
              <div 
                aria-hidden="true" 
                className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0 border border-sky-500/30"
              >
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white m-0">
                  Welcome to SignVani Inclusive Classroom
                </h3>
                <p className="text-xs text-slate-400 m-0">
                  Logged in as <strong className="text-white font-semibold">{currentUser.name}</strong> ({currentUser.role}). Real-time ISL & speech captioning.
                </p>
              </div>
            </div>

            <div className="w-full sm:w-auto flex items-center gap-2 flex-wrap">
              {/* Start Live Meeting Room Button */}
              <button
                type="button"
                id="join-meeting-room-banner-btn"
                aria-label="Start or join real-time Zoom-style meeting room"
                onClick={() => setIsMeetingOpen(true)}
                className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 border border-emerald-400/40 shrink-0"
              >
                <Video className="w-4 h-4 shrink-0 animate-pulse" aria-hidden="true" />
                <span>Enter Live Meeting Room</span>
              </button>

              {/* Load Classroom Demo Dialogue */}
              {captions.length === 0 && (
                <button
                  type="button"
                  id="load-demo-dialogue-btn"
                  aria-label="Load sample classroom interaction dialogue"
                  onClick={loadDemoData}
                  className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all border border-slate-700 shrink-0"
                >
                  <MessageSquare className="w-4 h-4 shrink-0 text-sky-400" aria-hidden="true" />
                  <span>Load Demo Dialogue</span>
                </button>
              )}
            </div>
          </div>

          {/* Dynamic Role Views */}
          {role === 'teacher' ? (
            <div className="flex flex-col gap-5 sm:gap-6">
              {/* Teacher Audio Broadcast Control */}
              <TeacherPanel
                speechService={speechService}
                onNewCaption={handleNewCaption}
                onClearCaptions={handleClearCaptions}
                onOpenNotes={() => setIsNotesOpen(true)}
                captions={captions}
                teacherName={teacherName}
              />

              {/* Live Synchronized Caption Board (Latest on top) */}
              <div className="flex flex-col gap-2">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
                  Classroom Display Monitor (Latest Statement on Top)
                </div>
                <StudentPanel
                  captions={captions}
                  interimCaption={interimCaption}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Mobile Tab Selector (Visible on Mobile Screens only) */}
              <div 
                role="tablist" 
                aria-label="Student Mobile Screen Views"
                className="lg:hidden flex items-center bg-slate-900 p-1 rounded-xl border border-slate-800"
              >
                <button
                  type="button"
                  role="tab"
                  id="tab-captions-btn"
                  aria-selected={mobileTab === 'captions'}
                  aria-controls="panel-captions"
                  onClick={() => setMobileTab('captions')}
                  className={`flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-lg text-xs font-bold transition-all border ${
                    mobileTab === 'captions'
                      ? 'bg-sky-500 text-white border-sky-400 shadow-md'
                      : 'text-slate-400 hover:text-white border-transparent'
                  }`}
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Live Captions ({captions.length})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  id="tab-camera-btn"
                  aria-selected={mobileTab === 'camera'}
                  aria-controls="panel-camera"
                  onClick={() => setMobileTab('camera')}
                  className={`flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-lg text-xs font-bold transition-all border ${
                    mobileTab === 'camera'
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                      : 'text-slate-400 hover:text-white border-transparent'
                  }`}
                >
                  <HandMetal className="w-4 h-4" aria-hidden="true" />
                  <span>ISL Sign Camera</span>
                </button>
              </div>

              {/* Desktop Side-by-Side & Mobile Tab-Filtered Views */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
                {/* Left Column: Live Captions Feed for DHH Students */}
                <div 
                  id="panel-captions"
                  role="tabpanel"
                  className={`lg:col-span-7 flex flex-col gap-2 ${
                    mobileTab === 'captions' ? 'block' : 'hidden lg:flex'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1 flex items-center justify-between">
                    <span>Live Captions (Latest on Top)</span>
                    <span className="text-[11px] text-sky-400 font-mono">
                      Real-Time Synced
                    </span>
                  </div>
                  <StudentPanel
                    captions={captions}
                    interimCaption={interimCaption}
                  />
                </div>

                {/* Right Column: ISL Sign Language Recognition Camera */}
                <div 
                  id="panel-camera"
                  role="tabpanel"
                  className={`lg:col-span-5 flex flex-col gap-2 ${
                    mobileTab === 'camera' ? 'block' : 'hidden lg:flex'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
                    Student Sign-to-Text & Speech
                  </div>
                  <SignCamera
                    onNewCaption={handleNewCaption}
                    studentName={studentName}
                    ttsEnabled={ttsEnabled}
                    onOpenGuide={() => setIsGuideOpen(true)}
                  />
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* Modals */}
      <ISLGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        onSelectSign={(gesture: ISLGesture) => {
          const newCaption: CaptionEntry = {
            id: `modal-isl-${Date.now()}`,
            sender: `${studentName.trim() || 'Student'} (ISL)`,
            role: 'student',
            type: 'sign',
            text: `${gesture.englishMeaning} (${gesture.hindiMeaning})`,
            timestamp: Date.now(),
            confidence: 1.0,
          };
          handleNewCaption(newCaption);
        }}
      />

      <LectureNotes
        isOpen={isNotesOpen}
        onClose={() => setIsNotesOpen(false)}
        captions={captions}
      />

      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        currentUser={currentUser}
        roomId={roomId}
      />
    </div>
  );
};

export default App;
