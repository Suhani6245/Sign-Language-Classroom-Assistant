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
  FileDown
} from 'lucide-react';
import type { CaptionEntry, LectureSummary } from '../types';
import { 
  downloadLectureNotesPDF, 
  printLectureNotes, 
  downloadLectureNotesMarkdown, 
  downloadLectureNotesText 
} from '../services/pdfService';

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
        setSummary(data.summary);
      } else {
        generateLocalSummary(captions);
      }
    } catch {
      generateLocalSummary(captions);
    } finally {
      setIsGenerating(false);
    }
  };

  const generateLocalSummary = (entries: CaptionEntry[]) => {
    const sentences = entries.map((c) => c.text);
    const speechCaptions = entries.filter((c) => c.role === 'teacher').map((c) => c.text);
    const signCaptions = entries.filter((c) => c.role === 'student').map((c) => `${c.sender}: ${c.text}`);

    const mockSummary: LectureSummary = {
      topic: sentences[0] ? sentences[0].slice(0, 45) + '...' : 'Classroom Interactive Session',
      summary: [
        `Covered primary lecture concepts with ${entries.length} total spoken and signed contributions.`,
        `Identified ${signCaptions.length} student sign-language questions and clarifications during class.`,
        `Core lecture highlights: ${speechCaptions.slice(0, 3).join('. ') || 'Lecture dialogue active.'}`,
        'High student engagement with accessible real-time Indian Sign Language participation.',
      ],
      keyTerms: [
        {
          term: 'Indian Sign Language (ISL)',
          definition: 'Visual-gestural language standard used across India by deaf individuals with distinctive grammar and two-handed finger spelling.',
        },
        {
          term: 'Real-Time Speech-to-Text (STT)',
          definition: 'Low-latency conversion of acoustic classroom voice streams into synchronized on-screen visual captions.',
        },
        {
          term: 'Bi-Directional Accessibility',
          definition: 'Two-way classroom communication enabling hearing teachers to be read by deaf students, and signing students to be heard aloud via text-to-speech.',
        },
      ],
      quizQuestions: [
        {
          question: 'What is the primary benefit of bi-directional speech and sign translation in inclusive classrooms?',
          answer: 'It allows deaf students to both follow teacher lectures in real time and ask questions using sign language that teachers can hear aloud.',
        },
        {
          question: 'Why are MediaPipe hand landmarks advantageous for student privacy?',
          answer: 'Only numerical coordinate vectors (x, y, z) are analyzed on-device; raw video frames do not need to be stored or sent across remote servers.',
        },
      ],
      generatedAt: Date.now(),
    };

    setSummary(mockSummary);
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
    downloadLectureNotesPDF(summary);
  };

  const handlePrintPDF = () => {
    if (!summary) return;
    printLectureNotes(summary);
  };

  const handleDownloadMarkdown = () => {
    if (!summary) return;
    downloadLectureNotesMarkdown(summary);
  };

  const handleDownloadText = () => {
    if (!summary) return;
    downloadLectureNotesText(summary);
  };

  return (
    <div 
      role="dialog"
      aria-modal="true"
      aria-label="AI Lecture Copilot and Study Notes"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div 
              aria-hidden="true" 
              className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0"
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white m-0">
                AI Lecture Study Notes
              </h2>
              <p className="text-xs text-slate-400 m-0">
                Automated takeaways, vocabulary glossary, and revision quiz.
              </p>
            </div>
          </div>

          <button
            type="button"
            id="close-notes-modal-btn"
            aria-label="Close Study Notes Modal"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors border border-slate-700/60"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Action Bar */}
        <div className="px-4 py-3 bg-slate-950/60 border-b border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            Source: <strong className="text-slate-200">{captions.length} utterances</strong>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {summary && (
              <>
                {/* Download Direct PDF (.pdf) */}
                <button
                  type="button"
                  id="download-pdf-btn"
                  aria-label="Download Notes as PDF document"
                  onClick={handleDownloadPDF}
                  className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-bold shadow-md shadow-rose-600/20 border border-rose-500 transition-all"
                  title="Direct Download PDF (.pdf)"
                >
                  <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Download PDF</span>
                </button>

                {/* Print / Save as PDF */}
                <button
                  type="button"
                  id="print-pdf-btn"
                  aria-label="Print or Save notes as PDF"
                  onClick={handlePrintPDF}
                  className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
                  title="Print formatted sheet / Browser Save as PDF"
                >
                  <Printer className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                  <span>Print / PDF</span>
                </button>

                {/* Download Markdown (.md) */}
                <button
                  type="button"
                  id="download-md-btn"
                  aria-label="Download Notes as Markdown file"
                  onClick={handleDownloadMarkdown}
                  className="min-h-[44px] flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
                  title="Download Markdown (.md)"
                >
                  <Download className="w-4 h-4 text-indigo-400 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">.md</span>
                </button>

                {/* Download Plain Text (.txt) */}
                <button
                  type="button"
                  id="download-txt-btn"
                  aria-label="Download Notes as Plain Text file"
                  onClick={handleDownloadText}
                  className="min-h-[44px] flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
                  title="Download Text (.txt)"
                >
                  <FileText className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">.txt</span>
                </button>

                {/* Copy Notes */}
                <button
                  type="button"
                  id="copy-notes-btn"
                  aria-label="Copy Notes to clipboard in Markdown"
                  onClick={copyNotes}
                  className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
                  title="Copy to clipboard"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" /> : <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              id="generate-notes-action-btn"
              aria-label={isGenerating ? 'Analyzing transcript with AI' : summary ? 'Regenerate Study Notes' : 'Generate Study Notes'}
              onClick={generateNotes}
              disabled={isGenerating || captions.length === 0}
              className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 disabled:opacity-40 text-white text-xs font-bold shadow-md transition-all border border-indigo-500"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Analyzing with AI...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>{summary ? 'Regenerate Notes' : 'Generate Notes'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {error && (
            <div 
              role="alert"
              className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs"
            >
              {error}
            </div>
          )}

          {!summary && !isGenerating && (
            <div className="text-center py-10">
              <div 
                aria-hidden="true"
                className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto mb-3 text-indigo-400"
              >
                <FileText className="w-7 h-7" />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-200 mb-1">
                No Lecture Notes Generated Yet
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto mb-4">
                Click "Generate Notes" above to turn the classroom transcript into concise takeaways, vocabulary definitions, and quiz questions.
              </p>
            </div>
          )}

          {summary && (
            <>
              {/* Lecture Title Card */}
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold text-sky-400 uppercase tracking-wider block mb-1">
                    Session Topic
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
                  <span>Key Lecture Takeaways</span>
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
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2 mb-2.5">
                  <BookOpen className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  <span>Vocabulary Glossary</span>
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {summary.keyTerms.map((term, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-950/50 border border-slate-800/80"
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

              {/* Review Quiz Questions */}
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2 mb-2.5">
                  <HelpCircle className="w-4 h-4 text-indigo-400" aria-hidden="true" />
                  <span>Revision Questions</span>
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
            </>
          )}
        </div>
      </div>
    </div>
  );
};
