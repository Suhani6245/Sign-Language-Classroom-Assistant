import React, { useState } from 'react';
import type { CaptionEntry } from '../types';
import { 
  Mic, 
  HandMetal, 
  Search, 
  Clock, 
  CheckCircle2, 
  Copy, 
  Check, 
  Layers,
  Sparkles
} from 'lucide-react';

interface StudentPanelProps {
  captions: CaptionEntry[];
  interimCaption?: CaptionEntry | null;
}

export const StudentPanel: React.FC<StudentPanelProps> = ({
  captions,
  interimCaption,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Filter captions by search query
  const filteredCaptions = searchQuery.trim()
    ? captions.filter(
        (c) =>
          c.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.sender.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : captions;

  // Render latest utterance at the top (reverse chronological order)
  const reversedCaptions = [...filteredCaptions].reverse();

  return (
    <section 
      aria-label="Live Classroom Captions Stream"
      className="flex-1 flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl min-h-[450px]"
    >
      {/* Header bar */}
      <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-sky-400" aria-hidden="true" />
          <h2 className="text-sm font-bold text-white m-0 uppercase tracking-wider">
            Live Captions Stream
          </h2>
          <span 
            aria-label={`${captions.length} total utterances recorded`}
            className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono font-medium border border-slate-700"
          >
            {captions.length} statements
          </span>
        </div>

        {/* Search bar with explicit label */}
        <div className="w-full sm:w-auto flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <label htmlFor="caption-search-input" className="sr-only">
              Search classroom transcript
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              id="caption-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search transcript..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 min-h-[44px]"
            />
          </div>
        </div>
      </div>

      {/* Main Captions Area: LATEST UTTERANCE ON TOP */}
      <div 
        role="region"
        aria-live="polite"
        aria-atomic="false"
        className="flex-1 p-3 sm:p-4 overflow-y-auto space-y-3.5 max-h-[55vh] sm:max-h-[620px] scroll-smooth"
      >
        {/* Interim live preview banner at the very top if speaking */}
        {interimCaption && (
          <div 
            role="status"
            aria-label="Active speaker live interim caption"
            className="p-4 rounded-xl bg-sky-950/40 border-2 border-sky-500/60 shadow-lg shadow-sky-500/10 animate-pulse"
          >
            <div className="text-xs font-bold text-sky-400 uppercase tracking-wider mb-1.5 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-ping" aria-hidden="true" />
              <span>LIVE: {interimCaption.sender} is speaking...</span>
            </div>
            <p className="text-base sm:text-lg font-medium text-sky-100 italic m-0">
              {interimCaption.text}
              <span className="inline-block w-2 h-5 ml-1.5 bg-sky-400 animate-pulse align-middle" aria-hidden="true" />
            </p>
          </div>
        )}

        {reversedCaptions.length === 0 && !interimCaption ? (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center p-6 sm:p-8">
            <div className="w-16 h-16 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center mb-3 text-sky-400">
              <HandMetal className="w-8 h-8" aria-hidden="true" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-200 mb-1">
              Captions will appear here
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 max-w-sm">
              As the teacher speaks into the microphone or students perform ISL gestures, captions stream in real time with the newest on top.
            </p>
          </div>
        ) : (
          reversedCaptions.map((caption, index) => {
            const isTeacher = caption.role === 'teacher';
            const isSpeech = caption.type === 'speech';
            const isLatest = index === 0 && !interimCaption;

            return (
              <article
                key={caption.id}
                className={`group p-4 rounded-xl border transition-all ${
                  isLatest
                    ? 'bg-slate-900 border-sky-500/70 shadow-lg shadow-sky-500/5 ring-1 ring-sky-500/30'
                    : isTeacher
                    ? 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                    : 'bg-emerald-950/20 border-emerald-800/40 hover:border-emerald-700/60'
                }`}
              >
                {/* Meta header (Speaker, Role, Timestamp, Confidence, Copy) */}
                <div className="flex items-center justify-between text-xs mb-2">
                  <div className="flex items-center flex-wrap gap-2">
                    {isLatest && (
                      <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-500 text-white shadow-sm">
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                        LATEST
                      </span>
                    )}

                    {isSpeech ? (
                      <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                        <Mic className="w-3 h-3" aria-hidden="true" />
                        {caption.sender} (Voice)
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        <HandMetal className="w-3 h-3" aria-hidden="true" />
                        {caption.sender} (ISL Sign)
                      </span>
                    )}

                    <span className="text-slate-400 flex items-center gap-1 font-mono text-[11px]">
                      <Clock className="w-3 h-3 text-slate-500" aria-hidden="true" />
                      {new Date(caption.timestamp).toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit', 
                        second: '2-digit' 
                      })}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {caption.confidence && (
                      <span 
                        className="text-slate-400 text-[11px] flex items-center gap-1 font-mono" 
                        title={`${caption.type === 'sign' ? 'Frame consistency' : 'Speech recognition confidence'}: ${Math.round(caption.confidence * 100)}%`}
                      >
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                        {Math.round(caption.confidence * 100)}%
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label="Copy caption statement"
                      onClick={() => copyText(caption.text, caption.id)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
                    >
                      {copiedId === caption.id ? (
                        <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Caption Text: Clean, large, highly readable responsive font */}
                <p className="text-base sm:text-lg font-medium leading-relaxed text-slate-100 m-0 break-words">
                  {caption.text}
                </p>
              </article>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
        <div>
          Showing {reversedCaptions.length} statements (Newest at top)
        </div>
        <div className="text-[11px] text-sky-400 font-medium">
          Auto-synchronized with classroom
        </div>
      </div>
    </section>
  );
};
