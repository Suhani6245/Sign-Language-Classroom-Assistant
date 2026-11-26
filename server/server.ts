import express, { Request, Response } from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

const server = createServer(app);
const wss = new WebSocketServer({ server });

// Map of roomId -> Set of connected WebSockets
const rooms = new Map<string, Set<WebSocket>>();
// Map of roomId -> Array of stored captions
const roomCaptions = new Map<string, any[]>();

wss.on('connection', (ws: WebSocket, req) => {
  const url = req.url || '';
  const match = url.match(/\/ws\/([^/?]+)/);
  const roomId = match ? match[1] : 'class-101';

  if (!rooms.has(roomId)) {
    rooms.set(roomId, new Set());
  }
  if (!roomCaptions.has(roomId)) {
    roomCaptions.set(roomId, []);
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

  // Replay stored captions to the newly connected client
  for (const caption of captionsList) {
    ws.send(JSON.stringify({ type: 'NEW_CAPTION', caption }));
  }

  ws.on('message', (data: string) => {
    try {
      const message = JSON.parse(data.toString());

      if (message.type === 'NEW_CAPTION' && message.caption) {
        captionsList.push(message.caption);
        // Keep last 200 utterances per room in memory
        if (captionsList.length > 200) {
          captionsList.shift();
        }
      } else if (message.type === 'CLEAR_CAPTIONS') {
        roomCaptions.set(roomId, []);
      }

      // Broadcast to all other clients in the same room
      for (const client of roomClients) {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify(message));
        }
      }
    } catch (err) {
      console.error('[WS] Error processing message:', err);
    }
  });

  ws.on('close', () => {
    roomClients.delete(ws);
    console.log(`[WS] Client left room: ${roomId}. Remaining: ${roomClients.size}`);
    if (roomClients.size === 0) {
      rooms.delete(roomId);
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
  });
});

// Get room captions endpoint
app.get('/api/captions/:roomId', (req: Request, res: Response) => {
  const { roomId } = req.params;
  const list = roomCaptions.get(roomId as string) || [];
  res.json({ roomId, captions: list });
});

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
  const lines = transcript.split('\n').filter(Boolean);
  const words = transcript.split(/\s+/).filter(Boolean);

  res.json({
    summary: {
      topic: lines[0] ? lines[0].slice(0, 45) : 'Inclusive Classroom Lecture',
      summary: [
        `Captured ${lines.length} real-time utterances with ~${words.length} spoken and signed words.`,
        'Active classroom interaction between instructor speech and student Indian Sign Language (ISL).',
        'Key focus on real-time visual accessibility and synchronized captioning for deaf and hard-of-hearing students.',
      ],
      keyTerms: [
        {
          term: 'Indian Sign Language (ISL)',
          definition: 'Visual-gestural language standard used across India by deaf individuals.',
        },
        {
          term: 'Bi-Directional Captioning',
          definition: 'Simultaneous voice-to-text for teachers and sign-to-voice for students.',
        },
      ],
      quizQuestions: [
        {
          question: 'What is the goal of the SignVani accessibility assistant?',
          answer: 'To bridge communication barriers for deaf students using real-time speech and sign translation.',
        },
      ],
      generatedAt: Date.now(),
    },
  });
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
