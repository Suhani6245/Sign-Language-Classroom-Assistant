# SignVani (साइनवाणी)
### Indian Sign Language (ISL) & Speech-to-Text Classroom Accessibility Platform

SignVani is an inclusive accessibility platform for modern educational classrooms. It supports **Speech-to-Text** captioning, classroom communication, and an experimental, limited static-sign suggestion feature.

---

## 🌟 Key Features

### 1. 🎙️ Teacher Audio Broadcast (Speech-to-Text)
- **Real-Time Streaming Captions**: Continuous microphone transcription with sub-second latency.
- **Multilingual Support**: Supports Indian English (`en-IN`), Hindi (`hi-IN`), and standard English (`en-US`).
- **Live Interim Preview**: Real-time ticker showing words as they are being spoken.
- **Transcript Export**: Download full timestamped classroom transcripts in `.txt` format.

### 2. 🤟 Student Sign Language Camera
- **Computer Vision with MediaPipe**: 21-point hand landmark tracking runs in the browser via WebAssembly/GPU acceleration.
- **Conservative static-sign suggestions**: The geometric matcher suggests only a limited set of static hand shapes. Students must confirm a suggestion before it is sent as a caption or spoken aloud. It is not a trained ISL translation model and does not infer motion-based signs, grammar, facial expression, or context.
- **Indian Sign Language (ISL) Reference**:
  - **Classroom Gestures** (reference/manual selection; not automatically recognized):
    - *Namaste / Greeting* (Two-handed prayer gesture at chest)
    - *I Have a Question* (Raised hand with pointing index or open palm)
    - *Yes / Understood* (Thumbs up)
    - *No / Did Not Understand* (Index finger sway / open push)
    - *Need Help* (Fist resting on flat horizontal palm)
    - *Please Repeat* (Circular gesture / rolling motion)
    - *Thank You* (Flat hand moving forward from chin/mouth)
    - *Slow Down* (Both hands palms facing down)
  - **Static shape suggestions**: A limited subset of number/letter shapes and a two-hand greeting.
- **Sign-to-Speech (TTS)**: Vocalizes a sign only after the student confirms it or selects it manually.
- **Interactive ISL Guide**: Built-in modal chart showing visual gestures and instructions.

### 3. ♿ WCAG AAA Accessibility Standards
- **Font Sizing**: One-touch scaling between Normal, Large, Extra Large, and Mega fonts.
- **High-Contrast Color Schemes**:
  - Dark Blue (Modern accessible default)
  - Yellow on Black (Maximum contrast for low vision)
  - High-Contrast White (Black text on pure white)
  - Dyslexia-Friendly Soft Blue
- **Multi-Speaker Diarization Badging**: Clearly demarcates `[Teacher (Voice)]` vs `[Student (ISL Sign)]`.

### 4. 🧠 AI Lecture Copilot (Gemini-Powered)
- Automatically analyzes the lecture transcript to generate:
  - Concise bulleted lecture takeaways
  - Academic vocabulary glossary with contextual definitions
  - Self-assessment revision quiz questions
  - Downloadable Markdown notes (`.md`)

### 5. 📡 Real-Time Multi-Device Classroom Sync
- **WebSocket Server**: Synchronizes teacher and student screens instantly across room codes (`class-101`).
- **Local Multi-Tab Demo**: Includes `BroadcastChannel` fallback for zero-configuration testing across multiple tabs on the same computer.
- **Multi-participant meetings**: WebSocket presence and WebRTC peer connections support multiple students in the same room.
- **Meeting media and captions**: WebRTC sends camera and microphone tracks peer-to-peer; both teacher and student microphone speech can appear in the shared transcript.

---

## 🏗️ System Architecture

```
                       ┌──────────────────────┐
                       │  Classroom Teacher   │
                       │     (Microphone)     │
                       └──────────┬───────────┘
                                  │ (Audio Stream / Speech)
                                  ▼
                       ┌──────────────────────┐
                       │   Speech Engine      │
                       │ (Web Speech API /    │
                       │  Deepgram Streaming) │
                       └──────────┬───────────┘
                                  │
                                  ▼
┌────────────────────────────────────────────────────────┐
│               Real-Time Streaming Gateway              │
│       (WebSocket Server & BroadcastChannel Hub)        │
└───────┬────────────────────────────────────────┬───────┘
        │                                        │
        ▼ (Live Captions & Badges)               ▲ (Recognized Signs & Text)
┌──────────────────────┐               ┌─────────┴────────────┐
│ Accessible Student   │               │   Student ISL Cam    │
│  Caption Console     │               │ (MediaPipe Landmarks │
│ (Adjustable Fonts &  │               │   & ISL Classifier)  │
│  Contrast Themes)    │               └─────────┬────────────┘
└──────────────────────┘                         │
                                                 ▼ (Voice Out)
                                       ┌──────────────────────┐
                                       │ Text-to-Speech (TTS) │
                                       │   "Student Signed:   │
                                       │  I have a question"  │
                                       └──────────────────────┘
```

