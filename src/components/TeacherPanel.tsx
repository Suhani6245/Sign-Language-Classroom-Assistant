import React, { useState, useEffect } from 'react';
import { 
  Mic, 
  MicOff, 
  Radio, 
  Globe, 
  Trash2, 
  Download, 
  Sparkles, 
  AlertCircle,
  Volume2
} from 'lucide-react';
import { ClassroomSpeechService } from '../services/speechRecognition';
import type { CaptionEntry } from '../types';

interface TeacherPanelProps {
  speechService: ClassroomSpeechService;
  onNewCaption: (caption: CaptionEntry) => void;
  onClearCaptions: () => void;
  onOpenNotes: () => void;
  captions: CaptionEntry[];
  teacherName: string;
  setTeacherName: (name: string) => void;
}

export const TeacherPanel: React.FC<TeacherPanelProps> = ({
  speechService,
  onNewCaption,
  onClearCaptions,
  onOpenNotes,
  captions,
  teacherName,
  setTeacherName,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState('en-IN');
  const [interimText, setInterimText] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);

  useEffect(() => {
    speechService.onStateChange((active) => {
      setIsListening(active);
    });

    speechService.onError((err) => {
      setSpeechError(err);
      setTimeout(() => setSpeechError(null), 5000);
    });

    speechService.onTranscript((text, isFinal, confidence) => {
      if (!isFinal) {
        setInterimText(text);
      } else {
        setInterimText('');
        const newEntry: CaptionEntry = {
          id: `speech-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          sender: teacherName.trim() || 'Teacher',
          role: 'teacher',
          type: 'speech',
          text,
          timestamp: Date.now(),
          confidence,
        };
        onNewCaption(newEntry);
      }
    });
  }, [speechService, teacherName, onNewCaption]);

  const toggleMic = () => {
    if (isListening) {
      speechService.stop();
    } else {
      setSpeechError(null);
      const started = speechService.start();
      if (!started && !speechService.isSupported()) {
        setSpeechError('Web Speech API is not supported in this browser. Please use Chrome, Edge, or Safari.');
      }
    }
  };

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const lang = e.target.value;
    setCurrentLanguage(lang);
    speechService.setLanguage(lang);
  };

  const exportTranscript = () => {
    if (captions.length === 0) return;
    const textContent = captions
      .map((c) => `[${new Date(c.timestamp).toLocaleTimeString()}] ${c.sender} (${c.type.toUpperCase()}): ${c.text}`)
      .join('\n\n');

    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lecture_transcript_${new Date().toISOString().slice(0, 10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section 
      aria-label="Teacher Microphone Audio Broadcast"
      className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col gap-4"
    >
      {/* Top Header & Broadcast Status */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div 
            aria-hidden="true"
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              isListening ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30' : 'bg-slate-800 text-slate-400 border border-slate-700'
            }`}
          >
            <Radio className={`w-5 h-5 ${isListening ? 'animate-pulse text-rose-500' : ''}`} />
          </div>
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white m-0">Teacher Audio Broadcast</h2>
              {isListening ? (
                <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-400 border border-rose-500/40">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" aria-hidden="true" />
                  LIVE CAPTIONING
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-400 border border-slate-700">
                  MIC MUTED
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 m-0">
              Speak naturally. Speech is transcribed to text captions in real time.
            </p>
          </div>
        </div>

        {/* Action Controls with minimum 44px touch targets */}
        <div className="w-full sm:w-auto flex items-center flex-wrap gap-2">
          <button
            type="button"
            id="export-transcript-btn"
            aria-label="Export classroom transcript to text file"
            onClick={exportTranscript}
            disabled={captions.length === 0}
            className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-300 text-xs font-medium border border-slate-700 transition-colors"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Export</span>
          </button>

          <button
            type="button"
            id="generate-ai-notes-btn"
            aria-label="Generate AI study notes from current lecture"
            onClick={onOpenNotes}
            disabled={captions.length === 0}
            className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-md transition-all"
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>AI Notes</span>
          </button>

          <button
            type="button"
            id="clear-captions-btn"
            aria-label="Clear all current classroom captions"
            onClick={onClearCaptions}
            disabled={captions.length === 0}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-rose-950/60 hover:text-rose-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-400 border border-slate-700 transition-colors"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Broadcast Control Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center bg-slate-950/70 p-3 sm:p-4 rounded-xl border border-slate-800">
        {/* Big Mic Button (44px+ touch target) */}
        <div className="md:col-span-4 flex items-center gap-2">
          <button
            type="button"
            id="mic-broadcast-toggle-btn"
            aria-label={isListening ? 'Stop Microphone Broadcast' : 'Start Microphone Broadcast'}
            onClick={toggleMic}
            className={`w-full min-h-[48px] flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl font-bold text-sm transition-all shadow-lg border ${
              isListening
                ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-500 shadow-rose-600/30'
                : 'bg-sky-500 hover:bg-sky-400 text-white border-sky-400 shadow-sky-500/20'
            }`}
          >
            {isListening ? (
              <>
                <MicOff className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Stop Broadcasting</span>
              </>
            ) : (
              <>
                <Mic className="w-5 h-5 shrink-0 animate-bounce" aria-hidden="true" />
                <span>Start Microphone</span>
              </>
            )}
          </button>

          {isListening && (
            <div 
              aria-label="Audio active soundwave"
              className="flex items-center gap-1 px-2.5 py-3 bg-slate-900 rounded-xl border border-slate-800 shrink-0"
            >
              <span className="soundwave-bar" />
              <span className="soundwave-bar" />
              <span className="soundwave-bar" />
              <span className="soundwave-bar" />
            </div>
          )}
        </div>

        {/* Teacher Name Input with explicit label */}
        <div className="md:col-span-4">
          <label htmlFor="teacher-name-input" className="block text-xs font-semibold text-slate-300 mb-1">
            Teacher / Speaker Name
          </label>
          <input
            id="teacher-name-input"
            type="text"
            value={teacherName}
            onChange={(e) => setTeacherName(e.target.value)}
            placeholder="e.g. Prof. Sharma"
            className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
          />
        </div>

        {/* Language Selector with explicit label */}
        <div className="md:col-span-4">
          <label htmlFor="classroom-language-select" className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            <span>Spoken Language</span>
          </label>
          <select
            id="classroom-language-select"
            value={currentLanguage}
            onChange={handleLanguageChange}
            className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
          >
            <option value="en-IN">English (India) - en-IN</option>
            <option value="hi-IN">Hindi (हिंदी) - hi-IN</option>
            <option value="en-US">English (US) - en-US</option>
          </select>
        </div>
      </div>

      {/* Speech Error Banner */}
      {speechError && (
        <div 
          role="alert"
          className="flex items-center gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
          <span>{speechError}</span>
        </div>
      )}

      {/* Live Interim Transcript Preview */}
      {isListening && (
        <div 
          role="region"
          aria-label="Real-time speech transcription preview"
          className="bg-slate-950/60 border border-sky-500/40 rounded-xl p-3.5 flex items-start gap-3"
        >
          <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-400 shrink-0 mt-0.5">
            <Volume2 className="w-4 h-4 animate-pulse" aria-hidden="true" />
          </div>
          <div className="flex-1">
            <div className="text-[11px] font-bold text-sky-400 uppercase tracking-wider mb-0.5">
              Live Speech Preview
            </div>
            <p className="text-sm sm:text-base font-medium text-slate-100 italic m-0">
              {interimText || 'Listening... start speaking into microphone'}
              <span className="inline-block w-1.5 h-4 ml-1 bg-sky-400 animate-pulse align-middle" aria-hidden="true" />
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
