import {
  flattenSubtests,
  evaluateQuestionAnswer,
  isAnswerProvided,
  formatAnswerSummary,
  formatCorrectKey
} from './engine.js';

const DIFFICULTY_WEIGHTS = {
  dasar: 1.0,
  menengah: 1.25,
  lanjut: 1.5
};

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

/**
 * Select questions for a tryout strictly from its configuration.
 * When perSub >= 5, balances across available question types so learners encounter
 * single_choice, complex_table, multi_select, and short_answer formats.
 */
export function selectTryoutQuestions(tryoutConfig, allQuestions) {
  const defaultPerSub = tryoutConfig.questions_per_subtest || 2;
  const subCounts = tryoutConfig.subtest_counts || null;
  const targetPack = tryoutConfig.pack_id || null;
  const picked = [];

  for (const sid of tryoutConfig.subtest_ids || []) {
    const perSub = (subCounts && Number(subCounts[sid])) || defaultPerSub;
    let matching = (allQuestions || []).filter((q) => q.subtest_id === sid && q.status === 'published');
    if (targetPack) {
      matching = matching
        .filter((q) => q.pack_id === targetPack)
        .sort((a, b) => (a.q_num_in_pack || 0) - (b.q_num_in_pack || 0));
      picked.push(...matching.slice(0, perSub));
      continue;
    }
    const coreOnly = matching.filter((q) => !q.pack_id);
    if (coreOnly.length >= perSub) {
      matching = coreOnly;
    }
    if (perSub <= 2 || matching.length <= perSub) {
      picked.push(...matching.slice(0, perSub));
    } else {
      // Balance: pick varied UTBK formats plus core single-choice up to perSub
      const nonSingle = matching.filter((q) => q.type !== 'single_choice');
      const single = matching.filter((q) => q.type === 'single_choice');
      const chosen = [...nonSingle.slice(0, Math.min(2, perSub))];
      for (const q of single) {
        if (chosen.length >= perSub) break;
        chosen.push(q);
      }
      for (const q of nonSingle.slice(2)) {
        if (chosen.length >= perSub) break;
        chosen.push(q);
      }
      picked.push(...chosen);
    }
  }
  return picked;
}

/**
 * Create a new tryout attempt with persistent deadline derived from config.
 * Supports both 'flexible' (single global timer) and 'blocking_time' (per-subtest locked blocks).
 */
export function createTryoutAttempt(tryoutConfig, pickedQuestions, nowMs = Date.now()) {
  const durationSeconds = Number(tryoutConfig.duration_seconds || 600);
  const mode = tryoutConfig.mode === 'blocking_time' && Array.isArray(tryoutConfig.blocks) ? 'blocking_time' : 'flexible';

  let blocks = [];
  if (mode === 'blocking_time') {
    for (const blk of tryoutConfig.blocks) {
      const qIds = pickedQuestions.filter((q) => q.subtest_id === blk.subtest_id).map((q) => q.id);
      if (qIds.length > 0) {
        blocks.push({
          subtest_id: blk.subtest_id,
          duration_seconds: Number(blk.duration_seconds || 300),
          questionIds: qIds
        });
      }
    }
  }

  const firstBlockDuration = mode === 'blocking_time' && blocks[0] ? blocks[0].duration_seconds : durationSeconds;

  return {
    id: `to-att-${nowMs}`,
    tryout_id: tryoutConfig.id,
    tryout_title: tryoutConfig.title,
    config_version: `${tryoutConfig.exam_config_id}@v${tryoutConfig.version}`,
    exam_config_id: tryoutConfig.exam_config_id,
    mode,
    duration_seconds: durationSeconds,
    started_at: new Date(nowMs).toISOString(),
    started_ms: nowMs,
    ends_ms: nowMs + durationSeconds * 1000,
    blocks,
    currentBlockIndex: 0,
    block_started_ms: nowMs,
    block_ends_ms: nowMs + firstBlockDuration * 1000,
    lockedBlocks: {},
    last_tick_ms: nowMs,
    status: 'in_progress',
    locked: false,
    questionIds: mode === 'blocking_time' ? blocks.flatMap((b) => b.questionIds) : pickedQuestions.map((q) => q.id),
    currentIndex: 0,
    answers: {},
    flagged: {},
    questionTimings: {},
    activeQuestionStartedMs: nowMs,
    submitted_at: null,
    submit_reason: null,
    result: null
  };
}

/**
 * Returns the active block object when in blocking_time mode, or null.
 */
export function getActiveTryoutBlock(attempt) {
  if (!attempt || attempt.mode !== 'blocking_time' || !Array.isArray(attempt.blocks)) return null;
  return attempt.blocks[attempt.currentBlockIndex || 0] || null;
}