---

## 🚀 Quick Start Guide

### Prerequisites
- **Node.js**: v18.0.0 or higher (Tested on Node v24)
- **Web Browser**: Google Chrome, Microsoft Edge, or any modern Chromium-based browser (for Web Speech API and MediaPipe WebAssembly support).

### 1. Installation
Clone the repository and install all dependencies:
```bash
npm install
```

### 2. Configure Environment (Optional)
Create or edit `.env` in the root directory:
```env
PORT=5000

# Optional: Add your Google Gemini API key for lecture summarization
# Get one free at: https://aistudio.google.com/
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Running the Application

**Option A: Run Frontend**
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

**Option B: Run WebSocket & AI Backend Server**
In a second terminal:
```bash
npm run server
```
The server will start at [http://localhost:5000](http://localhost:5000) with the WebSocket gateway on `ws://localhost:5000/ws/:roomId`.

---

## 🧪 How to Test & Demo

1. Open [http://localhost:3000](http://localhost:3000) in **Tab 1**:
   - Set the role to **Teacher (Speech)**.
   - Click **"Start Microphone"** and speak into your mic (e.g., *"Good morning class, today we are learning about cell biology"*).
   - Watch the live speech transcribe into streaming captions!

2. Open [http://localhost:3000](http://localhost:3000) in **Tab 2** (or on another device on your network):
   - Set the role to **Student (ISL & Captions)**.
   - Click **"Enable Sign Camera"**.
   - Show your hand to the camera. Any static-shape suggestion must be confirmed before it is shared; use the sign selector for other phrases. Camera pose detection is experimental and is not a substitute for a validated ISL translator.

3. Click **"Lecture Notes"** in the top navigation bar to generate an AI study summary with glossary and quiz questions from the lecture!

---

## 📦 Production Deployment

### Frontend (Vercel / Cloudflare Pages)
1. Build the production bundle:
   ```bash
   npm run build
   ```
2. Deploy the `dist/` folder or push to the GitHub branch connected to Vercel. Vercel rebuilds the frontend when that branch receives a push.

### Required real-time backend for meetings

Vercel hosts the frontend and serverless HTTP API, but this project's persistent WebSocket signaling server must be hosted separately. Deploy `server/server.ts` to a WebSocket-capable Node host (for example Render, Fly.io, or AWS), then set `VITE_WS_URL` in the frontend's Vercel project to that backend's secure WebSocket origin (for example `wss://your-signvani-backend.example.com`) and redeploy. Without this backend, multi-device captions and meeting signaling will show as disconnected; `BroadcastChannel` only supports tabs on the same browser.

The app uses a public STUN server by default. Some networks require a TURN relay. If so, configure `VITE_ICE_SERVERS` with valid ICE server JSON and short-lived TURN credentials. `VITE_` values are shipped to browsers; never put long-lived secrets in them.

### Backend (Render / Fly.io / AWS ECS)
1. Run the WebSocket server with Node:
   ```bash
   npm install
   npm run server
   ```
2. Set `PORT` as required by the host. Containerize using Docker if needed:
   ```dockerfile
   FROM node:20-alpine
   WORKDIR /app
   COPY package*.json ./
   RUN npm ci
   COPY . .
   RUN npm run build
   EXPOSE 5000
   CMD ["npx", "tsx", "server/server.ts"]
   ```

---

## 🔒 Privacy & Compliance
- **Student Privacy**: MediaPipe hand/pose landmarks are processed in the browser. Meeting camera and microphone tracks are transmitted peer-to-peer to meeting participants; a configured TURN relay may relay encrypted WebRTC media. The application does not store raw video.
- **Accessible Design (WCAG 2.1 AAA)**: Features high-contrast modes, dynamic font scaling up to 32px+, keyboard navigability, and clear visual-tactile cues.
