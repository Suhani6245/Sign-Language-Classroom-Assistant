import express, { Request, Response } from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import cors from 'cors';
import dotenv from 'dotenv';
import { UserOrmModel } from './orm/userOrmModel.js';
import { FeedbackOrmModel } from './orm/feedbackOrmModel.js';

dotenv.config();

// Initialize demo accounts via ORM.
try {
  UserOrmModel.seedDemoUsers();
} catch (e) {
  console.warn('[ORM] Notice during database initialization:', e);
}

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '25mb' }));

const server = createServer(app);
const wss = new WebSocketServer({ server });

// Map of roomId -> Set of connected WebSockets
const rooms = new Map<string, Set<WebSocket>>();
// Map of roomId -> Array of stored captions
const roomCaptions = new Map<string, any[]>();
// Map of roomId -> Set of active meeting room participants
interface MeetingParticipant {
  id: string;
  name: string;
  role: 'teacher' | 'student';
  hasCamera: boolean;
  hasMic: boolean;
  joinedAt: number;
}
const meetingParticipants = new Map<string, Map<string, MeetingParticipant>>();
const meetingParticipantSockets = new Map<string, Map<string, WebSocket>>();

wss.on('connection', (ws: WebSocket, req) => {
  const url = req.url || '';
  const match = url.match(/\/ws\/([^/?]+)/);
  let roomId = 'class-101';
  if (match) {
    try {
      roomId = decodeURIComponent(match[1]);
    } catch {
      ws.close(1008, 'Invalid room identifier');
      return;
    }
  }
  let participantId: string | null = null;

  if (!rooms.has(roomId)) {
    rooms.set(roomId, new Set());
  }
  if (!roomCaptions.has(roomId)) {
    roomCaptions.set(roomId, []);
  }
  if (!meetingParticipants.has(roomId)) {
    meetingParticipants.set(roomId, new Map());
  }
  if (!meetingParticipantSockets.has(roomId)) {
    meetingParticipantSockets.set(roomId, new Map());
  }

  const roomClients = rooms.get(roomId)!;
  const captionsList = roomCaptions.get(roomId)!;
  roomClients.add(ws);

  console.log(`[WS] Client joined room: ${roomId}. Total clients: ${roomClients.size}`);

  // Send initial room state
  ws.send(
    JSON.stringify({
      type: 'ROOM_STATE',
      room: {
        roomId,
        roomName: `Classroom ${roomId}`,
        activeTeacher: null,
        studentCount: roomClients.size,
        isRecording: true,
      },
    })
  );

  // Send current active meeting participants
  const participants = Array.from(meetingParticipants.get(roomId)?.values() || []);
  if (participants.length > 0) {
    ws.send(JSON.stringify({ type: 'MEETING_PARTICIPANTS', participants }));
  }

  // Replay stored captions to the newly connected client
  for (const caption of captionsList) {
    ws.send(JSON.stringify({ type: 'NEW_CAPTION', caption }));
  }

  ws.on('message', (data: string) => {
    try {
      const message = JSON.parse(data.toString());

      if (message.type === 'NEW_CAPTION' && message.caption) {
        captionsList.push(message.caption);
        if (captionsList.length > 250) {
          captionsList.shift();
        }
      } else if (message.type === 'CLEAR_CAPTIONS') {
        captionsList.length = 0;
      } else if (message.type === 'JOIN_MEETING' && message.participant) {
        const roomMap = meetingParticipants.get(roomId)!;
        const socketMap = meetingParticipantSockets.get(roomId)!;
        roomMap.set(message.participant.id, message.participant);
        socketMap.set(message.participant.id, ws);
        participantId = message.participant.id;
        ws.send(JSON.stringify({
          type: 'MEETING_PARTICIPANTS',
          participants: Array.from(roomMap.values()).filter(
            (participant) => participant.id !== message.participant.id
          ),
        }));
      } else if (message.type === 'PARTICIPANT_UPDATE' && message.id) {
        const participant = meetingParticipants.get(roomId)?.get(message.id);
        if (!participant) {
          return;
        }
        participant.name = message.name;
        participant.role = message.role;
        participant.hasMic = message.isMicOn;
        participant.hasCamera = message.isCamOn;
      } else if (message.type === 'LEAVE_MEETING' && message.participantId) {
        const roomMap = meetingParticipants.get(roomId);
        const socketMap = meetingParticipantSockets.get(roomId);
        const ownerSocket = socketMap?.get(message.participantId);
        if (ownerSocket && ownerSocket !== ws) {
          return;
        }
        roomMap?.delete(message.participantId);
        socketMap?.delete(message.participantId);
        if (participantId === message.participantId) participantId = null;
      } else if (message.type === 'WEBRTC_SIGNAL' && message.targetId) {
        const targetSocket = meetingParticipantSockets.get(roomId)?.get(message.targetId);
        if (targetSocket && targetSocket !== ws && targetSocket.readyState === WebSocket.OPEN) {
          targetSocket.send(JSON.stringify(message));
          return;
        }
      }

      // Broadcast to all other clients in the same room
      const serialized = JSON.stringify(message);
      for (const client of roomClients) {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(serialized);
        }
      }
    } catch (err) {
      console.error('[WS] Error processing message:', err);
    }
  });

  ws.on('close', () => {
    roomClients.delete(ws);
    if (participantId) {
      const socketMap = meetingParticipantSockets.get(roomId);
      const ownerSocket = socketMap?.get(participantId);
      if (!ownerSocket || ownerSocket === ws) {
        meetingParticipants.get(roomId)?.delete(participantId);
        socketMap?.delete(participantId);
        const leaveMessage = JSON.stringify({ type: 'LEAVE_MEETING', participantId });
        for (const client of roomClients) {
          if (client.readyState === WebSocket.OPEN) client.send(leaveMessage);
        }
      }
    }
    console.log(`[WS] Client left room: ${roomId}. Remaining: ${roomClients.size}`);
    if (roomClients.size === 0) {
      rooms.delete(roomId);
      meetingParticipants.delete(roomId);
      meetingParticipantSockets.delete(roomId);
    }
  });
});

