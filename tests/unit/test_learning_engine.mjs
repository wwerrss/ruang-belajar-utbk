import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  evaluateMastery,
  evaluateQuestionAnswer,
  isAnswerProvided,
  buildDiagnosticQuestions,
  evaluateDiagnostic,
  buildLearningPathRecommendations,
  computeNextReview,
  snoozeReviewDate,
  filterByPeriod
} from '../../static/js/learning/engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'static/data/catalog-bundle.json'), 'utf8'));
const qIndex = JSON.parse(fs.readFileSync(path.join(root, 'static/data/question-index.json'), 'utf8'));
const questions = qIndex.questions;

test('evaluateMastery respects evidence thresholds and hint assistance', () => {
  assert.equal(evaluateMastery([]).code, 'no_evidence');
  assert.equal(evaluateMastery([{ is_correct: true, hint_level: 0 }]).code, 'needs_evidence');
  assert.equal(
    evaluateMastery([
      { is_correct: true, hint_level: 2 },
      { is_correct: true, hint_level: 1 }
    ]).code,
    'developing'
  );
  assert.equal(
    evaluateMastery([
      { is_correct: true, hint_level: 0 },
      { is_correct: true, hint_level: 0 }
    ]).code,
    'mastered'
  );
});

test('evaluateQuestionAnswer handles all 4 UTBK-SNBT question formats accurately', () => {
  const tblQ = questions.find((q) => q.type === 'complex_table');
  const msQ = questions.find((q) => q.type === 'multi_select');
  const saQ = questions.find((q) => q.type === 'short_answer');
  assert.ok(tblQ && msQ && saQ);

  assert.equal(evaluateQuestionAnswer(tblQ, tblQ.answer_key).isCorrect, true);
  assert.equal(isAnswerProvided(tblQ, { [tblQ.statements[0].id]: tblQ.columns[0] }), false);

  assert.equal(evaluateQuestionAnswer(msQ, msQ.answer_key).isCorrect, true);
  assert.equal(evaluateQuestionAnswer(msQ, [msQ.answer_key[0]]).isCorrect, false);

  assert.equal(evaluateQuestionAnswer(saQ, `  ${saQ.answer_key}  `).isCorrect, true);
  assert.equal(evaluateQuestionAnswer({ type: 'short_answer', answer_key: '12.5', acceptable_answers: ['12,5'] }, '12,5').isCorrect, true);
});

test('evaluateDiagnostic flags incomplete attempts and provides transparent limitation note', () => {
  const diagQs = buildDiagnosticQuestions(questions, catalog.exam_config, 1);
  assert.equal(diagQs.length, 7);

  const partial = evaluateDiagnostic(
    {
      questionIds: diagQs.map((q) => q.id),
      answers: { [diagQs[0].id]: diagQs[0].answer_key, [diagQs[1].id]: 'Z' }
    },
    questions,
    catalog.exam_config
  );
  assert.equal(partial.isIncomplete, true);
  assert.equal(partial.answeredCount, 2);
  assert.equal(partial.totalCorrect, 1);
  assert.match(partial.limitationNote, /bukan skor IRT/i);
});

test('buildLearningPathRecommendations caps at 3 items and always includes reasons', () => {
  const recsNew = buildLearningPathRecommendations({
    catalog,
    answers: [],
    completedLessons: [],
    mistakes: [],
    diagnostics: [],
    reviews: []
  });
  assert.ok(recsNew.length >= 1 && recsNew.length <= 3);
  assert.ok(recsNew.some((r) => r.type === 'diagnostic'));
  for (const r of recsNew) {
    assert.ok(r.reason && r.reason.length > 10, 'Every recommendation must include a clear reason');
  }
});

test('spaced repetition scheduler resets on wrong answer and snoozes forward cleanly', () => {
  const now = '2026-12-13T09:00:00.000Z';
  const wrongNext = computeNextReview({ interval_step: 2 }, { isCorrect: false, nowIso: now });
  assert.equal(wrongNext.interval_days, 1);
  const rightNext = computeNextReview({ interval_step: 0 }, { isCorrect: true, hintLevel: 0, nowIso: now });
  assert.equal(rightNext.interval_days, 3);
  const snoozed = snoozeReviewDate(now, 2, now);
  assert.equal(snoozed.slice(0, 10), '2026-12-15');
});

test('filterByPeriod filters records accurately', () => {
  const now = '2026-12-13T09:00:00.000Z';
  const rows = [
    { id: '1', timestamp: '2026-12-12T09:00:00.000Z' },
    { id: '2', timestamp: '2026-11-01T09:00:00.000Z' }
  ];
  assert.equal(filterByPeriod(rows, '7', 'timestamp', now).length, 1);
  assert.equal(filterByPeriod(rows, 'all', 'timestamp', now).length, 2);
});
