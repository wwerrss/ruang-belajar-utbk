export const MISTAKE_REASONS = [
  { id: 'belum_diisi', label: 'Belum dikategorikan' },
  { id: 'salah_konsep', label: 'Belum paham konsep inti' },
  { id: 'salah_baca', label: 'Kurang teliti membaca stimulus/soal' },
  { id: 'terjebak_distraktor', label: 'Terjebak opsi pengecoh' },
  { id: 'hitung_keliru', label: 'Keliru langkah perhitungan' },
  { id: 'kehabisan_waktu', label: 'Terburu-buru / kurang manajemen waktu' }
];

export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14];

export const QUESTION_TYPE_LABELS = {
  single_choice: 'Pilihan Ganda',
  complex_table: 'Tabel Majemuk Kompleks',
  multi_select: 'Pilihan Ganda Kompleks',
  short_answer: 'Isian Singkat'
};

export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function flattenSubtests(examConfig) {
  const list = [];
  for (const section of examConfig.sections || []) {
    for (const st of section.subtests || []) {
      list.push({ ...st, section_id: section.id, section_title: section.title, section_short: section.short_title });
    }
  }
  return list.sort((a, b) => a.order - b.order);
}

/**
 * Normalisasi jawaban singkat agar koma desimal Indonesia (12,5) dan titik (12.5)
 * maupun spasi berlebih diterima secara adil.
 */
export function normalizeShortAnswer(raw) {
  const cleaned = String(raw ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!cleaned) return '';
  // Normalize Indonesian decimal comma e.g. "12,5" -> "12.5"
  const numericCandidate = cleaned.replace(/^rp\.?\s*/i, '').replace(/,/g, '.');
  if (/^-?\d+(\.\d+)?$/.test(numericCandidate)) {
    const num = Number(numericCandidate);
    if (Number.isFinite(num)) return String(num);
  }
  return cleaned;
}

/**
 * Mengecek apakah pengguna telah mengisi jawaban secara utuh untuk semua tipe soal UTBK.
 */
export function isAnswerProvided(question, userAnswer) {
  if (!question || userAnswer === null || userAnswer === undefined) return false;
  const qType = question.type || 'single_choice';
  if (qType === 'single_choice') {
    return typeof userAnswer === 'string' && userAnswer.trim().length > 0;
  }
  if (qType === 'multi_select') {
    return Array.isArray(userAnswer) && userAnswer.length > 0;
  }
  if (qType === 'complex_table') {
    if (typeof userAnswer !== 'object' || Array.isArray(userAnswer)) return false;
    const stmts = question.statements || [];
    return stmts.length > 0 && stmts.every((s) => Boolean(userAnswer[s.id]));
  }
  if (qType === 'short_answer') {
    return String(userAnswer).trim().length > 0;
  }
  return false;
}

/**
 * Mengevaluasi kebenaran jawaban secara seragam untuk 4 tipe soal resmi UTBK-SNBT:
 * single_choice, complex_table, multi_select, dan short_answer.
 */
export function evaluateQuestionAnswer(question, userAnswer) {
  if (!question) return { isCorrect: false, matchedCount: 0, totalParts: 1 };
  const qType = question.type || 'single_choice';

  if (!isAnswerProvided(question, userAnswer)) {
    const totalParts = qType === 'complex_table' ? (question.statements || []).length : 1;
    return { isCorrect: false, matchedCount: 0, totalParts };
  }

  if (qType === 'single_choice') {
    const ok = String(userAnswer) === String(question.answer_key);
    return { isCorrect: ok, matchedCount: ok ? 1 : 0, totalParts: 1 };
  }

  if (qType === 'multi_select') {
    const expected = [...new Set((question.answer_key || []).map(String))].sort();
    const given = [...new Set((Array.isArray(userAnswer) ? userAnswer : []).map(String))].sort();
    const ok = expected.length === given.length && expected.every((v, i) => v === given[i]);
    const matchedCount = given.filter((v) => expected.includes(v)).length;
    return { isCorrect: ok, matchedCount, totalParts: expected.length };
  }

  if (qType === 'complex_table') {
    const stmts = question.statements || [];
    const expectedMap = question.answer_key || {};
    let matchedCount = 0;
    for (const s of stmts) {
      if (userAnswer[s.id] && userAnswer[s.id] === expectedMap[s.id]) {
        matchedCount += 1;
      }
    }
    return { isCorrect: stmts.length > 0 && matchedCount === stmts.length, matchedCount, totalParts: stmts.length };
  }

  if (qType === 'short_answer') {
    const normUser = normalizeShortAnswer(userAnswer);
    const accepted = [question.answer_key, ...(question.acceptable_answers || [])].map(normalizeShortAnswer);
    const ok = Boolean(normUser) && accepted.includes(normUser);
    return { isCorrect: ok, matchedCount: ok ? 1 : 0, totalParts: 1 };
  }

  return { isCorrect: false, matchedCount: 0, totalParts: 1 };
}

