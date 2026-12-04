export type UserRole = 'teacher' | 'student';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roomId: string;
  avatar?: string;
  loggedInAt?: number;
}

export interface CaptionEntry {
  id: string;
  sender: string;
  role: 'teacher' | 'student';
  type: 'speech' | 'sign';
  text: string;
  timestamp: number;
  confidence?: number;
  isInterim?: boolean;
}

export interface ISLGesture {
  id: string;
  name: string;
  englishMeaning: string;
  hindiMeaning: string;
  category: 'classroom' | 'finger_alphabet' | 'number';
  description: string;
  iconName?: string;
  confidenceThreshold: number;
}

export interface RecognizedSignResult {
  gesture: ISLGesture;
  confidence: number;
  timestamp: number;
  handsDetected: number;
}

export interface LectureSummary {
  topic: string;
  summary: string[];
  keyTerms: { term: string; definition: string }[];
  quizQuestions: { question: string; answer: string }[];
  generatedAt: number;
}

export interface ClassroomRoom {
  roomId: string;
  roomName: string;
  activeTeacher: string | null;
  studentCount: number;
  isRecording: boolean;
}

export interface MeetingParticipant {
  id: string;
  name: string;
  role: 'teacher' | 'student';
  hasCamera: boolean;
  hasMic: boolean;
  joinedAt: number;
}

export type FeedbackType = 'complaint' | 'feedback';
export type FeedbackSeverity = 'low' | 'medium' | 'high';
export type FeedbackStatus = 'open' | 'in_review' | 'resolved';
export type FeedbackCategory =
  | 'video_meeting'
  | 'audio_captions'
  | 'isl_camera'
  | 'accessibility_ui'
  | 'classroom_conduct'
  | 'other';

export interface FeedbackComplaint {
  id: string;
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
  status: FeedbackStatus;
  createdAt: number;
}