// Health check endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'SignVani Accessibility Server',
    timestamp: new Date().toISOString(),
    activeRooms: rooms.size,
    ormDatabase: 'SQLite (node:sqlite active)',
  });
});

// ==========================================
// AUTHENTICATION API ROUTES (ORM PERSISTENCE)
// ==========================================

// 1. User Registration (Sign Up) with SQLite ORM
app.post('/api/auth/signup', (req: Request, res: Response) => {
  try {
    const { name, email, password, role, roomId } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Full name is required' });
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ error: 'A valid email address is required' });
    }
    if (!password || typeof password !== 'string' || password.length < 5) {
      return res.status(400).json({ error: 'Password must be at least 5 characters long' });
    }
    if (role !== 'teacher' && role !== 'student') {
      return res.status(400).json({ error: 'Role must be either "teacher" or "student"' });
    }

    // Persist new user into database via ORM model
    const newUser = UserOrmModel.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role,
      roomId: (roomId || 'class-101').trim(),
    });

    const token = UserOrmModel.createSession(newUser.id);

    console.log(`[ORM] New ${newUser.role} registered: ${newUser.name} (${newUser.email}) in room ${newUser.roomId}`);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully and saved in database using SQLite ORM',
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        roomId: newUser.roomId,
        createdAt: newUser.createdAt,
      },
      token,
      ormStatus: 'SAVED_IN_SQLITE_ORM',
    });
  } catch (err: any) {
    console.error('[AUTH SIGNUP ERROR]', err);
    return res.status(400).json({ error: err.message || 'Registration failed' });
  }
});