export function formatAnswerSummary(question, userAnswer) {
  if (!isAnswerProvided(question, userAnswer)) return 'Kosong';
  const qType = question?.type || 'single_choice';
  if (qType === 'multi_select') return [...userAnswer].sort().join(', ');
  if (qType === 'complex_table') {
    return (question.statements || []).map((s) => `${s.id}: ${userAnswer[s.id] || '-'}`).join(' | ');
  }
  return String(userAnswer);
}

export function formatCorrectKey(question) {
  if (!question) return '-';
  const qType = question.type || 'single_choice';
  if (qType === 'multi_select') return [...(question.answer_key || [])].sort().join(', ');
  if (qType === 'complex_table') {
    return (question.statements || []).map((s) => `${s.id}: ${question.answer_key?.[s.id] || '-'}`).join(' | ');
  }
  return String(question.answer_key ?? '-');
}

/**
 * Status penguasaan berbasis bukti (PRD Bab 10.2).
 * Tidak pernah melabeli siswa 'lemah/bodoh', selalu menyertakan jumlah sampel,
 * dan membedakan jawaban mandiri dari jawaban dengan bantuan hint (PRD 10.3).
 */
export function evaluateMastery(answersForGroup) {
  const n = answersForGroup.length;
  if (n === 0) {
    return { status: 'Belum ada bukti', code: 'no_evidence', badgeClass: 'badge', sample: 0, accuracy: null, assistedCount: 0 };
  }
  const correct = answersForGroup.filter((a) => a.is_correct).length;
  const assistedCount = answersForGroup.filter((a) => (a.hint_level || 0) > 0).length;
  const unassistedCorrect = answersForGroup.filter((a) => a.is_correct && (a.hint_level || 0) === 0).length;
  const accuracy = Math.round((correct / n) * 100);

  if (n < 2) {
    return { status: 'Perlu bukti tambahan', code: 'needs_evidence', badgeClass: 'badge badge-warning', sample: n, accuracy, assistedCount };
  }
  if (accuracy >= 80 && unassistedCorrect >= Math.ceil(n * 0.6)) {
    return { status: 'Menunjukkan penguasaan', code: 'mastered', badgeClass: 'badge badge-success', sample: n, accuracy, assistedCount };
  }
  return { status: 'Sedang berkembang', code: 'developing', badgeClass: 'badge badge-brand', sample: n, accuracy, assistedCount };
}

