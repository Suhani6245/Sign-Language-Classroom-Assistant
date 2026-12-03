import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeClassroomTranscript } from '../src/services/summaryService.ts';

test('summarizes student speech as voice rather than an ISL sign', () => {
  const summary = summarizeClassroomTranscript([
    {
      id: 'student-speech',
      sender: 'Asha',
      role: 'student',
      type: 'speech',
      text: 'I have a question about this topic.',
      timestamp: Date.now(),
    },
  ]);

  assert.ok(summary.summary.some((point) => point.includes('via spoken voice')));
  assert.ok(!summary.summary.some((point) => point.includes('actively engaged via Indian Sign Language')));
});

test('summarizes mixed student voice and sign contributions accurately', () => {
  const summary = summarizeClassroomTranscript([
    {
      id: 'student-speech',
      sender: 'Asha',
      role: 'student',
      type: 'speech',
      text: 'I have a question about this topic.',
      timestamp: Date.now(),
    },
    {
      id: 'student-sign',
      sender: 'Asha (ISL)',
      role: 'student',
      type: 'sign',
      text: 'Please repeat.',
      timestamp: Date.now(),
    },
  ]);

  assert.ok(summary.summary.some((point) => point.includes('via speech and Indian Sign Language')));
});