// 2. User Sign In (Login) with ORM Verification
app.post('/api/auth/login', (req: Request, res: Response) => {
  try {
    const { email, password, roomId } = req.body;

    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Email is required' });
    }
    if (!password || typeof password !== 'string') {
      return res.status(400).json({ error: 'Password is required' });
    }

    // Verify password hash against SQLite database using ORM
    const user = UserOrmModel.verifyPassword(email, password);

    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password. Please check credentials or sign up.',
      });
    }

    // If a specific room ID was requested, update user entity room
    const targetRoom = (roomId || user.roomId || 'class-101').trim();
    const token = UserOrmModel.createSession(user.id);

    console.log(`[ORM] User logged in: ${user.name} (${user.email}, ${user.role})`);

    return res.json({
      success: true,
      message: 'Authenticated successfully using ORM database credentials',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        roomId: targetRoom,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt,
      },
      token,
      ormStatus: 'VERIFIED_VIA_SQLITE_ORM',
    });
  } catch (err: any) {
    console.error('[AUTH LOGIN ERROR]', err);
    return res.status(500).json({ error: 'Server authentication error' });
  }
});

// 3. Current Authenticated User Session Verification
app.get('/api/auth/me', (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or malformed Authorization header' });
    }

    const token = authHeader.split(' ')[1];
    const user = UserOrmModel.verifySession(token);
    if (!user) {
      return res.status(401).json({ error: 'Session expired or invalid' });
    }

    return res.json({ user });
  } catch {
    return res.status(500).json({ error: 'Session check error' });
  }
});

// 4. Registered Users Directory (for testing & verification)
app.get('/api/auth/users', (_req: Request, res: Response) => {
  try {
    const users = UserOrmModel.listAll();
    return res.json({
      count: users.length,
      ormEngine: 'SQLite ORM (node:sqlite)',
      users,
    });
  } catch {
    return res.status(500).json({ error: 'Could not list users from ORM' });
  }
});

// Get room captions endpoint
app.get('/api/captions/:roomId', (req: Request, res: Response) => {
  const { roomId } = req.params;
  const list = roomCaptions.get(roomId as string) || [];
  res.json({ roomId, captions: list });
});

// ==========================================
// FEEDBACK & COMPLAINT API ROUTES (ORM PERSISTENCE)
// ==========================================

app.post('/api/feedback', (req: Request, res: Response) => {
  try {
    const {
      userId,
      userName,
      userEmail,
      userRole,
      roomId,
      type,
      category,
      severity,
      subject,
      description,
    } = req.body;

    if (!userName || typeof userName !== 'string' || !userName.trim()) {
      return res.status(400).json({ error: 'User name is required' });
    }
    if (userRole !== 'teacher' && userRole !== 'student') {
      return res.status(400).json({ error: 'Valid user role is required' });
    }
    if (type !== 'complaint' && type !== 'feedback') {
      return res.status(400).json({ error: 'Type must be "complaint" or "feedback"' });
    }
    if (!category || typeof category !== 'string' || !category.trim()) {
      return res.status(400).json({ error: 'Category is required' });
    }
    if (!subject || typeof subject !== 'string' || subject.trim().length < 3) {
      return res.status(400).json({ error: 'Subject must be at least 3 characters long' });
    }
    if (!description || typeof description !== 'string' || description.trim().length < 10) {
      return res.status(400).json({ error: 'Description must be at least 10 characters long' });
    }
    const validSeverity = severity === 'low' || severity === 'medium' || severity === 'high' ? severity : 'medium';

    const record = FeedbackOrmModel.create({
      userId: typeof userId === 'string' ? userId : undefined,
      userName,
      userEmail: typeof userEmail === 'string' ? userEmail : undefined,
      userRole,
      roomId: typeof roomId === 'string' ? roomId : 'class-101',
      type,
      category,
      severity: validSeverity,
      subject,
      description,
    });

    console.log(`[ORM] New ${record.type} submitted (${record.id}) by ${record.userName} [${record.category}]`);
    return res.status(201).json({ success: true, item: record });
  } catch (err: any) {
    console.error('[FEEDBACK CREATE ERROR]', err);
    return res.status(500).json({ error: 'Could not save feedback/complaint' });
  }
});

