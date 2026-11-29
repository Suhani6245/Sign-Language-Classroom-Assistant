import React, { useState } from 'react';
import { 
  X, 
  Sparkles, 
  BookOpen, 
  HelpCircle, 
  Download, 
  FileText, 
  CheckCircle, 
  Copy, 
  Check, 
  Loader2, 
  Printer, 
  FileDown,
  MessageSquare
} from 'lucide-react';
import type { CaptionEntry, LectureSummary } from '../types';
import { 
  downloadLectureNotesPDF, 
  printLectureNotes, 
  downloadLectureNotesMarkdown, 
  downloadLectureNotesText 
} from '../services/pdfService';
import { summarizeClassroomTranscript } from '../services/summaryService';

interface LectureNotesProps {
  isOpen: boolean;
  onClose: () => void;
  captions: CaptionEntry[];
}

export const LectureNotes: React.FC<LectureNotesProps> = ({
  isOpen,
  onClose,
  captions,
}) => {
  const [summary, setSummary] = useState<LectureSummary | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const generateNotes = async () => {
    if (captions.length === 0) {
      setError('No captions available yet. Have the teacher speak or student sign first.');
      return;
    }

    setIsGenerating(true);
    setError(null);

    const fullText = captions.map((c) => `${c.sender}: ${c.text}`).join('\n');

    try {
      const res = await fetch('/api/ai/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: fullText }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.summary && data.summary.summary && data.summary.summary.length > 0) {
          setSummary(data.summary);
        } else {
          setSummary(summarizeClassroomTranscript(captions));
        }
      } else {
        setSummary(summarizeClassroomTranscript(captions));
      }
    } catch {
      setSummary(summarizeClassroomTranscript(captions));
    } finally {
      setIsGenerating(false);
    }
  };

  const copyNotes = () => {
    if (!summary) return;
    const content = `# Lecture Summary: ${summary.topic}
Generated: ${new Date(summary.generatedAt).toLocaleString()}

## Key Takeaways
${summary.summary.map((s) => `- ${s}`).join('\n')}

## Vocabulary & Key Terms
${summary.keyTerms.map((k) => `### ${k.term}\n${k.definition}`).join('\n\n')}

## Review Questions
${summary.quizQuestions.map((q, i) => `${i + 1}. ${q.question}\nAnswer: ${q.answer}`).join('\n\n')}
`;
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPDF = () => {
    if (!summary) return;
    downloadLectureNotesPDF(summary, captions);
  };

  const handlePrintPDF = () => {
    if (!summary) return;
    printLectureNotes(summary, captions);
  };

  const handleDownloadMarkdown = () => {
    if (!summary) return;
    downloadLectureNotesMarkdown(summary, captions);
  };

  const handleDownloadText = () => {
    if (!summary) return;
    downloadLectureNotesText(summary, captions);
  };

  return (
    <div 
      role="dialog"
      aria-modal="true"
      aria-label="AI Lecture Copilot and Study Notes"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div 
              aria-hidden="true"
              className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0"
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white m-0">
                Classroom AI Study Notes
              </h2>
              <p className="text-xs text-slate-400 m-0">
                Synthesizes spoken lecture and Indian Sign Language dialogue into revision notes & PDF
              </p>
            </div>
          </div>
          <button
            type="button"
            id="close-ai-notes-modal-btn"
            aria-label="Close Study Notes modal"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="p-3 sm:p-4 bg-slate-950/40 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="generate-summary-btn"
              aria-label={isGenerating ? 'Analyzing classroom dialogue with AI' : 'Generate notes from current transcript'}
              onClick={generateNotes}
              disabled={isGenerating || captions.length === 0}
              className="min-h-[44px] flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm shadow-md transition-all border border-indigo-500/40"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Synthesizing Transcript...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Generate AI Notes ({captions.length} statements)</span>
                </>
              )}
            </button>
          </div>

          {summary && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Native Binary PDF 1.4 Download Button */}
              <button
                type="button"
                id="download-pdf-notes-btn"
                aria-label="Download standard PDF 1.4 study notes"
                onClick={handleDownloadPDF}
                className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md shadow-rose-600/20 transition-all border border-rose-500"
                title="Download Standard PDF Document"
              >
                <FileDown className="w-4 h-4" aria-hidden="true" />
                <span>Download PDF</span>
              </button>

              {/* Print / Save as PDF Button */}
              <button
                type="button"
                id="print-pdf-notes-btn"
                aria-label="Print study notes or save to PDF via system printer"
                onClick={handlePrintPDF}
                className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
                title="Print / Save via browser print dialog"
              >
                <Printer className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span className="hidden sm:inline">Print / Save</span>
              </button>

              {/* Markdown Download Button */}
              <button
                type="button"
                id="download-md-notes-btn"
                aria-label="Download notes in Markdown format"
                onClick={handleDownloadMarkdown}
                className="min-h-[44px] flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition-colors"
                title="Export as Markdown .md"
              >
                <FileText className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <span className="hidden md:inline">MD</span>
              </button>

              {/* Plain Text Download Button */}
              <button
                type="button"
                id="download-txt-notes-btn"
                aria-label="Download notes in plain text format"
                onClick={handleDownloadText}
                className="min-h-[44px] flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition-colors"
                title="Export as Text .txt"
              >
                <Download className="w-4 h-4 text-slate-400" aria-hidden="true" />
                <span className="hidden md:inline">TXT</span>
              </button>

              {/* Copy to Clipboard Button */}
              <button
                type="button"
                id="copy-notes-clipboard-btn"
                aria-label={copied ? 'Notes copied to clipboard' : 'Copy notes to clipboard'}
                onClick={copyNotes}
                className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {error && (
            <div 
              role="alert" 
              className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs sm:text-sm"
            >
              {error}
            </div>
          )}

          {!summary && !isGenerating && (
            <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400">
              <div 
                aria-hidden="true"
                className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-3 text-indigo-400"
              >
                <FileText className="w-7 h-7" />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-200 mb-1">
                No Notes Generated Yet
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mb-4">
                Click &ldquo;Generate AI Notes&rdquo; above to synthesize spoken lectures and student ISL gestures into structured study sheets and downloadable PDF.
              </p>
              <div className="text-[11px] text-slate-500 font-mono">
                {captions.length} statements currently recorded in live transcript
              </div>
            </div>
          )}

          {isGenerating && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mb-3" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-200 m-0">Analyzing transcript...</p>
              <p className="text-xs text-slate-400 m-0 mt-1">Extracting topics, key explanations, student doubts, and quiz questions.</p>
            </div>
          )}

          {summary && (
            <>
              {/* Lecture Topic Banner */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-sky-950/60 via-indigo-950/60 to-slate-900 border border-sky-800/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md">
                <div>
                  <span className="text-[11px] font-bold text-sky-400 uppercase tracking-wider block mb-1">
                    Lecture Topic
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-white m-0">
                    {summary.topic}
                  </h3>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <span className="text-[11px] px-2.5 py-1 rounded-lg font-semibold bg-rose-500/10 text-rose-300 border border-rose-500/30 flex items-center gap-1">
                    <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>PDF Ready</span>
                  </span>
                  <span className="text-[11px] px-2.5 py-1 rounded-lg font-semibold bg-sky-500/10 text-sky-300 border border-sky-500/30 flex items-center gap-1">
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Downloadable</span>
                  </span>
                </div>
              </div>

              {/* Key Takeaways */}
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2 mb-2.5">
                  <CheckCircle className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  <span>Key Lecture Takeaways (Important Points)</span>
                </h4>
                <div className="space-y-2">
                  {summary.summary.map((point, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-slate-950/50 border border-slate-800/80 text-xs sm:text-sm text-slate-200 leading-relaxed flex items-start gap-2.5"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-2 shrink-0" aria-hidden="true" />
                      <span>{point}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Vocabulary Glossary */}
              {summary.keyTerms && summary.keyTerms.length > 0 && (
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2 mb-2.5">
                    <BookOpen className="w-4 h-4 text-amber-400" aria-hidden="true" />
                    <span>Vocabulary & Concepts Glossary</span>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {summary.keyTerms.map((term, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-slate-950/50 border border-slate-800/80 border-l-4 border-l-amber-500/70"
                      >
                        <div className="font-bold text-xs text-amber-300 mb-1">
                          {term.term}
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed m-0">
                          {term.definition}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Review Quiz Questions */}
              {summary.quizQuestions && summary.quizQuestions.length > 0 && (
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2 mb-2.5">
                    <HelpCircle className="w-4 h-4 text-indigo-400" aria-hidden="true" />
                    <span>Revision Questions & Answers</span>
                  </h4>
                  <div className="space-y-3">
                    {summary.quizQuestions.map((q, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-indigo-950/20 border border-indigo-900/40"
                      >
                        <div className="text-xs font-semibold text-indigo-200 mb-1.5">
                          {idx + 1}. {q.question}
                        </div>
                        <div className="text-xs text-slate-400 bg-slate-950/60 p-2.5 rounded-lg border border-slate-800/80">
                          <strong className="text-emerald-400 font-semibold">Answer: </strong>
                          {q.answer}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Included Transcript Feed Summary */}
              {captions.length > 0 && (
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2 mb-2.5">
                    <MessageSquare className="w-4 h-4 text-sky-400" aria-hidden="true" />
                    <span>Verified Session Transcript Log ({captions.length} statements included in PDF)</span>
                  </h4>
                  <div className="max-h-48 overflow-y-auto space-y-1.5 p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-xs">
                    {captions.map((c) => (
                      <div key={c.id} className="flex items-start gap-2 text-slate-300">
                        <span className="text-[10px] text-slate-500 font-mono shrink-0">
                          {new Date(c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                        <span className={`font-semibold shrink-0 ${c.role === 'teacher' ? 'text-sky-400' : 'text-indigo-400'}`}>
                          {c.sender}:
                        </span>
                        <span className="text-slate-300">{c.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