function shuffleList(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildPracticeQuestions(
  allQuestions,
  {
    subtestId = 'all',
    packId = 'all',
    difficulty = 'all',
    questionType = 'all',
    count = 5,
    orderMode = 'sequential',
    answeredIds = null,
    wrongIds = null,
    questionIds = null
  }
) {
  if (Array.isArray(questionIds) && questionIds.length > 0) {
    const map = new Map(allQuestions.map((q) => [q.id, q]));
    return questionIds.map((id) => map.get(id)).filter(Boolean);
  }
  let pool = [...allQuestions];
  if (packId && packId !== 'all') {
    if (packId === 'core') {
      pool = pool.filter((q) => !q.pack_id);
    } else {
      pool = pool.filter((q) => q.pack_id === packId);
    }
  }
  if (subtestId && subtestId !== 'all') {
    pool = pool.filter((q) => q.subtest_id === subtestId);
  }
  if (difficulty && difficulty !== 'all') {
    pool = pool.filter((q) => q.difficulty_editorial === difficulty);
  }
  if (questionType && questionType !== 'all') {
    pool = pool.filter((q) => q.type === questionType);
  }

  if (orderMode === 'shuffle') {
    pool = shuffleList(pool);
  } else if (orderMode === 'smart') {
    const answeredSet = answeredIds instanceof Set ? answeredIds : new Set(answeredIds || []);
    const wrongSet = wrongIds instanceof Set ? wrongIds : new Set(wrongIds || []);
    const unseen = shuffleList(pool.filter((q) => !answeredSet.has(q.id)));
    const needsRetry = shuffleList(pool.filter((q) => answeredSet.has(q.id) && wrongSet.has(q.id)));
    const mastered = shuffleList(pool.filter((q) => answeredSet.has(q.id) && !wrongSet.has(q.id)));
    pool = [...unseen, ...needsRetry, ...mastered];
  }

  if (pool.length === 0) return [];
  return pool.slice(0, Math.max(1, Math.min(count, pool.length)));
}

/**
 * R3: Sampling soal diagnostik lintas 7 subtes (1-2 soal per subtes, max 14).
 */
export function buildDiagnosticQuestions(allQuestions, examConfig, perSubtest = 1) {
  const subtests = flattenSubtests(examConfig);
  const picked = [];
  for (const st of subtests) {
    const stQs = allQuestions.filter((q) => q.subtest_id === st.id);
    picked.push(...stQs.slice(0, perSubtest));
  }
  return picked;
}

/**
 * R3: Evaluasi Diagnostik Transparan (PRD 9.10 & 9.11).
 * Mendukung seluruh 4 tipe soal UTBK.
 */
export function evaluateDiagnostic(attempt, allQuestions, examConfig) {
  const qMap = new Map(allQuestions.map((q) => [q.id, q]));
  const subtests = flattenSubtests(examConfig);
  const totalQuestions = (attempt.questionIds || []).length;
  const answersMap = attempt.answers || {};
  const answeredIds = Object.keys(answersMap).filter((id) => qMap.has(id) && isAnswerProvided(qMap.get(id), answersMap[id]));
  const answeredCount = answeredIds.length;
  const isIncomplete = totalQuestions === 0 || answeredCount < Math.ceil(totalQuestions * 0.7);

  let totalCorrect = 0;
  const perSubtest = subtests.map((st) => {
    const stQIds = (attempt.questionIds || []).filter((qid) => qMap.get(qid)?.subtest_id === st.id);
    const stAnswered = stQIds.filter((qid) => isAnswerProvided(qMap.get(qid), answersMap[qid]));
    const stCorrect = stAnswered.filter((qid) => evaluateQuestionAnswer(qMap.get(qid), answersMap[qid]).isCorrect).length;
    totalCorrect += stCorrect;

    let category = 'Bukti belum cukup';
    let badgeClass = 'badge badge-warning';
    let note = 'Belum ada jawaban yang cukup pada subtes ini.';

    if (stAnswered.length === 0) {
      category = 'Bukti belum cukup';
      badgeClass = 'badge badge-warning';
      note = 'Belum dikerjakan pada sesi diagnostik ini.';
    } else if (stCorrect === stAnswered.length && stAnswered.length >= 1) {
      category = 'Sudah menunjukkan bukti';
      badgeClass = 'badge badge-success';
      note = `Menjawab benar ${stCorrect} dari ${stAnswered.length} butir sampel awal.`;
    } else {
      category = 'Sedang berkembang';
      badgeClass = 'badge badge-brand';
      note = `Menjawab benar ${stCorrect} dari ${stAnswered.length} butir sampel; cocok diprioritaskan untuk baca materi & latihan bertahap.`;
    }

    return {
      subtest_id: st.id,
      code: st.code,
      title: st.title,
      sampled: stQIds.length,
      answered: stAnswered.length,
      correct: stCorrect,
      category,
      badgeClass,
      note
    };
  });

  return {
    totalQuestions,
    answeredCount,
    totalCorrect,
    isIncomplete,
    perSubtest,
    limitationNote:
      'Hasil diagnostik ini adalah indikasi awal berdasarkan sampel terbatas (' +
      answeredCount +
      ' dari ' +
      totalQuestions +
      ' soal). Ini bukan tes psikologis, bukan skor IRT terkalibrasi, dan bukan prediksi kelulusan SNPMB.'
  };
}

/**
 * R3: Rule-based Learning Path Recommender (PRD 10.3 & FR-009).
 * Maksimal 3 rekomendasi utama, setiap item WAJIB menyertakan alasan yang dapat dipahami.
 */
export function buildLearningPathRecommendations({ catalog, answers, completedLessons, mistakes, diagnostics, reviews, nowIso = new Date().toISOString() }) {
  const recs = [];
  const subtests = flattenSubtests(catalog.exam_config);
  const subMap = new Map(subtests.map((s) => [s.id, s]));
  const completedSet = new Set((completedLessons || []).map((l) => l.id));
  const nowMs = Date.parse(nowIso);

  // Rule 1: Review spaced repetition yang sudah jatuh tempo
  const dueReviews = (reviews || []).filter((r) => r.status !== 'done' && Date.parse(r.due_at || '') <= nowMs);
  if (dueReviews.length > 0) {
    const first = dueReviews[0];
    const st = subMap.get(first.subtest_id);
    recs.push({
      id: 'rec-due-review',
      priority: 1,
      type: 'review',
      title: `Review jatuh tempo: ${first.title || (st ? st.title : first.subtest_id)}`,
      reason: `Ada ${dueReviews.length} jadwal pengulangan yang jatuh tempo hari ini agar pemahamanmu tetap kuat.`,
      ctaLabel: 'Buka Jadwal Review',
      route: '/jadwal'
    });
  }

  // Rule 2: Jika belum ada bukti latihan sama sekali dan belum pernah diagnostik -> sarankan diagnostik ringan
  const completedDiag = (diagnostics || []).find((d) => d.status === 'submitted');
  if ((answers || []).length < 3 && !completedDiag) {
    recs.push({
      id: 'rec-diagnostic',
      priority: 2,
      type: 'diagnostic',
      title: 'Coba Tes Diagnostik Awal (7 Subtes)',
      reason: 'Data latihanmu masih sedikit (< 3 soal). Diagnostik singkat membantu memetakan titik awal tanpa menyimpulkan kelemahan terlalu dini.',
      ctaLabel: 'Mulai Diagnostik',
      route: '/diagnostik'
    });
  }

  // Rule 3: Prioritaskan subtes dengan kesalahan berulang / catatan aktif atau akurasi berkembang
  const subtestScores = subtests.map((st) => {
    const stAns = (answers || []).filter((a) => a.subtest_id === st.id);
    const activeMistakes = (mistakes || []).filter((m) => m.subtest_id === st.id && m.status !== 'sudah_paham');
    const mastery = evaluateMastery(stAns);
    const subLessons = (catalog.lessons || []).filter((l) => l.subtest_id === st.id);
    const unreadLesson = subLessons.find((l) => !completedSet.has(l.id)) || null;
    const wrongCount = stAns.filter((a) => !a.is_correct).length;
    return { st, stAns, activeMistakes, mastery, unreadLesson, wrongCount };
  });

  const prioritySubtests = subtestScores
    .filter((x) => x.activeMistakes.length > 0 || x.mastery.code === 'developing')
    .sort((a, b) => (b.activeMistakes.length - a.activeMistakes.length) || (b.wrongCount - a.wrongCount));

  for (const item of prioritySubtests) {
    if (recs.length >= 3) break;
    if (item.unreadLesson) {
      recs.push({
        id: `rec-lesson-${item.st.id}`,
        priority: 3,
        type: 'lesson',
        title: `Pelajari konsep: ${item.unreadLesson.title}`,
        reason: `Kamu memiliki ${item.activeMistakes.length} catatan kesalahan aktif pada ${item.st.code} (${item.st.title}) dan materi konsepnya belum ditandai selesai.`,
        ctaLabel: 'Baca Materi',
        route: `/materi/${item.unreadLesson.slug}`
      });
    } else {
      recs.push({
        id: `rec-practice-${item.st.id}`,
        priority: 3,
        type: 'practice',
        title: `Latihan terarah: ${item.st.title}`,
        reason: `Status ${item.st.code} saat ini "${item.mastery.status}" (${item.mastery.sample} soal, ${item.activeMistakes.length} catatan aktif). Latihan ulang memperkuat pemahaman.`,
        ctaLabel: `Latihan ${item.st.code}`,
        action: 'quick-practice',
        subtestId: item.st.id
      });
    }
  }

  // Rule 4: Jika masih kurang dari 3, sarankan materi pertama yang belum dibaca
  if (recs.length < 3) {
    const nextUnread = (catalog.lessons || []).find((l) => !completedSet.has(l.id) && !recs.some((r) => r.route === `/materi/${l.slug}`));
    if (nextUnread) {
      const st = subMap.get(nextUnread.subtest_id);
      recs.push({
        id: `rec-next-${nextUnread.slug}`,
        priority: 4,
        type: 'lesson',
        title: `Lanjut materi berikutnya: ${nextUnread.title}`,
        reason: `Topik dasar ${st ? st.code : ''} ini belum kamu baca dan menjadi fondasi untuk latihan soalnya.`,
        ctaLabel: 'Baca Materi',
        route: `/materi/${nextUnread.slug}`
      });
    }
  }

  return recs.slice(0, 3);
}

/**
 * R3: Spaced Repetition Scheduler (PRD 10.4 & FR-018).
 */
export function computeNextReview(existingItem, { isCorrect, hintLevel = 0, nowIso = new Date().toISOString() }) {
  const currentStep = existingItem?.interval_step ?? 0;
  let nextStep = currentStep;
  if (!isCorrect) {
    nextStep = 0;
  } else if (hintLevel > 0) {
    nextStep = Math.min(1, currentStep);
  } else {
    nextStep = Math.min(REVIEW_INTERVALS_DAYS.length - 1, currentStep + 1);
  }
  const days = REVIEW_INTERVALS_DAYS[nextStep];
  const dueDate = new Date(Date.parse(nowIso) + days * 24 * 60 * 60 * 1000);
  return {
    interval_step: nextStep,
    interval_days: days,
    due_at: dueDate.toISOString(),
    status: 'scheduled'
  };
}

export function snoozeReviewDate(currentDueIso, addDays = 1, nowIso = new Date().toISOString()) {
  const baseMs = Math.max(Date.parse(nowIso), Date.parse(currentDueIso || nowIso) || Date.parse(nowIso));
  return new Date(baseMs + addDays * 24 * 60 * 60 * 1000).toISOString();
}

export function filterByPeriod(records, periodDays, dateField = 'timestamp', nowIso = new Date().toISOString()) {
  if (!periodDays || periodDays === 'all') return [...(records || [])];
  const cutoff = Date.parse(nowIso) - Number(periodDays) * 24 * 60 * 60 * 1000;
  return (records || []).filter((r) => Date.parse(r[dateField] || '') >= cutoff);
}

export function buildDailyActivitySummary(answers, days = 7, nowIso = new Date().toISOString()) {
  const now = new Date(Date.parse(nowIso));
  const buckets = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
    buckets.push({ key, label, total: 0, correct: 0 });
  }
  const map = new Map(buckets.map((b) => [b.key, b]));
  for (const ans of answers || []) {
    const key = (ans.timestamp || '').slice(0, 10);
    const bucket = map.get(key);
    if (bucket) {
      bucket.total += 1;
      if (ans.is_correct) bucket.correct += 1;
    }
  }
  return buckets;
}

export function computeActiveDaysLast7(answers, nowIso = new Date().toISOString()) {
  const daily = buildDailyActivitySummary(answers, 7, nowIso);
  return daily.filter((d) => d.total > 0).length;
}
