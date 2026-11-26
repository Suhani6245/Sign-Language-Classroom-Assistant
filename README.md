# SignVani (साइनवाणी)
### Indian Sign Language (ISL) & Speech-to-Text Classroom Accessibility Platform

SignVani is an inclusive accessibility platform for modern educational classrooms. It bridges communication barriers between hearing educators and deaf or hard-of-hearing (DHH) students through low-latency **Speech-to-Text** captioning, real-time **Indian Sign Language (ISL) gesture recognition**, and **Sign-to-Speech vocalization**.

---

## 🌟 Key Features

### 1. 🎙️ Teacher Audio Broadcast (Speech-to-Text)
- **Real-Time Streaming Captions**: Continuous microphone transcription with sub-second latency.
- **Multilingual Support**: Supports Indian English (`en-IN`), Hindi (`hi-IN`), and standard English (`en-US`).
- **Live Interim Preview**: Real-time ticker showing words as they are being spoken.
- **Transcript Export**: Download full timestamped classroom transcripts in `.txt` format.

### 2. 🤟 Student Sign Language Camera (Sign-to-Text & Sign-to-Speech)
- **Computer Vision with MediaPipe**: Real-time 21-point hand landmark tracking running directly in the browser via WebAssembly/GPU acceleration.
- **Indian Sign Language (ISL) Dictionary**:
  - **Classroom Gestures**:
    - *Namaste / Greeting* (Two-handed prayer gesture at chest)
    - *I Have a Question* (Raised hand with pointing index or open palm)
    - *Yes / Understood* (Thumbs up)
    - *No / Did Not Understand* (Index finger sway / open push)
    - *Need Help* (Fist resting on flat horizontal palm)
    - *Please Repeat* (Circular gesture / rolling motion)
    - *Thank You* (Flat hand moving forward from chin/mouth)
    - *Slow Down* (Both hands palms facing down)
  - **ISL Numbers**: 1, 2 (V-sign), 3, 5 (Open hand)
  - **Fingerspelling**: Letters A, B, C, L, and more.
- **Sign-to-Speech (TTS)**: Vocalizes student's signed questions into the classroom using the browser's SpeechSynthesis engine so teachers and hearing peers hear them aloud.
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
   - Show your hand to the camera and perform an ISL gesture:
     - **Namaste**: Join both hands together in front of the camera with fingers pointing up.
     - **Question**: Raise one hand high with your index finger pointing up.
     - **Yes**: Show a Thumbs-Up.
   - The camera will detect the sign, draw the tracking skeleton on the canvas, speak the sign aloud using Text-to-Speech, and post the caption to the teacher's monitor!

3. Click **"Lecture Notes"** in the top navigation bar to generate an AI study summary with glossary and quiz questions from the lecture!

---

## 📦 Production Deployment

### Frontend (Vercel / Cloudflare Pages)
1. Build the production bundle:
   ```bash
   npm run build
   ```
2. Deploy the `dist/` folder or push to GitHub and import into Vercel with framework preset `Vite`.

### Backend (Render / Fly.io / AWS ECS)
1. Build and run with Node:
   ```bash
   npm run build
   node dist/server/server.js   # Or run tsx server/server.ts
   ```
2. Containerize using Docker:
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
- **Student Privacy (FERPA / GDPR)**: Webcam video frames are processed entirely **on-device** using MediaPipe WebAssembly. Raw video frames are never transmitted or stored on remote servers.
- **Accessible Design (WCAG 2.1 AAA)**: Features high-contrast modes, dynamic font scaling up to 32px+, keyboard navigability, and clear visual-tactile cues.
