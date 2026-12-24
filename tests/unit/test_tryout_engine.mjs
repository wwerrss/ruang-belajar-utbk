import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  formatClock,
  selectTryoutQuestions,
  createTryoutAttempt,
  computeRemainingSeconds,
  summarizeAttemptCounts,
  advanceTryoutBlock,
  finalizeTryoutAttempt
} from '../../static/js/learning/tryout-engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'static/data/catalog-bundle.json'), 'utf8'));
const qIndex = JSON.parse(fs.readFileSync(path.join(root, 'static/data/question-index.json'), 'utf8'));
const tryoutCatalog = JSON.parse(fs.readFileSync(path.join(root, 'static/data/tryout-catalog.json'), 'utf8'));

test('tryout catalog loads config-driven durations and selects matching published questions', () => {
  const mini = tryoutCatalog.tryouts.find((t) => t.id === 'to-snbt-2026-mini');
  assert.ok(mini);
  assert.equal(mini.duration_seconds, 1200);
  const picked = selectTryoutQuestions(mini, qIndex.questions);
  assert.equal(picked.length, 14);
});

test('persistent timer does not reset on reload and clamps safely on clock skew or timeout', () => {
  const mini = tryoutCatalog.tryouts.find((t) => t.id === 'to-snbt-2026-mini');
  const picked = selectTryoutQuestions(mini, qIndex.questions);
  const startMs = Date.parse('2026-12-13T09:00:00.000Z');
  const attempt = createTryoutAttempt(mini, picked, startMs);

  const after5Min = startMs + 300 * 1000;
  assert.equal(computeRemainingSeconds(attempt, after5Min), 900);
  assert.equal(formatClock(900), '15:00');
  assert.equal(computeRemainingSeconds(attempt, startMs - 60_000), 1200);
  assert.equal(computeRemainingSeconds(attempt, startMs + 1300 * 1000), 0);
});

test('blocking_time mode enforces per-subtest timer and locks blocks sequentially', () => {
  const blockingCfg = tryoutCatalog.tryouts.find((t) => t.id === 'to-snbt-2026-blocking');
  assert.ok(blockingCfg);
  const picked = selectTryoutQuestions(blockingCfg, qIndex.questions);
  assert.equal(picked.length, 35);

  const startMs = Date.parse('2026-12-13T09:00:00.000Z');
  const attempt = createTryoutAttempt(blockingCfg, picked, startMs);
  assert.equal(attempt.mode, 'blocking_time');
  assert.equal(attempt.currentBlockIndex, 0);
  assert.equal(computeRemainingSeconds(attempt, startMs + 60_000), blockingCfg.blocks[0].duration_seconds - 60);

  const adv = advanceTryoutBlock(attempt, { reason: 'manual', nowMs: startMs + 90_000 });
  assert.equal(adv.finished, false);
  assert.equal(adv.attempt.currentBlockIndex, 1);
  assert.ok(adv.attempt.lockedBlocks.pu);
  assert.equal(computeRemainingSeconds(adv.attempt, startMs + 90_000), blockingCfg.blocks[1].duration_seconds);
});

test('finalizeTryoutAttempt locks attempt (single-submit guarantee) and computes transparent subtest breakdown', () => {
  const tps = tryoutCatalog.tryouts.find((t) => t.id === 'to-snbt-2026-tps');
  const picked = selectTryoutQuestions(tps, qIndex.questions);
  const startMs = Date.parse('2026-12-13T09:00:00.000Z');
  const attempt = createTryoutAttempt(tps, picked, startMs);

  const qMap = new Map(qIndex.questions.map((q) => [q.id, q]));
  attempt.answers[picked[0].id] = picked[0].answer_key;
  attempt.answers[picked[1].id] = picked[1].type === 'single_choice' ? (picked[1].answer_key === 'A' ? 'B' : 'A') : '__wrong__';
  attempt.flagged[picked[1].id] = true;

  const counts = summarizeAttemptCounts(attempt, qMap);
  assert.equal(counts.answered, 2);
  assert.equal(counts.flagged, 1);
  assert.equal(counts.unanswered, picked.length - 2);

  const locked = finalizeTryoutAttempt(attempt, qIndex.questions, catalog.exam_config, {
    reason: 'manual',
    nowMs: startMs + 180_000
  });
  assert.equal(locked.locked, true);
  assert.equal(locked.status, 'submitted');
  assert.equal(locked.result.correct, 1);
  assert.equal(locked.result.wrong, 1);
  assert.ok(locked.result.simulated_score >= 200 && locked.result.simulated_score <= 850);
  assert.match(locked.result.disclaimer, /bukan skor resmi/i);

  const second = finalizeTryoutAttempt(locked, qIndex.questions, catalog.exam_config, {
    reason: 'timeout',
    nowMs: startMs + 500_000
  });
  assert.equal(second.submit_reason, 'manual');
  assert.equal(second.result.elapsed_seconds, 180);
});