/**
 * Returns the list of questionIds currently accessible to the user.
 */
export function getAccessibleQuestionIds(attempt) {
  if (!attempt) return [];
  const activeBlk = getActiveTryoutBlock(attempt);
  return activeBlk ? activeBlk.questionIds : (attempt.questionIds || []);
}

/**
 * Persistent timer calculation:
 * - In 'flexible' mode: returns remaining global seconds.
 * - In 'blocking_time' mode: returns remaining seconds of the CURRENT SUBTEST BLOCK.
 */
export function computeRemainingSeconds(attempt, nowMs = Date.now()) {
  if (!attempt || attempt.status === 'submitted' || attempt.locked) return 0;
  if (attempt.mode === 'blocking_time') {
    const activeBlk = getActiveTryoutBlock(attempt);
    if (!activeBlk) return 0;
    const duration = Number(activeBlk.duration_seconds || 0);
    const endsMs = Number(attempt.block_ends_ms || ((attempt.block_started_ms || nowMs) + duration * 1000));
    const raw = Math.ceil((endsMs - nowMs) / 1000);
    return Math.max(0, Math.min(duration, raw));
  }
  const duration = Number(attempt.duration_seconds || 0);
  const endsMs = Number(attempt.ends_ms || (Date.parse(attempt.started_at) + duration * 1000));
  const rawRemaining = Math.ceil((endsMs - nowMs) / 1000);
  return Math.max(0, Math.min(duration, rawRemaining));
}

/**
 * Records elapsed seconds spent on the currently active question before switching.
 */
export function recordQuestionTiming(attempt, qid, nowMs = Date.now()) {
  if (!attempt || !qid) return attempt;
  const started = Number(attempt.activeQuestionStartedMs || nowMs);
  const deltaSec = Math.max(0, Math.min(3600, Math.round((nowMs - started) / 1000)));
  attempt.questionTimings = attempt.questionTimings || {};
  attempt.questionTimings[qid] = (attempt.questionTimings[qid] || 0) + deltaSec;
  attempt.activeQuestionStartedMs = nowMs;
  return attempt;
}

/**
 * Locks the current blocking_time subtest and advances to the next block.
 * Returns { finished: true, attempt } if there are no more subtest blocks.
 */
export function advanceTryoutBlock(attempt, { reason = 'manual', nowMs = Date.now() } = {}) {
  if (!attempt || attempt.mode !== 'blocking_time' || attempt.locked) {
    return { finished: true, attempt };
  }
  const blocks = attempt.blocks || [];
  const curIdx = attempt.currentBlockIndex || 0;
  const curBlock = blocks[curIdx];
  const updated = {
    ...attempt,
    lockedBlocks: { ...(attempt.lockedBlocks || {}) }
  };

  if (curBlock) {
    const activeQId = curBlock.questionIds[updated.currentIndex || 0];
    recordQuestionTiming(updated, activeQId, nowMs);
    const elapsedBlock = Math.min(
      curBlock.duration_seconds,
      Math.max(0, Math.round((nowMs - (updated.block_started_ms || nowMs)) / 1000))
    );
    updated.lockedBlocks[curBlock.subtest_id] = {
      locked_at: new Date(nowMs).toISOString(),
      reason,
      elapsed_seconds: elapsedBlock
    };
  }

  const nextIdx = curIdx + 1;
  if (nextIdx >= blocks.length) {
    return { finished: true, attempt: updated };
  }

  const nextBlock = blocks[nextIdx];
  updated.currentBlockIndex = nextIdx;
  updated.currentIndex = 0;
  updated.block_started_ms = nowMs;
  updated.block_ends_ms = nowMs + Number(nextBlock.duration_seconds || 300) * 1000;
  updated.activeQuestionStartedMs = nowMs;
  return { finished: false, attempt: updated };
}

/**
 * Summarize answer/flag/blank counts for the active scope or whole attempt.
 */
export function summarizeAttemptCounts(attempt, questionMap = null, { scope = 'all' } = {}) {
  const qIds = scope === 'block' ? getAccessibleQuestionIds(attempt) : (attempt?.questionIds || []);
  const total = qIds.length;
  const answered = qIds.filter((id) => {
    const ans = attempt?.answers?.[id];
    if (questionMap && questionMap.has(id)) {
      return isAnswerProvided(questionMap.get(id), ans);
    }
    return Boolean(ans);
  }).length;
  const flagged = qIds.filter((id) => Boolean(attempt?.flagged?.[id])).length;
  const unanswered = Math.max(0, total - answered);
  return { total, answered, flagged, unanswered };
}

/**
 * Computes transparent difficulty-weighted simulated UTBK scale score (200-850).
 */