app.get('/api/feedback', (req: Request, res: Response) => {
  try {
    const roomId = typeof req.query.roomId === 'string' ? req.query.roomId : undefined;
    const userId = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    const items = FeedbackOrmModel.list({ roomId, userId });
    return res.json({ items });
  } catch (err) {
    console.error('[FEEDBACK LIST ERROR]', err);
    return res.status(500).json({ error: 'Could not load feedback/complaints' });
  }
});

app.patch('/api/feedback/:id/status', (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const { status } = req.body;
    if (status !== 'open' && status !== 'in_review' && status !== 'resolved') {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const updated = FeedbackOrmModel.updateStatus(id, status);
    if (!updated) {
      return res.status(404).json({ error: 'Complaint/feedback record not found' });
    }
    return res.json({ success: true, item: updated });
  } catch (err) {
    console.error('[FEEDBACK STATUS ERROR]', err);
    return res.status(500).json({ error: 'Could not update status' });
  }
});

// Heuristic Transcript Extraction Algorithm (Used if Gemini API key not present or offline)
function generateHeuristicSummary(transcript: string) {
  const lines = transcript.split('\n').filter((l) => l.trim().length > 0);
  const teacherLines = lines.filter((l) => !/\(ISL\)|\(sign\)/i.test(l));
  const studentLines = lines.filter((l) => /\(ISL\)|\(sign\)/i.test(l));

  // Extract Topic
  let detectedTopic = 'Inclusive Classroom Lecture';
  const topicMatch = transcript.match(/(?:today(?:\s+we\s+are)?\s+(?:studying|learning|discussing|covering)|topic\s+(?:is|for\s+today\s+is)|chapter\s+on)\s+([^.?!,;\n]+)/i);
  if (topicMatch && topicMatch[1]) {
    detectedTopic = topicMatch[1].trim();
    detectedTopic = detectedTopic.charAt(0).toUpperCase() + detectedTopic.slice(1);
  } else if (teacherLines.length > 0) {
    const raw = teacherLines[0].replace(/^[^:]+:\s*/, '').replace(/^(?:good\s+(?:morning|afternoon)[!.,]?\s*)/i, '');
    detectedTopic = raw.length > 50 ? raw.slice(0, 48) + '...' : raw;
  }

  // Extract Summary Points
  const summary: string[] = [
    `Classroom instruction focused on "${detectedTopic}".`,
  ];

  teacherLines.forEach((line) => {
    const cleaned = line.replace(/^[^:]+:\s*/, '');
    if (cleaned.length > 30 && !/good morning|welcome|hello/i.test(cleaned)) {
      if (summary.length < 4) {
        summary.push(`Core Teaching: ${cleaned}`);
      }
    }
  });

  if (studentLines.length > 0) {
    const doubtLine = studentLines.find((l) => /doubt|question|repeat|explain|help|slow/i.test(l));
    if (doubtLine) {
      summary.push(`Student Clarification: Student raised query via ISL: "${doubtLine.replace(/^[^:]+:\s*/, '')}".`);
    } else {
      summary.push(`Student Engagement: Active ISL gesture contributions logged in real-time.`);
    }
  }

  summary.push(`Total of ${lines.length} spoken and signed statements synchronized across participants.`);

  // Extract Key Terms
  const keyTerms: { term: string; definition: string }[] = [];
  if (/dna|double helix|adenine|thymine|cytosine|guanine|hydrogen bond/i.test(transcript)) {
    keyTerms.push({
      term: 'Adenine & Thymine (A-T)',
      definition: 'Complementary nitrogenous base pair connected during double helix replication.',
    });
    keyTerms.push({
      term: 'Cytosine & Guanine (C-G)',
      definition: 'Complementary base pair in nucleic acids joined through hydrogen bonds.',
    });
    keyTerms.push({
      term: 'Hydrogen Bonds',
      definition: 'Electrostatic chemical bonds holding complementary base pairs together.',
    });
    keyTerms.push({
      term: 'Double Helix Replication',
      definition: 'Biological duplication mechanism of the twisted-ladder DNA molecule.',
    });
  } else {
    keyTerms.push({
      term: 'Indian Sign Language (ISL)',
      definition: 'Visual-gestural language standard used across India by deaf individuals.',
    });
    keyTerms.push({
      term: 'Bi-Directional Captioning',
      definition: 'Simultaneous speech-to-text for teachers and ISL sign-to-voice for students.',
    });
  }

  // Extract Quiz Questions
  const quizQuestions: { question: string; answer: string }[] = [];
  if (/adenine|thymine|cytosine|guanine/i.test(transcript)) {
    quizQuestions.push({
      question: 'Which nitrogenous bases pair with each other in DNA?',
      answer: 'Adenine always pairs with Thymine, and Cytosine pairs with Guanine via hydrogen bonds.',
    });
  }
  if (studentLines.some((l) => /repeat|doubt|question/i.test(l))) {
    quizQuestions.push({
      question: 'What doubt or request was signed by the student during class?',
      answer: 'The student asked for clarification and repetition of the explained concepts.',
    });
  }
  if (quizQuestions.length < 2) {
    quizQuestions.push({
      question: 'What was the primary topic covered in this session?',
      answer: `The lecture covered "${detectedTopic}".`,
    });
    quizQuestions.push({
      question: 'How does SignVani facilitate teacher-student communication?',
      answer: 'Through real-time speech-to-text for teachers and sign-to-speech for students in a shared meeting room.',
    });
  }

  return {
    topic: detectedTopic,
    summary,
    keyTerms,
    quizQuestions,
    generatedAt: Date.now(),
  };
}

