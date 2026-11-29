import type { LectureSummary, CaptionEntry } from '../types';

/**
 * Escapes characters for PDF literal text strings
 */
function escapePdfText(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' '); // Map non-ASCII symbols to spaces or ascii equivalents
}

/**
 * Word wraps text to a specified maximum character width
 */
function wordWrap(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    if (!word) continue;
    if ((currentLine + ' ' + word).trim().length <= maxChars) {
      currentLine = (currentLine + ' ' + word).trim();
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines.length > 0 ? lines : [''];
}

/**
 * Generates a valid standard PDF 1.4 binary Blob from a LectureSummary and optional real-time transcript
 */
export function generateLectureNotesPDFBlob(summary: LectureSummary, captions?: CaptionEntry[]): Blob {
  const pageWidth = 595.28; // Standard A4 width in points
  const pageHeight = 841.89; // Standard A4 height in points
  const margin = 48;
  const contentWidth = pageWidth - margin * 2;
  const bottomMargin = 55;

  const pages: string[] = [];
  let currentOps: string[] = [];
  let currentY = pageHeight - margin;

  function checkPageBreak(requiredHeight: number) {
    if (currentY - requiredHeight < bottomMargin) {
      pages.push(currentOps.join('\n'));
      currentOps = [];
      currentY = pageHeight - margin;
      return true;
    }
    return false;
  }

  // --- First Page Header Banner ---
  currentOps.push(`q 0.08 0.12 0.22 rg 48 ${currentY - 50} ${contentWidth} 50 re f Q`);
  currentOps.push(`q 0.22 0.74 0.97 rg 48 ${currentY - 50} ${contentWidth} 3.5 re f Q`);
  currentOps.push(`BT /F2 16 Tf 1 1 1 rg 64 ${currentY - 26} Td (SignVani - Classroom AI Study Notes) Tj ET`);
  currentOps.push(`BT /F1 9 Tf 0.7 0.85 0.95 rg 64 ${currentY - 42} Td (Bi-Directional ISL & Speech Accessible Learning System) Tj ET`);
  currentY -= 72;

  // Lecture Topic
  checkPageBreak(50);
  const topicLines = wordWrap(`Topic: ${summary.topic}`, 68);
  for (let i = 0; i < topicLines.length; i++) {
    currentOps.push(`BT /F2 13 Tf 0.08 0.15 0.28 rg 48 ${currentY} Td (${escapePdfText(topicLines[i])}) Tj ET`);
    currentY -= 17;
  }

  const dateStr = new Date(summary.generatedAt).toLocaleString();
  currentOps.push(`BT /F1 9 Tf 0.45 0.45 0.45 rg 48 ${currentY} Td (Generated: ${escapePdfText(dateStr)}) Tj ET`);
  currentY -= 18;

  // Divider line
  currentOps.push(`q 0.82 0.85 0.90 rg 48 ${currentY} ${contentWidth} 1 re f Q`);
  currentY -= 20;

  // --- Section 1: Key Lecture Takeaways ---
  checkPageBreak(40);
  currentOps.push(`q 0.92 0.95 0.99 rg 48 ${currentY - 14} ${contentWidth} 18 re f Q`);
  currentOps.push(`BT /F2 11 Tf 0.08 0.35 0.65 rg 54 ${currentY - 10} Td (1. KEY LECTURE TAKEAWAYS) Tj ET`);
  currentY -= 26;

  for (const item of summary.summary) {
    const wrapped = wordWrap(item, 82);
    checkPageBreak(wrapped.length * 14 + 6);
    currentOps.push(`BT /F2 10 Tf 0.15 0.60 0.85 rg 54 ${currentY} Td (-) Tj ET`);
    for (let i = 0; i < wrapped.length; i++) {
      currentOps.push(`BT /F1 9.5 Tf 0.15 0.15 0.15 rg 66 ${currentY} Td (${escapePdfText(wrapped[i])}) Tj ET`);
      currentY -= 14;
    }
    currentY -= 3;
  }
  currentY -= 12;

  // --- Section 2: Vocabulary & Concepts Glossary ---
  if (summary.keyTerms && summary.keyTerms.length > 0) {
    checkPageBreak(40);
    currentOps.push(`q 0.92 0.95 0.99 rg 48 ${currentY - 14} ${contentWidth} 18 re f Q`);
    currentOps.push(`BT /F2 11 Tf 0.08 0.35 0.65 rg 54 ${currentY - 10} Td (2. VOCABULARY & KEY CONCEPTS) Tj ET`);
    currentY -= 26;

    for (const term of summary.keyTerms) {
      const wrappedDef = wordWrap(term.definition, 80);
      checkPageBreak(wrappedDef.length * 13 + 24);
      const boxHeight = wrappedDef.length * 13 + 18;
      currentOps.push(`q 0.96 0.97 0.99 rg 48 ${currentY - 12 - wrappedDef.length * 13} ${contentWidth} ${boxHeight} re f Q`);
      currentOps.push(`q 0.20 0.65 0.85 rg 48 ${currentY - 12 - wrappedDef.length * 13} 3 ${boxHeight} re f Q`);
      currentOps.push(`BT /F2 10 Tf 0.12 0.25 0.50 rg 58 ${currentY} Td (${escapePdfText(term.term)}) Tj ET`);
      currentY -= 14;
      for (const line of wrappedDef) {
        currentOps.push(`BT /F1 9 Tf 0.28 0.28 0.28 rg 58 ${currentY} Td (${escapePdfText(line)}) Tj ET`);
        currentY -= 13;
      }
      currentY -= 10;
    }
    currentY -= 12;
  }

  // --- Section 3: Review & Revision Questions ---
  if (summary.quizQuestions && summary.quizQuestions.length > 0) {
    checkPageBreak(40);
    currentOps.push(`q 0.92 0.95 0.99 rg 48 ${currentY - 14} ${contentWidth} 18 re f Q`);
    currentOps.push(`BT /F2 11 Tf 0.08 0.35 0.65 rg 54 ${currentY - 10} Td (3. REVISION QUIZ QUESTIONS) Tj ET`);
    currentY -= 26;

    for (let idx = 0; idx < summary.quizQuestions.length; idx++) {
      const q = summary.quizQuestions[idx];
      const wrappedQ = wordWrap(`${idx + 1}. ${q.question}`, 80);
      const wrappedA = wordWrap(`Answer: ${q.answer}`, 78);
      checkPageBreak((wrappedQ.length + wrappedA.length) * 13 + 18);

      for (const line of wrappedQ) {
        currentOps.push(`BT /F2 9.5 Tf 0.18 0.22 0.35 rg 54 ${currentY} Td (${escapePdfText(line)}) Tj ET`);
        currentY -= 13;
      }
      for (const line of wrappedA) {
        currentOps.push(`BT /F1 9 Tf 0.10 0.48 0.25 rg 64 ${currentY} Td (${escapePdfText(line)}) Tj ET`);
        currentY -= 13;
      }
      currentY -= 8;
    }
    currentY -= 12;
  }

  // --- Section 4: Live Verified Classroom Transcript Log ---
  if (captions && captions.length > 0) {
    checkPageBreak(40);
    currentOps.push(`q 0.92 0.95 0.99 rg 48 ${currentY - 14} ${contentWidth} 18 re f Q`);
    currentOps.push(`BT /F2 11 Tf 0.08 0.35 0.65 rg 54 ${currentY - 10} Td (4. LIVE CLASSROOM TRANSCRIPT LOG (${captions.length} STATEMENTS)) Tj ET`);
    currentY -= 26;

    for (const c of captions) {
      const timeStr = new Date(c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const roleBadge = c.role === 'teacher' ? '[TEACHER - VOICE]' : '[STUDENT - ISL SIGN]';
      const headerLine = `${timeStr} ${roleBadge} ${c.sender}:`;
      const wrappedText = wordWrap(c.text, 78);
      checkPageBreak((wrappedText.length + 1) * 12 + 12);

      currentOps.push(`BT /F2 8.5 Tf 0.20 0.30 0.50 rg 54 ${currentY} Td (${escapePdfText(headerLine)}) Tj ET`);
      currentY -= 12;
      for (const tLine of wrappedText) {
        currentOps.push(`BT /F1 8.5 Tf 0.15 0.15 0.15 rg 64 ${currentY} Td (${escapePdfText(tLine)}) Tj ET`);
        currentY -= 11;
      }
      currentY -= 4;
    }
  }

  // Push final page
  pages.push(currentOps.join('\n'));

  // --- Assemble Complete PDF 1.4 Binary Document ---
  const totalPages = pages.length;
  interface PdfObj {
    num: number;
    content: string;
  }
  const objects: PdfObj[] = [];
  let objCount = 0;

  function addObj(content: string): number {
    objCount++;
    objects.push({ num: objCount, content });
    return objCount;
  }

  // Obj 1: Catalog
  const catalogNum = addObj('<< /Type /Catalog /Pages 2 0 R >>');
  // Obj 2: Pages (placeholder)
  const pagesObjIndex = objects.length;
  addObj('');

  // Fonts
  const f1Num = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const f2Num = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageObjNums: number[] = [];

  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const pageNum = pIdx + 1;
    let streamContent = pages[pIdx];
    // Page footer
    streamContent += `\nq 0.82 0.85 0.90 rg 48 38 ${contentWidth} 1 re f Q\n`;
    streamContent += `BT /F1 8 Tf 0.45 0.45 0.45 rg 48 26 Td (SignVani Inclusive Classroom Accessibility - Page ${pageNum} of ${totalPages}) Tj ET\n`;

    const encoder = new TextEncoder();
    const streamBytes = encoder.encode(streamContent);
    const streamLen = streamBytes.length;

    // Content stream object
    const contentObjNum = addObj(`<< /Length ${streamLen} >>\nstream\n${streamContent}\nendstream`);

    // Page object
    const pageObjNum = addObj(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth.toFixed(2)} ${pageHeight.toFixed(2)}] /Contents ${contentObjNum} 0 R /Resources << /Font << /F1 ${f1Num} 0 R /F2 ${f2Num} 0 R >> >> >>`
    );
    pageObjNums.push(pageObjNum);
  }

  // Update Obj 2: Pages dictionary with kids
  const kidsStr = pageObjNums.map((n) => `${n} 0 R`).join(' ');
  objects[pagesObjIndex].content = `<< /Type /Pages /Count ${totalPages} /Kids [${kidsStr}] >>`;

  // Build binary string and cross-reference table
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const xrefOffsets: number[] = [];
  const encoder = new TextEncoder();

  for (const obj of objects) {
    xrefOffsets[obj.num] = encoder.encode(out).length;
    out += `${obj.num} 0 obj\n${obj.content}\nendobj\n`;
  }

  const startXref = encoder.encode(out).length;
  out += `xref\n0 ${objCount + 1}\n`;
  out += '0000000000 65535 f \n';
  for (let i = 1; i <= objCount; i++) {
    const offset = String(xrefOffsets[i]).padStart(10, '0');
    out += `${offset} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objCount + 1} /Root ${catalogNum} 0 R >>\n`;
  out += `startxref\n${startXref}\n%%EOF\n`;

  return new Blob([encoder.encode(out)], { type: 'application/pdf' });
}

/**
 * Initiates direct download of the PDF file in the user's browser
 */
export function downloadLectureNotesPDF(summary: LectureSummary, captions?: CaptionEntry[], filename?: string): void {
  const blob = generateLectureNotesPDFBlob(summary, captions);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const dateStr = new Date(summary.generatedAt).toISOString().slice(0, 10);
  link.download = filename || `lecture_notes_${dateStr}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Opens a dedicated printable window with formatted print CSS and prompts window.print() (Save as PDF)
 */
export function printLectureNotes(summary: LectureSummary, captions?: CaptionEntry[]): void {
  const dateStr = new Date(summary.generatedAt).toLocaleString();
  const printWindow = window.open('', '_blank', 'width=850,height=900');
  if (!printWindow) return;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Lecture Notes - ${summary.topic}</title>
  <style>
    @page {
      size: A4;
      margin: 20mm;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #1e293b;
      line-height: 1.5;
      padding: 24px;
      margin: 0;
      background: #ffffff;
    }
    .header {
      background: linear-gradient(135deg, #0f172a, #1e293b);
      color: #ffffff;
      padding: 24px;
      border-radius: 12px;
      margin-bottom: 24px;
      border-left: 6px solid #38bdf8;
    }
    .header h1 {
      margin: 0 0 6px 0;
      font-size: 20px;
      font-weight: 700;
      color: #ffffff;
    }
    .header .subtitle {
      font-size: 13px;
      color: #94a3b8;
      margin: 0;
    }
    .section {
      margin-bottom: 24px;
      page-break-inside: avoid;
    }
    .section-title {
      font-size: 15px;
      font-weight: 700;
      color: #0369a1;
      border-bottom: 2px solid #e0f2fe;
      padding-bottom: 6px;
      margin-bottom: 12px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .takeaway-item {
      padding: 8px 12px;
      margin-bottom: 8px;
      background: #f8fafc;
      border-left: 3px solid #38bdf8;
      border-radius: 4px;
      font-size: 13px;
    }
    .term-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-left: 3px solid #6366f1;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 10px;
      page-break-inside: avoid;
    }
    .term-name {
      font-weight: 700;
      font-size: 13px;
      color: #4338ca;
      margin-bottom: 3px;
    }
    .term-def {
      font-size: 12px;
      color: #475569;
      margin: 0;
    }
    .quiz-card {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-left: 3px solid #22c55e;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 10px;
      page-break-inside: avoid;
    }
    .quiz-question {
      font-weight: 600;
      font-size: 13px;
      color: #166534;
      margin-bottom: 4px;
    }
    .quiz-answer {
      font-size: 12px;
      color: #374151;
      background: #ffffff;
      padding: 6px 10px;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
    }
    .transcript-entry {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 8px 12px;
      margin-bottom: 8px;
      font-size: 12px;
    }
    .transcript-meta {
      font-weight: 700;
      color: #0369a1;
      margin-bottom: 2px;
      font-size: 11px;
    }
    .footer {
      margin-top: 30px;
      border-top: 1px solid #e2e8f0;
      padding-top: 12px;
      font-size: 11px;
      color: #94a3b8;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>SignVani - Classroom Study Notes</h1>
    <p class="subtitle">Lecture Topic: <strong>${summary.topic}</strong> &bull; Generated: ${dateStr}</p>
  </div>

  <div class="section">
    <div class="section-title">1. Key Lecture Takeaways</div>
    ${summary.summary.map((s) => `<div class="takeaway-item">&bull; ${s}</div>`).join('')}
  </div>

  <div class="section">
    <div class="section-title">2. Vocabulary & Key Concepts</div>
    ${summary.keyTerms
      .map(
        (k) => `<div class="term-card">
        <div class="term-name">${k.term}</div>
        <p class="term-def">${k.definition}</p>
      </div>`
      )
      .join('')}
  </div>

  <div class="section">
    <div class="section-title">3. Revision Quiz Questions</div>
    ${summary.quizQuestions
      .map(
        (q, i) => `<div class="quiz-card">
        <div class="quiz-question">${i + 1}. ${q.question}</div>
        <div class="quiz-answer"><strong>Answer: </strong>${q.answer}</div>
      </div>`
      )
      .join('')}
  </div>

  ${
    captions && captions.length > 0
      ? `<div class="section">
    <div class="section-title">4. Real-Time Classroom Transcript Log (${captions.length} Statements)</div>
    ${captions
      .map(
        (c) => `<div class="transcript-entry">
        <div class="transcript-meta">[${new Date(c.timestamp).toLocaleTimeString()}] ${c.sender} (${c.type.toUpperCase()}):</div>
        <div>${c.text}</div>
      </div>`
      )
      .join('')}
  </div>`
      : ''
  }

  <div class="footer">
    <span>SignVani Inclusive Classroom Learning System</span>
    <span>A4 Study Sheet</span>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 300);
    };
  </script>
</body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

/**
 * Downloads notes formatted as Markdown (.md)
 */
export function downloadLectureNotesMarkdown(summary: LectureSummary, captions?: CaptionEntry[], filename?: string): void {
  let content = `# Lecture Summary: ${summary.topic}
Generated: ${new Date(summary.generatedAt).toLocaleString()}

## Key Takeaways
${summary.summary.map((s) => `- ${s}`).join('\n')}

## Vocabulary & Key Terms
${summary.keyTerms.map((k) => `### ${k.term}\n${k.definition}`).join('\n\n')}

## Review Questions
${summary.quizQuestions.map((q, i) => `${i + 1}. ${q.question}\nAnswer: ${q.answer}`).join('\n\n')}
`;

  if (captions && captions.length > 0) {
    content += `\n## Real-Time Classroom Transcript Log (${captions.length} Statements)\n\n`;
    content += captions
      .map((c) => `- **[${new Date(c.timestamp).toLocaleTimeString()}] ${c.sender} (${c.type})**: ${c.text}`)
      .join('\n');
    content += '\n';
  }

  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const dateStr = new Date(summary.generatedAt).toISOString().slice(0, 10);
  link.download = filename || `lecture_notes_${dateStr}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Downloads notes formatted as clean Plain Text (.txt)
 */
export function downloadLectureNotesText(summary: LectureSummary, captions?: CaptionEntry[], filename?: string): void {
  let content = `SIGNVANI INCLUSIVE CLASSROOM - STUDY NOTES
Topic: ${summary.topic}
Generated: ${new Date(summary.generatedAt).toLocaleString()}
============================================================

1. KEY LECTURE TAKEAWAYS:
${summary.summary.map((s, i) => `  ${i + 1}. ${s}`).join('\n')}

2. VOCABULARY & KEY CONCEPTS:
${summary.keyTerms.map((k) => `  * ${k.term}:\n    ${k.definition}`).join('\n\n')}

3. REVISION QUIZ QUESTIONS:
${summary.quizQuestions.map((q, i) => `  Q${i + 1}: ${q.question}\n  A: ${q.answer}`).join('\n\n')}
============================================================
`;

  if (captions && captions.length > 0) {
    content += `\n4. CLASSROOM TRANSCRIPT LOG (${captions.length} STATEMENTS):\n`;
    content += captions
      .map((c) => `[${new Date(c.timestamp).toLocaleTimeString()}] ${c.sender} (${c.type}): ${c.text}`)
      .join('\n');
    content += '\n============================================================\n';
  }

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const dateStr = new Date(summary.generatedAt).toISOString().slice(0, 10);
  link.download = filename || `lecture_notes_${dateStr}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