export function computeSimulatedScaleScore(correctWeight, totalWeight) {
  if (!totalWeight || totalWeight <= 0) return 200;
  const ratio = Math.max(0, Math.min(1, correctWeight / totalWeight));
  return Math.round(200 + ratio * 650);
}

/**
 * Finalize & lock a tryout attempt (idempotent: cannot be submitted twice).
 */
export function finalizeTryoutAttempt(attempt, allQuestions, examConfig, { reason = 'manual', nowMs = Date.now() } = {}) {
  if (attempt.locked || attempt.status === 'submitted') {
    return attempt;
  }

  const qMap = new Map((allQuestions || []).map((q) => [q.id, q]));
  const subtests = flattenSubtests(examConfig);
  const subMap = new Map(subtests.map((s) => [s.id, s]));

  // Flush timing for currently active question
  const accessible = getAccessibleQuestionIds(attempt);
  const activeQid = accessible[attempt.currentIndex || 0];
  if (activeQid) {
    recordQuestionTiming(attempt, activeQid, nowMs);
  }

  let correct = 0;
  let wrong = 0;
  let unanswered = 0;
  let totalWeight = 0;
  let correctWeight = 0;
  const perSubMap = new Map();
  const itemResults = [];

  for (const qid of attempt.questionIds || []) {
    const q = qMap.get(qid);
    if (!q) continue;
    const rawAns = attempt.answers?.[qid] ?? null;
    const hasAns = isAnswerProvided(q, rawAns);
    const evalRes = evaluateQuestionAnswer(q, rawAns);
    const weight = DIFFICULTY_WEIGHTS[q.difficulty_editorial] || 1.0;
    totalWeight += weight;

    let outcome = 'unanswered';
    if (!hasAns) {
      unanswered += 1;
    } else if (evalRes.isCorrect) {
      outcome = 'correct';
      correct += 1;
      correctWeight += weight;
    } else {
      outcome = 'wrong';
      wrong += 1;
    }

    if (!perSubMap.has(q.subtest_id)) {
      const st = subMap.get(q.subtest_id);
      perSubMap.set(q.subtest_id, {
        subtest_id: q.subtest_id,
        code: st ? st.code : q.subtest_id.toUpperCase(),
        title: st ? st.title : q.subtest_id,
        official_pace_seconds: st?.official_pace_seconds || 60,
        total: 0,
        correct: 0,
        wrong: 0,
        unanswered: 0,
        total_weight: 0,
        correct_weight: 0,
        time_spent_seconds: 0
      });
    }
    const bucket = perSubMap.get(q.subtest_id);
    bucket.total += 1;
    bucket[outcome] += 1;
    bucket.total_weight += weight;
    if (outcome === 'correct') bucket.correct_weight += weight;
    const qTime = Number(attempt.questionTimings?.[qid] || 0);
    bucket.time_spent_seconds += qTime;

    itemResults.push({
      question_id: qid,
      subtest_id: q.subtest_id,
      question_type: q.type || 'single_choice',
      selected: rawAns,
      selected_display: formatAnswerSummary(q, rawAns),
      answer_key_display: formatCorrectKey(q),
      outcome,
      time_spent_seconds: qTime,
      flagged: Boolean(attempt.flagged?.[qid])
    });
  }

  const total = itemResults.length;
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
  const simulatedScore = computeSimulatedScaleScore(correctWeight, totalWeight);
  const elapsedSeconds = Math.min(
    attempt.duration_seconds,
    Math.max(0, Math.round((nowMs - (attempt.started_ms || Date.parse(attempt.started_at))) / 1000))
  );

  const perSubtest = [...perSubMap.values()].map((b) => ({
    ...b,
    accuracy: b.total > 0 ? Math.round((b.correct / b.total) * 100) : 0,
    simulated_score: computeSimulatedScaleScore(b.correct_weight, b.total_weight),
    avg_seconds_per_question: b.total > 0 ? Math.round(b.time_spent_seconds / b.total) : 0
  }));

  return {
    ...attempt,
    status: 'submitted',
    locked: true,
    submitted_at: new Date(nowMs).toISOString(),
    submit_reason: reason,
    result: {
      total,
      correct,
      wrong,
      unanswered,
      accuracy,
      simulated_score: simulatedScore,
      elapsed_seconds: elapsedSeconds,
      scoring_method:
        'Skor mentah (benar/total) dan estimasi skor skala simulasi (200–850) berbasis bobot tingkat kesulitan soal lokal (dasar 1,0×; menengah 1,25×; lanjut 1,5×). Bukan skor IRT populasi resmi SNPMB.',
      disclaimer: 'Hasil ini merupakan simulasi latihan mandiri lokal, bukan skor resmi SNPMB dan bukan prediksi kelulusan PTN.',
      perSubtest,
      itemResults
    }
  };
}