// AI Lecture Summarization Endpoint
app.post('/api/ai/summarize', async (req: Request, res: Response) => {
  const { transcript } = req.body;
  if (!transcript || typeof transcript !== 'string') {
    return res.status(400).json({ error: 'Valid transcript string is required' });
  }

  const geminiApiKey = process.env.GEMINI_API_KEY;

  if (geminiApiKey) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `You are an educational AI accessibility assistant. Analyze this classroom lecture transcript and return a structured JSON response with the following keys:
- "topic": Short title of the lecture (string)
- "summary": 3 to 5 key bullet points summarizing the lecture (array of strings)
- "keyTerms": 3 to 6 important vocabulary words or concepts defined in context (array of objects with "term" and "definition")
- "quizQuestions": 3 quick review questions to test student comprehension (array of objects with "question" and "answer")

Do not include markdown code block quotes in the response, return pure JSON.

Classroom Transcript:
${transcript}`,
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (response.ok) {
        const result = (await response.json()) as any;
        const textResponse = result.candidates?.[0]?.content?.parts?.[0]?.text;
        if (textResponse) {
          const parsed = JSON.parse(textResponse);
          return res.json({
            summary: {
              ...parsed,
              generatedAt: Date.now(),
            },
          });
        }
      }
    } catch (e) {
      console.error('Gemini API call error, falling back to heuristic summary:', e);
    }
  }

  // Graceful rule-based heuristic fallback if API key not provided
  const heuristicSummary = generateHeuristicSummary(transcript);
  res.json({ summary: heuristicSummary });
});

server.on('error', (err: any) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n⚠️ Port ${port} is already in use by another process.`);
    console.error(`💡 Run 'npm run clean-ports' to free up ports 5000 and 3000.\n`);
    process.exit(1);
  } else {
    console.error('Server error:', err);
  }
});

server.listen(port, () => {
  console.log(`🚀 SignVani Server running on http://localhost:${port}`);
  console.log(`📡 WebSocket server running on ws://localhost:${port}/ws/:roomId`);
});
