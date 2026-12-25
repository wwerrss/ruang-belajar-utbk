import {
  esc,
  evaluateMastery,
  evaluateDiagnostic,
  evaluateQuestionAnswer,
  isAnswerProvided,
  formatAnswerSummary,
  formatCorrectKey,
  buildLearningPathRecommendations,
  filterByPeriod,
  buildDailyActivitySummary,
  computeActiveDaysLast7,
  flattenSubtests,
  MISTAKE_REASONS,
  QUESTION_TYPE_LABELS
} from '../learning/engine.js';
import { formatBytes, resolvePackState, getDownloadedSubtestIds } from '../offline/pack-manager.js';
import {
  formatClock,
  computeRemainingSeconds,
  summarizeAttemptCounts,
  getActiveTryoutBlock,
  getAccessibleQuestionIds
} from '../learning/tryout-engine.js';
import { renderRichText } from '../components/math-render.js';
import {
  renderStimulusBox,
  renderQuestionInput,
  renderExplanationFeedback,
  renderScratchpadToolbar,
  getScratchpadMarkup,
  getQuestionFormatBadge
} from '../components/question-ui.js';
import {
  renderLogicLabWidget,
  renderBalanceLabWidget,
  renderSentenceLabWidget
} from '../components/interactive-labs.js';
export { renderInteractiveLabPage } from '../components/interactive-labs.js';
export { renderPtnPlanner } from '../components/ptn-planner.js';

function formatShortDate(iso) {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return iso.slice(0, 10);
  }
}

function getTryoutQuestionTotal(to) {
  if (!to) return 0;
  if (to.subtest_counts && typeof to.subtest_counts === 'object') {
    return Object.values(to.subtest_counts).reduce((sum, n) => sum + Number(n || 0), 0);
  }
  return (to.subtest_ids?.length || 0) * (to.questions_per_subtest || 2);
}

function getPackShortLabel(q) {
  if (!q?.pack_id) return '';
  if (String(q.pack_id).startsWith('drill-')) {
    return `Drill ${String(q.subtest_id || '').toUpperCase()}`;
  }
  const map = { ori01: 'TO Orisinal #1' };
  const name = map[q.pack_id] || q.pack_id.toUpperCase();
  return q.q_num_in_pack ? `${name} #${q.q_num_in_pack}` : name;
}

function getBankStats(questions, drillManifest) {
  const curated = (questions || []).filter((q) => !String(q.pack_id || '').startsWith('drill-'));
  const drillTotal = Number(drillManifest?.total_questions || 0);
  const drillBySub = drillManifest?.counts_by_subtest || {};
  return {
    curatedCount: curated.length,
    drillTotal,
    totalCount: curated.length + drillTotal,
    curated,
    drillBySub
  };
}

function fmtIdNum(n) {
  return Number(n || 0).toLocaleString('id-ID');
}

export function renderHome(ctx) {
  const { catalog, questions, drillManifest, answers, completedLessons, mistakes, activeSession, diagnostics, reviews, tryouts, tryoutCatalog, ui } = ctx;
  const bank = getBankStats(questions, drillManifest);
  const subtests = flattenSubtests(catalog.exam_config);
  const completedSet = new Set(completedLessons.map((l) => l.id));
  const pendingMistakes = mistakes.filter((m) => m.status !== 'sudah_paham');
  const recommendations = buildLearningPathRecommendations({ catalog, answers, completedLessons, mistakes, diagnostics, reviews });
  const nowMs = Date.now();
  const dueReviews = (reviews || []).filter((r) => r.status !== 'done' && Date.parse(r.due_at || '') <= nowMs);
  const latestDiag = (diagnostics || []).find((d) => d.status === 'submitted');
  const activeTryout = (tryouts || []).find((t) => t.status === 'in_progress' && !t.locked);
  const activeDays7 = computeActiveDaysLast7(answers);
  const activeTab = ui?.homeFeedTab || 'all';
  const featuredTryout = (tryoutCatalog?.tryouts || []).find((t) => t.category === 'full_160') || (tryoutCatalog?.tryouts || [])[0] || null;
  const recentLessons = (catalog.lessons || []).slice(0, 6);

  const showRec = activeTab === 'all' || activeTab === 'rec';
  const showTryout = activeTab === 'all' || activeTab === 'tryout';
  const showSubtests = activeTab === 'all' || activeTab === 'subtest';
  const showLessons = activeTab === 'lesson';

  return `
    <div class="np-home">
      <section class="np-hero">
        <div class="np-kicker-bar">
          <span><span class="np-kicker-dot">&#9679;</span> EDISI UTBK-SNBT 2026 &bull; RUANG BELAJAR</span>
          <span>${fmtIdNum(bank.totalCount)} SOAL ORISINAL &bull; GRATIS &amp; OFFLINE</span>
        </div>

        <h1 class="np-hero-title">Belajar UTBK dengan <em>tenang</em>, terarah, dan bebas distraksi.</h1>
        <p class="np-hero-deck">7 subtes resmi SNPMB, ${fmtIdNum(bank.totalCount)} soal orisinal terverifikasi lengkap pembahasan, dan simulasi CBT <em>Blocking Time</em> 160 soal.</p>

        <div class="row" style="gap:10px;">
          <button class="btn np-btn-ink" data-route="/latihan">Mulai Latihan</button>
          <button class="btn np-btn-outline" data-route="/tryout">Tryout 160 Soal</button>
          <button class="btn np-btn-ghost" data-route="/diagnostik">${latestDiag ? 'Lihat Diagnostik' : 'Tes Diagnostik Awal'}</button>
        </div>

        <div class="np-ledger">
          <div class="np-ledger-item">
            <span class="np-ledger-label">Bank Soal Orisinal</span>
            <strong class="np-ledger-val">${fmtIdNum(bank.totalCount)}</strong>
            <span class="np-ledger-sub">${bank.curatedCount} kurasi editorial${bank.drillTotal ? ` &middot; ${fmtIdNum(bank.drillTotal)} drill terverifikasi` : ''}</span>
          </div>
          <div class="np-ledger-item">
            <span class="np-ledger-label">Konsistensi 7 Hari</span>
            <strong class="np-ledger-val">${activeDays7} / 7 hari</strong>
            <span class="np-ledger-sub">${answers.length} soal dikerjakan &middot; ${completedSet.size}/${catalog.lessons.length} materi</span>
          </div>
          <div class="np-ledger-item">
            <span class="np-ledger-label">Antrean Review</span>
            <strong class="np-ledger-val">${pendingMistakes.length} catatan</strong>
            <span class="np-ledger-sub">${dueReviews.length} review jatuh tempo hari ini</span>
          </div>
        </div>
      </section>

      <div class="np-layout">
        <div class="np-feed-col">
          <div class="np-feed-header">
            <h2 class="np-section-title">Alur Belajar</h2>
            <span class="np-meta-right">Tanpa iklan &middot; Tersimpan lokal</span>
          </div>

          <div class="np-tabs" role="tablist" aria-label="Filter alur belajar">
            ${[
              ['all', 'Semua'],
              ['rec', 'Rekomendasi'],
              ['subtest', '7 Subtes'],
              ['tryout', 'Tryout CBT'],
              ['lesson', 'Materi Konsep']
            ].map(([id, label]) => `
              <button type="button" role="tab" aria-selected="${activeTab === id ? 'true' : 'false'}" class="np-tab ${activeTab === id ? 'is-active' : ''}" data-action="home-feed-tab" data-tab="${id}">${label}</button>
            `).join('')}
          </div>

          <div class="np-feed-list">
            ${activeTryout ? `
              <article class="np-feed-card is-pinned">
                <div class="np-feed-meta">
                  <span class="np-tag np-tag-accent">TRYOUT AKTIF</span>
                  <span class="np-meta-right">Sisa waktu ${formatClock(computeRemainingSeconds(activeTryout))}</span>
                </div>
                <h3 class="np-feed-title">${esc(activeTryout.tryout_title)}</h3>
                <p class="np-feed-desc">Sesi simulasi CBT kamu masih tersimpan otomatis. Lanjutkan sebelum waktu habis.</p>
                <div class="np-feed-actions">
                  <button class="btn btn-sm np-btn-ink" data-route="/tryout/sesi/${esc(activeTryout.id)}">Lanjutkan Tryout &rarr;</button>
                </div>
              </article>
            ` : ''}

            ${activeSession ? `
              <article class="np-feed-card is-pinned">
                <div class="np-feed-meta">
                  <span class="np-tag np-tag-forest">SESI TERAKHIR</span>
                  <span class="np-meta-right">Soal ${activeSession.currentIndex + 1} / ${activeSession.questionIds.length}</span>
                </div>
                <h3 class="np-feed-title">${esc(activeSession.title)}</h3>
                <div class="np-feed-actions">
                  <button class="btn btn-sm np-btn-ink" data-route="/latihan/sesi/${esc(activeSession.id)}">Lanjutkan Latihan &rarr;</button>
                </div>
              </article>
            ` : ''}

            ${showTryout && featuredTryout ? `
              <article class="np-feed-card is-featured">
                <div class="np-feed-meta">
                  <span class="np-tag np-tag-accent">SIMULASI CBT ASLI</span>
                  <span class="np-meta-right">${getTryoutQuestionTotal(featuredTryout)} soal &middot; ${Math.round((featuredTryout.duration_seconds || 0) / 60)} menit</span>
                </div>
                <h3 class="np-feed-title">${esc(featuredTryout.title)}</h3>
                <p class="np-feed-desc">Tampilan ujian CBT standar UTBK-SNBT dengan Blocking Time per subtes, navigasi nomor soal, dan analisis kecepatan.</p>
                <div class="np-feed-actions">
                  <button class="btn btn-sm np-btn-ink" data-route="/tryout/${esc(featuredTryout.id)}">Buka Simulasi</button>
                  <button class="btn btn-sm np-btn-ghost" data-route="/tryout">Semua Paket Tryout</button>
                </div>
              </article>
            ` : ''}

            ${showRec ? recommendations.map((rec) => `
              <article class="np-feed-card">
                <div class="np-feed-meta">
                  <span class="np-tag">${rec.type === 'review' ? 'REVIEW BERJEDA' : rec.type === 'diagnostic' ? 'DIAGNOSTIK' : rec.type === 'lesson' ? 'MATERI DISARANKAN' : 'LATIHAN TERARAH'}</span>
                  <span class="np-meta-right">Langkah berikutnya</span>
                </div>
                <h3 class="np-feed-title">${esc(rec.title)}</h3>
                <p class="np-feed-desc">${esc(rec.reason)}</p>
                <div class="np-feed-actions">
                  ${rec.route
                    ? `<button class="btn btn-sm np-btn-outline" data-route="${esc(rec.route)}">${esc(rec.ctaLabel)} &rarr;</button>`
                    : `<button class="btn btn-sm np-btn-outline" data-action="${esc(rec.action)}" data-subtest="${esc(rec.subtestId)}">${esc(rec.ctaLabel)} &rarr;</button>`}
                </div>
              </article>
            `).join('') : ''}

            ${showSubtests ? subtests.map((st) => {
              const stAnswers = answers.filter((a) => a.subtest_id === st.id);
              const mastery = evaluateMastery(stAnswers);
              const curatedQ = catalog.question_counts_by_subtest[st.id] || 0;
              const drillQ = Number(bank.drillBySub[st.id] || 0);
              const totalQ = curatedQ + drillQ;
              return `
                <article class="np-feed-card">
                  <div class="np-feed-meta">
                    <span class="np-tag ${st.section_id === 'tps' ? '' : 'np-tag-forest'}">${esc(st.section_short)} &middot; ${esc(st.code)}</span>
                    <span class="np-meta-right">${fmtIdNum(totalQ)} soal &middot; ${esc(mastery.status)}</span>
                  </div>
                  <h3 class="np-feed-title">${esc(st.title)}</h3>
                  <p class="np-feed-desc">${curatedQ} soal kurasi${drillQ ? ` + ${fmtIdNum(drillQ)} soal drill` : ''}${st.official_question_count ? ` &middot; Ujian asli: ${st.official_question_count} soal / ${st.official_duration_minutes} menit` : ''}.</p>
                  <div class="np-feed-actions">
                    <button class="btn btn-sm np-btn-ink" data-action="quick-practice" data-subtest="${esc(st.id)}">Latihan ${esc(st.code)}</button>
                    <button class="btn btn-sm np-btn-ghost" data-route="/belajar/${esc(st.id)}">Baca Materi</button>
                  </div>
                </article>
              `;
            }).join('') : ''}

            ${showLessons ? `
              ${recentLessons.map((ls) => {
                const done = completedSet.has(ls.id);
                return `
                  <article class="np-feed-card">
                    <div class="np-feed-meta">
                      <span class="np-tag ${done ? 'np-tag-forest' : ''}">${esc((ls.subtest_id || '').toUpperCase())} &middot; ${done ? 'SELESAI' : 'MATERI'}</span>
                      <span class="np-meta-right">${ls.estimated_minutes || 10} menit baca</span>
                    </div>
                    <h3 class="np-feed-title">${esc(ls.title)}</h3>
                    <div class="np-feed-actions">
                      <button class="btn btn-sm np-btn-outline" data-route="/materi/${esc(ls.slug)}">Baca Materi &rarr;</button>
                    </div>
                  </article>
                `;
              }).join('')}
              <div>
                <button class="btn btn-sm np-btn-ghost" data-route="/belajar">Lihat Semua ${catalog.lessons.length} Materi &rarr;</button>
              </div>
            ` : ''}
          </div>
        </div>

        <aside class="np-sidebar" aria-label="Meja belajar dan indeks subtes">
          <section class="np-desk-box">
            <h2 class="np-desk-kicker">Meja Belajar</h2>
            <div class="np-desk-list">
              <button type="button" class="np-desk-row" data-route="/tryout">
                <strong>Tryout Blocking Time</strong>
                <small>160 soal &rarr;</small>
              </button>
              <button type="button" class="np-desk-row" data-route="/catatan">
                <strong>Catatan Kesalahan</strong>
                <small>${pendingMistakes.length} aktif &rarr;</small>
              </button>
              <button type="button" class="np-desk-row" data-route="/jadwal">
                <strong>Jadwal Review</strong>
                <small>${dueReviews.length} jatuh tempo &rarr;</small>
              </button>
              <button type="button" class="np-desk-row" data-route="/lab">
                <strong>Lab Interaktif &amp; Flashcard</strong>
                <small>Buka &rarr;</small>
              </button>
              <button type="button" class="np-desk-row" data-route="/ptn">
                <strong>Rasionalisasi PTN</strong>
                <small>Kalkulator &rarr;</small>
              </button>
              <button type="button" class="np-desk-row" data-route="/offline">
                <strong>Mode Offline</strong>
                <small>7 paket &rarr;</small>
              </button>
            </div>
          </section>

          <section class="np-desk-box">
            <h2 class="np-desk-kicker">Peta 7 Subtes</h2>
            <div>
              ${subtests.map((st) => {
                const stAnswers = answers.filter((a) => a.subtest_id === st.id);
                const mastery = evaluateMastery(stAnswers);
                const dotCls = mastery.code === 'mastered' ? 'is-mastered' : mastery.code === 'developing' ? 'is-developing' : mastery.code === 'needs_evidence' ? 'is-needs' : '';
                return `
                  <div class="np-subtest-mini">
                    <span class="np-dot ${dotCls}" title="${esc(mastery.status)}"></span>
                    <span class="np-subtest-code">${esc(st.code)}</span>
                    <span class="np-subtest-name">${esc(st.title)}</span>
                    <button type="button" class="btn btn-sm np-btn-ghost" style="min-height:30px;padding:3px 9px;font-size:0.76rem;" data-action="quick-practice" data-subtest="${esc(st.id)}">Latih</button>
                  </div>
                `;
              }).join('')}
            </div>
          </section>

          <p class="footnote" style="text-align:left;padding:0 2px;">Gratis tanpa iklan, progres tersimpan lokal. Referensi: <a href="${esc(catalog.exam_config.source.url)}" target="_blank" rel="noopener">SNPMB</a>.</p>
        </aside>
      </div>
    </div>
  `;
}

export function renderDiagnosticIntro(ctx) {
  const { catalog, diagnostics } = ctx;
  const subtests = flattenSubtests(catalog.exam_config);
  const paused = (diagnostics || []).find((d) => d.status === 'paused');
  const history = (diagnostics || []).filter((d) => d.status === 'submitted');

  return `
    <div class="stack-lg">
      <div class="page-header">
        <h1>Tes Diagnostik Awal</h1>
        <p class="muted" style="margin:0;">Pemetaan ringan lintas ${subtests.length} subtes (${subtests.map((s) => s.code).join(', ')}) untuk menentukan prioritas belajarmu.</p>
      </div>

      ${paused ? `
        <section class="card" style="border-left:4px solid var(--warning);">
          <div class="row-between">
            <div>
              <strong>Sesi diagnostik dijeda</strong>
              <p class="small muted" style="margin:2px 0 0;">Terjawab ${Object.keys(paused.answers || {}).length} dari ${paused.questionIds.length} soal.</p>
            </div>
            <button class="btn btn-primary btn-sm" data-route="/diagnostik/sesi/${esc(paused.id)}">Lanjutkan</button>
          </div>
        </section>
      ` : ''}

      <section class="card stack">
        <div class="grid-2">
          <div class="card-muted stack" style="gap:8px;">
            <h3 style="margin:0;">Diagnostik Ringkas</h3>
            <p class="small muted" style="margin:0;">7 soal (1 per subtes) &bull; ~8 menit</p>
            <div><button class="btn btn-primary btn-sm" data-action="start-diagnostic" data-per-subtest="1">Mulai (7 Soal)</button></div>
          </div>
          <div class="card-muted stack" style="gap:8px;">
            <h3 style="margin:0;">Diagnostik Lengkap</h3>
            <p class="small muted" style="margin:0;">14 soal (2 per subtes) &bull; ~15 menit</p>
            <div><button class="btn btn-sm" data-action="start-diagnostic" data-per-subtest="2">Mulai (14 Soal)</button></div>
          </div>
        </div>
      </section>

      ${history.length > 0 ? `
        <section class="card stack">
          <h2 style="margin:0;">Riwayat Diagnostik</h2>
          ${history.map((h) => `
            <div class="card-muted row-between">
              <div>
                <strong>${formatShortDate(h.submitted_at || h.updated_at)}</strong>
                <span class="small muted" style="margin-left:8px;">${h.result?.answeredCount ?? 0}/${h.result?.totalQuestions ?? h.questionIds.length} soal</span>
              </div>
              <button class="btn btn-sm" data-route="/diagnostik/hasil/${esc(h.id)}">Lihat Hasil</button>
            </div>
          `).join('')}
        </section>
      ` : ''}

      <p class="footnote">Hasil diagnostik adalah indikasi awal lokal, bukan skor resmi SNPMB.</p>
    </div>
  `;
}

export function renderDiagnosticSession(ctx, attempt) {
  const { catalog, questions, ui } = ctx;
  if (!attempt) {
    return `<section class="card stack"><h1>Sesi diagnostik tidak ditemukan</h1><button class="btn btn-primary" data-route="/diagnostik">Kembali ke Diagnostik</button></section>`;
  }
  const qMap = new Map(questions.map((q) => [q.id, q]));
  const total = attempt.questionIds.length;
  const idx = Math.min(Math.max(0, attempt.currentIndex || 0), total - 1);
  const q = qMap.get(attempt.questionIds[idx]);
  if (!q) return `<section class="card"><p>Soal diagnostik tidak tersedia.</p></section>`;

  const subtests = flattenSubtests(catalog.exam_config);
  const st = subtests.find((s) => s.id === q.subtest_id);
  const userAnswer = attempt.answers?.[q.id] ?? null;
  const answeredCount = attempt.questionIds.filter((id) => isAnswerProvided(qMap.get(id), attempt.answers?.[id])).length;
  const pct = Math.round(((idx + 1) / total) * 100);
  const isPadOpen = Boolean(ui.scratchpadOpen?.[q.id]);

  return `
    <div class="stack-lg">
      <div class="row-between">
        <div class="row">
          <span class="badge badge-brand">Diagnostik Awal &bull; ${esc(st ? `${st.code} — ${st.title}` : q.subtest_id)}</span>
          <span class="badge">${esc(getQuestionFormatBadge(q))}</span>
        </div>
        <div class="row">
          ${renderScratchpadToolbar(q.id, isPadOpen)}
          <span class="small muted">✓ Autosave</span>
        </div>
      </div>

      <div class="stack" style="gap:6px;">
        <div class="row-between small muted">
          <span>Butir ${idx + 1} dari ${total}</span>
          <span>Terjawab: ${answeredCount}/${total}</span>
        </div>
        <div class="progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
      </div>

      ${getScratchpadMarkup(q.id, isPadOpen)}

      <article class="card stack">
        ${renderStimulusBox(q, { highlights: ui.highlights?.[q.id] || [], highlightMode: true })}
        <h2 style="margin:4px 0;">${renderRichText(q.prompt)}</h2>
        ${renderQuestionInput(q, {
          userAnswer,
          checked: false,
          mode: 'diagnostic',
          attemptId: attempt.id,
          crossedOptions: ui.crossed?.[q.id] || []
        })}

        <div class="row-between" style="padding-top:8px;border-top:1px solid var(--border);">
          <button class="btn btn-sm" data-action="diag-pause" data-attempt-id="${esc(attempt.id)}">Jeda &amp; Simpan</button>
          <div class="row">
            <button class="btn btn-sm" data-action="diag-nav" data-attempt-id="${esc(attempt.id)}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>&larr; Sebelumnya</button>
            ${idx < total - 1
              ? `<button class="btn btn-sm btn-primary" data-action="diag-nav" data-attempt-id="${esc(attempt.id)}" data-dir="1">Berikutnya &rarr;</button>`
              : `<button class="btn btn-sm btn-primary" data-action="diag-submit" data-attempt-id="${esc(attempt.id)}">Selesai &amp; Lihat Pemetaan</button>`}
          </div>
        </div>
      </article>
    </div>
  `;
}

export function renderDiagnosticResult(ctx, attempt) {
  const { catalog, questions } = ctx;
  if (!attempt) {
    return `<section class="card stack"><h1>Hasil diagnostik tidak ditemukan</h1><button class="btn btn-primary" data-route="/diagnostik">Kembali ke Diagnostik</button></section>`;
  }
  const res = attempt.result || evaluateDiagnostic(attempt, questions, catalog.exam_config);
  const priorityAreas = res.perSubtest.filter((s) => s.category === 'Sedang berkembang').slice(0, 3);

  return `
    <div class="stack-lg">
      <div class="row-between">
        <div>
          <span class="badge ${res.isIncomplete ? 'badge-warning' : 'badge-success'}">${res.isIncomplete ? 'Status: Incomplete (Sebagian Terjawab)' : 'Pemetaan Awal Selesai'}</span>
          <h1 style="margin-top:8px;">Hasil Diagnostik Awal</h1>
        </div>
        <button class="btn btn-sm" data-route="/diagnostik">Ulangi Diagnostik</button>
      </div>

      <section class="grid-3">
        <div class="card">
          <span class="muted small">Butir Dijawab</span>
          <h2 style="font-size:1.6rem;margin:4px 0;">${res.answeredCount} / ${res.totalQuestions}</h2>
        </div>
        <div class="card">
          <span class="muted small">Jawaban Tepat</span>
          <h2 style="font-size:1.6rem;margin:4px 0;">${res.totalCorrect} dari ${res.answeredCount}</h2>
        </div>
        <div class="card">
          <span class="muted small">Fokus Awal Disarankan</span>
          <h2 style="font-size:1.3rem;margin:6px 0;">${priorityAreas.length > 0 ? priorityAreas.map((p) => p.code).join(', ') : 'Lanjut penguatan merata'}</h2>
        </div>
      </section>

      <section class="card-muted">
        <strong>Batas Interpretasi &amp; Transparansi</strong>
        <p class="small muted" style="margin:6px 0 0;">${esc(res.limitationNote)}</p>
      </section>

      <section class="card stack">
        <h2>Peta Bukti per Subtes</h2>
        ${res.perSubtest.map((item) => {
          const lesson = catalog.lessons.find((l) => l.subtest_id === item.subtest_id);
          return `
            <div class="card-muted row-between">
              <div>
                <strong>${esc(item.code)} — ${esc(item.title)}</strong>
                <p class="small muted" style="margin:2px 0 0;">${esc(item.note)} (Sampel: ${item.answered}/${item.sampled} soal)</p>
              </div>
              <div class="row">
                <span class="${item.badgeClass}">${esc(item.category)}</span>
                ${lesson ? `<button class="btn btn-sm btn-primary" data-route="/materi/${esc(lesson.slug)}">Buka Materi</button>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </section>

      <div class="row">
        <button class="btn btn-primary" data-route="/">Kembali ke Beranda (Lihat Rekomendasi)</button>
        <button class="btn" data-route="/jadwal">Buka Jadwal Review</button>
      </div>
    </div>
  `;
}

export function renderCatalog(ctx) {
  const { catalog, ui, completedLessons } = ctx;
  const subtests = flattenSubtests(catalog.exam_config);
  const completedSet = new Set(completedLessons.map((l) => l.id));
  const query = (ui.catalogSearch || '').trim().toLowerCase();
  const filter = ui.catalogFilter || 'all';

  const downloadedSubtests = getDownloadedSubtestIds(ctx.offlinePacks);
  const offlineOnly = Boolean(ui.catalogOfflineOnly);
  const filteredSubtests = subtests.filter((st) => {
    if (filter !== 'all' && st.section_id !== filter) return false;
    if (offlineOnly && !downloadedSubtests.has(st.id)) return false;
    if (!query) return true;
    const topics = catalog.topics.filter((t) => t.subtest_id === st.id);
    const haystack = [st.title, st.code, st.focus, ...topics.map((t) => `${t.title} ${t.summary}`)].join(' ').toLowerCase();
    return haystack.includes(query);
  });

  return `
    <div class="stack-lg">
      <div class="row-between">
        <div class="page-header">
          <h1>Materi Belajar</h1>
          <p class="muted" style="margin:0;">${catalog.lessons.length} modul konsep inti lintas 7 subtes.</p>
        </div>
        <button class="btn btn-sm btn-accent" data-route="/lab">Lab Interaktif</button>
      </div>

      <div class="card stack" style="gap:12px;">
        <input id="catalog-search" class="input" type="search" aria-label="Cari materi" placeholder="Cari subtes atau topik..." value="${esc(ui.catalogSearch || '')}">
        <div class="chip-group" role="group" aria-label="Filter komponen ujian">
          <button class="chip ${filter === 'all' ? 'is-active' : ''}" data-action="catalog-filter" data-value="all">Semua (7)</button>
          <button class="chip ${filter === 'tps' ? 'is-active' : ''}" data-action="catalog-filter" data-value="tps">TPS (4)</button>
          <button class="chip ${filter === 'literasi' ? 'is-active' : ''}" data-action="catalog-filter" data-value="literasi">Literasi (3)</button>
          <button class="chip ${offlineOnly ? 'is-active' : ''}" data-action="catalog-offline-toggle">Offline (${downloadedSubtests.size})</button>
        </div>
      </div>

      ${filteredSubtests.length === 0 ? `
        <section class="card"><p class="muted" style="margin:0;">Tidak ada materi yang cocok dengan kata kunci "<strong>${esc(ui.catalogSearch)}</strong>". Coba kata kunci lain atau ubah filter.</p></section>
      ` : `
        <div class="grid-2">
          ${filteredSubtests.map((st) => {
            const topics = catalog.topics.filter((t) => t.subtest_id === st.id);
            const lessons = catalog.lessons.filter((l) => l.subtest_id === st.id);
            const doneCount = lessons.filter((l) => completedSet.has(l.id)).length;
            return `
              <article class="card stack" style="gap:12px;">
                <div class="row-between">
                  <span class="badge badge-brand">${esc(st.section_short)} &bull; ${esc(st.code)}</span>
                  <div class="row" style="gap:6px;">
                    ${downloadedSubtests.has(st.id) ? '<span class="badge badge-success">Offline siap</span>' : ''}
                    <span class="badge ${doneCount === lessons.length && lessons.length > 0 ? 'badge-success' : ''}">${doneCount}/${lessons.length} materi</span>
                  </div>
                </div>
                <div>
                  <h2>${esc(st.title)}</h2>
                  <p class="muted small" style="margin:0;">${esc(st.focus)}</p>
                </div>
                <ul class="small" style="margin:0;padding-left:18px;">
                  ${topics.map((t) => `<li><a href="#/materi/${esc(t.lesson_slug)}">${esc(t.title)}</a> (${t.estimated_minutes} mnt)${t.interactive_lab ? ' <span class="badge badge-brand">Interaktif</span>' : ''}</li>`).join('')}
                </ul>
                <div class="row">
                  <button class="btn btn-primary btn-sm" data-route="/belajar/${esc(st.id)}">Peta Topik</button>
                  <button class="btn btn-sm" data-action="quick-practice" data-subtest="${esc(st.id)}">Latihan ${esc(st.code)}</button>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;
}

export function renderSubtest(ctx, subtestId) {
  const { catalog, completedLessons, answers } = ctx;
  const subtests = flattenSubtests(catalog.exam_config);
  const st = subtests.find((s) => s.id === subtestId);
  if (!st) return `<section class="card"><h1>Subtes tidak ditemukan</h1><button class="btn" data-route="/belajar">Kembali ke Katalog</button></section>`;

  const topics = catalog.topics.filter((t) => t.subtest_id === st.id);
  const competencies = catalog.competencies.filter((c) => c.subtest_id === st.id);
  const completedSet = new Set(completedLessons.map((l) => l.id));
  const mastery = evaluateMastery(answers.filter((a) => a.subtest_id === st.id));

  return `
    <div class="stack-lg">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <button data-route="/belajar">Belajar</button>
        <span>/</span>
        <span>${esc(st.section_short)}</span>
        <span>/</span>
        <strong>${esc(st.title)}</strong>
      </nav>

      <section class="card stack">
        <div class="row-between">
          <span class="badge badge-brand">${esc(st.section_title)}</span>
          <span class="${mastery.badgeClass}">${esc(mastery.status)}${mastery.sample ? ` (${mastery.sample} soal)` : ''}</span>
        </div>
        <h1>${esc(st.title)} (${esc(st.code)})</h1>
        <p style="margin:0;">${esc(st.description)}</p>
        <p class="small muted" style="margin:0;"><strong>Cakupan utama:</strong> ${esc(st.focus)}</p>
        ${st.official_question_count ? `<p class="small muted" style="margin:0;"><strong>Referensi Ujian Asli SNPMB:</strong> ${st.official_question_count} soal dalam ${st.official_duration_minutes} menit (target ~${st.official_pace_seconds} detik/soal)${st.official_parts ? ` &bull; ${esc(st.official_parts)}` : ''}.</p>` : ''}
        <div class="row">
          <button class="btn btn-primary" data-action="quick-practice" data-subtest="${esc(st.id)}">Mulai Latihan ${esc(st.code)}</button>
          <button class="btn" data-route="/belajar">Kembali ke Katalog</button>
        </div>
      </section>

      <section class="stack">
        <h2>Peta Topik &amp; Materi</h2>
        ${topics.map((t) => {
          const lesson = catalog.lessons.find((l) => l.slug === t.lesson_slug);
          const isDone = lesson && completedSet.has(lesson.id);
          return `
            <article class="card stack" style="gap:10px;">
              <div class="row-between">
                <div class="row">
                  <span class="badge ${isDone ? 'badge-success' : ''}">${isDone ? '✓ Selesai dibaca' : 'Belum selesai'}</span>
                  ${t.interactive_lab ? '<span class="badge badge-brand">Ada Simulasi Interaktif</span>' : ''}
                </div>
                <span class="muted small">Estimasi ${t.estimated_minutes} menit</span>
              </div>
              <h3>${esc(t.title)}</h3>
              <p class="muted small" style="margin:0;">${esc(t.summary)}</p>
              <div class="row">
                <button class="btn btn-primary btn-sm" data-route="/materi/${esc(t.lesson_slug)}">Baca Materi</button>
                <button class="btn btn-sm" data-action="quick-practice" data-subtest="${esc(st.id)}">Latihan ${esc(st.code)}</button>
              </div>
            </article>
          `;
        }).join('')}
      </section>

      <section class="card stack">
        <h2>Kompetensi yang Dilatih</h2>
        ${competencies.map((c) => `
          <div class="card-muted">
            <h3>${esc(c.name)}</h3>
            <p class="small muted" style="margin:0 0 8px;">${esc(c.description)}</p>
            <ul class="small" style="margin:0;padding-left:18px;">
              ${c.indicators.map((ind) => `<li>${esc(ind)}</li>`).join('')}
            </ul>
          </div>
        `).join('')}
      </section>
    </div>
  `;
}

export function renderLesson(ctx, slug) {
  const { catalog, completedLessons, ui } = ctx;
  const lesson = catalog.lessons.find((l) => l.slug === slug);
  if (!lesson) return `<section class="card"><h1>Materi tidak ditemukan</h1><button class="btn" data-route="/belajar">Kembali ke Katalog</button></section>`;

  const subtests = flattenSubtests(catalog.exam_config);
  const st = subtests.find((s) => s.id === lesson.subtest_id);
  const topic = catalog.topics.find((t) => t.id === lesson.topic_id);
  const isDone = completedLessons.some((l) => l.id === lesson.id);
  const labState = ui.lab || {};

  let labEmbed = '';
  if (topic?.interactive_lab === 'logic-sim') labEmbed = renderLogicLabWidget(labState);
  else if (topic?.interactive_lab === 'balance-lab') labEmbed = renderBalanceLabWidget(labState);
  else if (topic?.interactive_lab === 'sentence-lab') labEmbed = renderSentenceLabWidget(labState);

  return `
    <div class="stack-lg">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <button data-route="/belajar">Belajar</button>
        <span>/</span>
        <button data-route="/belajar/${esc(lesson.subtest_id)}">${esc(st ? st.title : lesson.subtest_id)}</button>
        <span>/</span>
        <strong>${esc(lesson.title)}</strong>
      </nav>

      <article class="card stack">
        <div class="row-between">
          <span class="badge badge-brand">${esc(st ? st.code : '')} &bull; Estimasi ${lesson.estimated_minutes} menit</span>
          <span class="badge ${isDone ? 'badge-success' : ''}">${isDone ? '✓ Sudah ditandai selesai' : 'Sedang dipelajari'}</span>
        </div>
        <h1>${esc(lesson.title)}</h1>

        ${lesson.objectives?.length ? `
          <section class="card-muted">
            <h3>Tujuan Pembelajaran</h3>
            <ul class="small" style="margin:0;padding-left:18px;">
              ${lesson.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}
            </ul>
          </section>
        ` : ''}

        <div class="prose">${lesson.html}</div>

        ${labEmbed ? `<div class="stack" style="margin-top:8px;"><h2>Coba Langsung (Eksplorasi Interaktif)</h2>${labEmbed}</div>` : ''}

        ${lesson.glossary?.length ? `
          <section class="card-muted">
            <h3>Istilah Kunci</h3>
            <ul class="small" style="margin:0;padding-left:18px;">
              ${lesson.glossary.map((g) => `<li>${esc(g)}</li>`).join('')}
            </ul>
          </section>
        ` : ''}

        <div class="row" style="padding-top:8px;border-top:1px solid var(--border);">
          <button class="btn ${isDone ? '' : 'btn-primary'}" data-action="toggle-lesson-done" data-lesson-id="${esc(lesson.id)}">
            ${isDone ? '✓ Selesai (Klik untuk batalkan)' : 'Tandai Materi Selesai'}
          </button>
          <button class="btn btn-accent" data-action="quick-practice" data-subtest="${esc(lesson.subtest_id)}">
            Lanjut Latihan Soal ${esc(st ? st.code : '')}
          </button>
        </div>
      </article>
    </div>
  `;
}

export function renderPracticeSetup(ctx) {
  const { catalog, questions, drillManifest, activeSession } = ctx;
  const bank = getBankStats(questions, drillManifest);
  const subtests = flattenSubtests(catalog.exam_config);
  const curated = bank.curated;
  const typeCounts = {
    single_choice: curated.filter((q) => q.type === 'single_choice').length,
    complex_table: curated.filter((q) => q.type === 'complex_table').length,
    multi_select: curated.filter((q) => q.type === 'multi_select').length,
    short_answer: curated.filter((q) => q.type === 'short_answer').length
  };
  const packCounts = {
    ori01: curated.filter((q) => q.pack_id === 'ori01').length,
    core: curated.filter((q) => !q.pack_id).length
  };

  return `
    <div class="stack-lg">
      <div class="page-header">
        <h1>Latihan Soal</h1>
        <p class="muted" style="margin:0;">${fmtIdNum(bank.totalCount)} soal orisinal terverifikasi (${bank.curatedCount} kurasi${bank.drillTotal ? ` + ${fmtIdNum(bank.drillTotal)} drill parametrik` : ''}).</p>
      </div>

      ${activeSession ? `
        <section class="card" style="border-left:4px solid var(--brand);">
          <div class="row-between">
            <div>
              <strong>${esc(activeSession.title)}</strong>
              <p class="small muted" style="margin:2px 0 0;">Soal ${activeSession.currentIndex + 1} dari ${activeSession.questionIds.length}</p>
            </div>
            <button class="btn btn-primary btn-sm" data-route="/latihan/sesi/${esc(activeSession.id)}">Lanjutkan</button>
          </div>
        </section>
      ` : ''}

      <form id="practice-setup-form" class="card stack">
        <div class="grid-2">
          <div class="field">
            <label for="setup-pack">Paket Soal</label>
            <select id="setup-pack" name="packId" class="select">
              <optgroup label="Soal Kurasi Editorial (${bank.curatedCount})">
                <option value="all">Semua Kurasi (${bank.curatedCount} soal)</option>
                ${packCounts.ori01 ? `<option value="ori01">TO Orisinal SNBT #1 (${packCounts.ori01} soal)</option>` : ''}
                ${packCounts.core ? `<option value="core">Modul Inti Ruang Belajar (${packCounts.core} soal)</option>` : ''}
              </optgroup>
              ${bank.drillTotal > 0 ? `
                <optgroup label="Drill Parametrik Terverifikasi (${fmtIdNum(bank.drillTotal)})">
                  ${['pu', 'pk', 'pm'].filter((s) => bank.drillBySub[s]).map((s) => `<option value="drill-${s}">Bank Drill ${s.toUpperCase()} (${fmtIdNum(bank.drillBySub[s])} soal)</option>`).join('')}
                </optgroup>
              ` : ''}
            </select>
          </div>

          <div class="field">
            <label for="setup-subtest">Subtes</label>
            <select id="setup-subtest" name="subtestId" class="select">
              <option value="all">Semua 7 Subtes (${bank.curatedCount} kurasi)</option>
              ${subtests.map((st) => {
                const c = curated.filter((q) => q.subtest_id === st.id).length;
                const d = Number(bank.drillBySub[st.id] || 0);
                return `<option value="${esc(st.id)}">${esc(st.code)} — ${esc(st.title)} (${c}${d ? ` + ${fmtIdNum(d)} drill` : ''})</option>`;
              }).join('')}
            </select>
          </div>

          <div class="field">
            <label for="setup-qtype">Format Soal</label>
            <select id="setup-qtype" name="questionType" class="select">
              <option value="all">Semua Format</option>
              <option value="single_choice">Pilihan Ganda (${typeCounts.single_choice} kurasi)</option>
              <option value="complex_table">Tabel Benar/Salah (${typeCounts.complex_table} kurasi)</option>
              <option value="multi_select">Multi-Pilih (${typeCounts.multi_select} kurasi)</option>
              <option value="short_answer">Isian Singkat (${typeCounts.short_answer} kurasi)</option>
            </select>
          </div>

          <div class="field">
            <label for="setup-difficulty">Tingkat Kesulitan</label>
            <select id="setup-difficulty" name="difficulty" class="select">
              <option value="all">Semua Tingkat</option>
              <option value="dasar">Dasar</option>
              <option value="menengah">Menengah</option>
              <option value="lanjut">Lanjut</option>
            </select>
          </div>

          <div class="field">
            <label for="setup-count">Jumlah Soal</label>
            <select id="setup-count" name="count" class="select">
              <option value="5">5 soal</option>
              <option value="10" selected>10 soal</option>
              <option value="15">15 soal</option>
              <option value="20">20 soal</option>
              <option value="30">30 soal</option>
              <option value="50">50 soal</option>
            </select>
          </div>

          <div class="field">
            <label for="setup-order">Urutan &amp; Mode</label>
            <div class="row" style="gap:8px;flex-wrap:nowrap;">
              <select id="setup-order" name="orderMode" class="select" aria-label="Urutan soal">
                <option value="smart" selected>Cerdas</option>
                <option value="shuffle">Acak</option>
                <option value="sequential">Berurutan</option>
              </select>
              <select id="setup-mode" name="mode" class="select" aria-label="Mode latihan">
                <option value="belajar">Dengan Hint</option>
                <option value="mandiri">Tanpa Hint</option>
              </select>
            </div>
          </div>
        </div>

        <div class="row">
          <button type="submit" id="practice-start-btn" class="btn btn-primary">Mulai Latihan</button>
          <button type="button" class="btn" data-route="/catatan">Ulangi Catatan Salah</button>
          <span id="practice-match-hint" class="small muted"></span>
        </div>
      </form>
    </div>
  `;
}

export function renderQuestionRunner(ctx, session) {
  const { catalog, questions, mistakes, ui } = ctx;
  if (!session) {
    return `<section class="card stack"><h1>Sesi latihan tidak ditemukan</h1><button class="btn btn-primary" data-route="/latihan">Kembali ke Latihan</button></section>`;
  }

  const qMap = new Map(questions.map((q) => [q.id, q]));
  const total = session.questionIds.length;
  const idx = Math.min(Math.max(0, session.currentIndex), total - 1);
  const q = qMap.get(session.questionIds[idx]);
  if (!q) return `<section class="card"><p>Soal tidak tersedia.</p></section>`;

  const itemState = session.items[q.id] || { selected: null, checked: false, hintLevel: 0, flagged: false };
  const evalResult = itemState.checked ? evaluateQuestionAnswer(q, itemState.selected) : { isCorrect: false };
  const isCorrect = evalResult.isCorrect;
  const subtests = flattenSubtests(catalog.exam_config);
  const st = subtests.find((s) => s.id === q.subtest_id);
  const inMistakes = mistakes.some((m) => m.id === q.id);
  const checkedCount = Object.values(session.items || {}).filter((it) => it.checked).length;
  const pct = Math.round(((idx + 1) / total) * 100);
  const canHint = session.mode === 'belajar' && !itemState.checked && itemState.hintLevel < (q.hints?.length || 0);
  const isPadOpen = Boolean(ui.scratchpadOpen?.[q.id]);
  const readyToCheck = isAnswerProvided(q, itemState.selected);
  const packTag = getPackShortLabel(q);
  const isMapOpen = Boolean(ui.practiceMapOpen);

  return `
    <div class="stack-lg">
      <div class="row-between">
        <div class="row" style="gap:6px;">
          <span class="badge badge-brand">${esc(st ? st.code : q.subtest_id.toUpperCase())}${packTag ? ` &bull; ${esc(packTag)}` : ''}</span>
          <span class="badge">${esc(getQuestionFormatBadge(q))}</span>
        </div>
        <div class="row" style="gap:8px;">
          ${total > 1 ? `<button type="button" class="btn btn-sm ${isMapOpen ? 'btn-accent' : ''}" data-action="practice-map-toggle" aria-expanded="${isMapOpen ? 'true' : 'false'}">Peta Soal</button>` : ''}
          ${renderScratchpadToolbar(q.id, isPadOpen)}
          <button type="button" class="btn btn-sm" data-action="show-shortcuts" title="Pintasan Keyboard">&#9000;</button>
        </div>
      </div>

      ${total > 1 && isMapOpen ? `
        <section class="card stack" style="gap:10px;" aria-label="Navigasi nomor soal latihan">
          <div class="q-grid">
            ${session.questionIds.map((qid, i) => {
              const stItem = session.items?.[qid];
              const qObj = qMap.get(qid);
              const done = Boolean(stItem?.checked);
              const ok = done && qObj && evaluateQuestionAnswer(qObj, stItem.selected).isCorrect;
              let cls = 'q-num-btn';
              if (i === idx) cls += ' is-current';
              if (done) cls += ok ? ' is-answered' : ' is-wrong-num';
              else if (stItem?.flagged) cls += ' is-flagged';
              return `<button type="button" class="${cls}" data-action="practice-jump" data-index="${i}" aria-label="Soal ${i + 1}${done ? (ok ? ', benar' : ', salah') : ''}">${i + 1}</button>`;
            }).join('')}
          </div>
        </section>
      ` : ''}

      <div class="stack" style="gap:6px;">
        <div class="row-between small muted">
          <span>Soal ${idx + 1} / ${total}</span>
          <span>${checkedCount}/${total} diperiksa</span>
        </div>
        <div class="progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
      </div>

      ${getScratchpadMarkup(q.id, isPadOpen)}

      <article class="card stack">
        ${renderStimulusBox(q, { highlights: ui.highlights?.[q.id] || [], highlightMode: true })}
        <h2 style="margin:4px 0;">${renderRichText(q.prompt)}</h2>

        ${renderQuestionInput(q, {
          userAnswer: itemState.selected,
          checked: itemState.checked,
          mode: 'practice',
          crossedOptions: ui.crossed?.[q.id] || []
        })}

        ${itemState.hintLevel > 0 ? `
          <section class="hint-card stack" style="gap:8px;" aria-live="polite">
            <strong class="small">Petunjuk (${itemState.hintLevel}/${q.hints.length})</strong>
            <ol class="small" style="margin:0;padding-left:20px;">
              ${q.hints.slice(0, itemState.hintLevel).map((h) => `<li>${renderRichText(h)}</li>`).join('')}
            </ol>
          </section>
        ` : ''}

        <div class="row-between" style="padding-top:8px;border-top:1px solid var(--border);">
          <div class="row">
            ${!itemState.checked ? `
              <button class="btn btn-primary" data-action="check-answer" data-qid="${esc(q.id)}" ${readyToCheck ? '' : 'disabled'}>Periksa</button>
            ` : ''}
            ${canHint ? `
              <button class="btn" data-action="next-hint" data-qid="${esc(q.id)}">Hint ${itemState.hintLevel + 1}/${q.hints.length}</button>
            ` : ''}
            <button class="btn ${itemState.flagged || inMistakes ? 'btn-accent' : ''}" data-action="flag-mistake" data-qid="${esc(q.id)}">
              ${itemState.flagged || inMistakes ? '★ Catatan' : '☆ Simpan'}
            </button>
          </div>
          <div class="row">
            <button class="btn btn-sm" data-action="nav-question" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>&larr;</button>
            <button class="btn btn-sm btn-primary" data-action="nav-question" data-dir="1">${idx === total - 1 ? 'Selesai' : 'Lanjut &rarr;'}</button>
          </div>
        </div>
      </article>

      ${itemState.checked ? `
        <section class="feedback-panel ${isCorrect ? 'is-correct' : 'is-wrong'} stack" aria-live="polite">
          <div class="row-between">
            <h3 style="margin:0;">${isCorrect ? '✓ Benar' : `✕ Belum Tepat — Kunci: ${esc(formatCorrectKey(q))}`}</h3>
            <div class="row" style="gap:6px;">
              ${isCorrect && inMistakes ? `<button class="btn btn-sm btn-primary" data-action="resolve-mistake" data-qid="${esc(q.id)}">✓ Sudah Paham</button>` : ''}
              <button class="btn btn-sm" data-action="report-question" data-qid="${esc(q.id)}" data-subtest="${esc(q.subtest_id)}">Laporkan</button>
            </div>
          </div>
          ${renderExplanationFeedback(q)}
        </section>
      ` : ''}
    </div>
  `;
}

export function renderMistakeNotebook(ctx) {
  const { catalog, questions, mistakes, ui } = ctx;
  const subtests = flattenSubtests(catalog.exam_config);
  const subMap = new Map(subtests.map((s) => [s.id, s]));
  const qMap = new Map(questions.map((q) => [q.id, q]));

  const filterSub = ui.mistakeSubtest || 'all';
  const filterStatus = ui.mistakeStatus || 'all';
  const searchQ = (ui.mistakeSearch || '').trim().toLowerCase();

  const visible = mistakes.filter((m) => {
    if (filterSub !== 'all' && m.subtest_id !== filterSub) return false;
    if (filterStatus !== 'all' && m.status !== filterStatus) return false;
    const qObj = qMap.get(m.id);
    if (!qObj) return false;
    if (searchQ) {
      const hay = `${qObj.prompt || ''} ${qObj.stimulus?.content || ''} ${m.reflection || ''} ${m.subtest_id}`.toLowerCase();
      if (!hay.includes(searchQ)) return false;
    }
    return true;
  });

  return `
    <div class="stack-lg">
      <div class="row-between">
        <div class="page-header">
          <h1>Catatan Kesalahan</h1>
          <p class="muted" style="margin:0;">Ulangi soal yang pernah salah agar konsep makin kuat.</p>
        </div>
        ${visible.length > 0 ? `<button class="btn btn-primary" data-action="practice-mistakes">Ulangi ${visible.length} Soal</button>` : ''}
      </div>

      <div class="card row">
        <div class="field" style="flex:1.4;min-width:200px;">
          <label for="mistake-search">Cari Catatan</label>
          <input id="mistake-search" type="search" class="input" placeholder="Kata kunci soal atau refleksi..." value="${esc(ui.mistakeSearch || '')}">
        </div>
        <div class="field" style="flex:1;min-width:160px;">
          <label for="mistake-filter-subtest">Filter Subtes</label>
          <select id="mistake-filter-subtest" class="select">
            <option value="all">Semua Subtes</option>
            ${subtests.map((st) => `<option value="${esc(st.id)}" ${filterSub === st.id ? 'selected' : ''}>${esc(st.code)} — ${esc(st.title)}</option>`).join('')}
          </select>
        </div>
        <div class="field" style="flex:1;min-width:180px;">
          <label for="mistake-filter-status">Status Review</label>
          <select id="mistake-filter-status" class="select">
            <option value="all" ${filterStatus === 'all' ? 'selected' : ''}>Semua Status</option>
            <option value="perlu_diulang" ${filterStatus === 'perlu_diulang' ? 'selected' : ''}>Perlu diulang</option>
            <option value="sudah_paham" ${filterStatus === 'sudah_paham' ? 'selected' : ''}>Sudah paham</option>
          </select>
        </div>
      </div>

      ${visible.length === 0 ? `
        <section class="card stack">
          <p style="margin:0;">Belum ada catatan kesalahan pada filter ini.</p>
          <div><button class="btn btn-primary btn-sm" data-route="/latihan">Mulai Latihan Soal</button></div>
        </section>
      ` : `
        <div class="stack">
          ${visible.map((m) => {
            const q = qMap.get(m.id);
            const st = subMap.get(m.subtest_id);
            return `
              <article class="card stack" style="gap:12px;">
                <div class="row-between">
                  <div class="row">
                    <span class="badge badge-brand">${esc(st ? st.code : m.subtest_id)}</span>
                    <span class="badge">${esc(getQuestionFormatBadge(q))}</span>
                    <span class="badge ${m.status === 'sudah_paham' ? 'badge-success' : 'badge-warning'}">${m.status === 'sudah_paham' ? '✓ Sudah paham' : 'Perlu diulang'}</span>
                  </div>
                  <span class="small muted">Salah ${m.wrong_count || 0}x</span>
                </div>
                <div>
                  ${q.stimulus?.content ? `<p class="small muted" style="margin:0 0 6px;">${renderRichText(q.stimulus.content.slice(0, 200))}${q.stimulus.content.length > 200 ? '...' : ''}</p>` : ''}
                  <h3 style="margin:0;">${renderRichText(q.prompt)}</h3>
                  <p class="small muted" style="margin:4px 0 0;">Kunci: <strong>${esc(formatCorrectKey(q))}</strong></p>
                </div>
                <div class="grid-2">
                  <div class="field">
                    <label for="reason-${esc(m.id)}">Tipe kesalahan</label>
                    <select id="reason-${esc(m.id)}" class="select" data-action="mistake-reason" data-qid="${esc(m.id)}">
                      ${MISTAKE_REASONS.map((r) => `<option value="${esc(r.id)}" ${m.reason === r.id ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="field">
                    <label for="status-${esc(m.id)}">Status pemahaman</label>
                    <select id="status-${esc(m.id)}" class="select" data-action="mistake-status" data-qid="${esc(m.id)}">
                      <option value="perlu_diulang" ${m.status === 'perlu_diulang' ? 'selected' : ''}>Perlu diulang</option>
                      <option value="sudah_paham" ${m.status === 'sudah_paham' ? 'selected' : ''}>Sudah paham</option>
                    </select>
                  </div>
                </div>
                <div class="field">
                  <label for="reflect-${esc(m.id)}">Refleksi: "Apa yang membuat saya keliru?"</label>
                  <textarea id="reflect-${esc(m.id)}" class="textarea" data-action="mistake-reflection" data-qid="${esc(m.id)}" placeholder="Tulis catatan singkat agar ingat saat bertemu pola soal serupa...">${esc(m.reflection || '')}</textarea>
                </div>
                <div class="row">
                  <button class="btn btn-primary btn-sm" data-action="retry-single" data-qid="${esc(m.id)}">Ulangi Soal Ini</button>
                  <button class="btn btn-danger btn-sm" data-action="delete-mistake" data-qid="${esc(m.id)}">Hapus dari Catatan</button>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;
}

export function renderSchedule(ctx) {
  const { catalog, reviews, completedLessons, prefs, sessions } = ctx;
  const nowMs = Date.now();
  const due = (reviews || []).filter((r) => r.status !== 'done' && Date.parse(r.due_at || '') <= nowMs);
  const upcoming = (reviews || []).filter((r) => r.status !== 'done' && Date.parse(r.due_at || '') > nowMs);
  const completedSet = new Set(completedLessons.map((l) => l.id));
  const newLessons = catalog.lessons.filter((l) => !completedSet.has(l.id)).slice(0, 4);
  const weekSessions = filterByPeriod(sessions, 7, 'started_at').length;

  return `
    <div class="stack-lg">
      <div class="page-header">
        <h1>Jadwal Review</h1>
        <p class="muted" style="margin:0;">Pengulangan berjeda otomatis dari riwayat latihanmu.</p>
      </div>

      <section class="card row-between">
        <strong>Target Mingguan: ${weekSessions} / ${prefs.weeklyGoalSessions} sesi</strong>
        <div class="row">
          <select id="weekly-goal-select" class="select" aria-label="Target mingguan" style="width:auto;">
            ${[2, 3, 4, 5, 7].map((n) => `<option value="${n}" ${prefs.weeklyGoalSessions === n ? 'selected' : ''}>${n} sesi / minggu</option>`).join('')}
          </select>
        </div>
      </section>

      <section class="card stack">
        <h2>Review Jatuh Tempo (${due.length})</h2>
        ${due.length === 0 ? `
          <p class="small muted" style="margin:0;">Tidak ada review jatuh tempo hari ini. Kamu bisa mencoba sesi latihan singkat atau membaca materi baru di bawah.</p>
        ` : due.map((r) => `
          <div class="card-muted row-between">
            <div>
              <strong>${esc(r.title)}</strong>
              <p class="small muted" style="margin:2px 0 0;">Jadwal: ${formatShortDate(r.due_at)} &bull; Interval ${r.interval_days || 1} hari</p>
            </div>
            <div class="row">
              <button class="btn btn-primary btn-sm" data-action="quick-practice" data-subtest="${esc(r.subtest_id)}">Review Sekarang</button>
              <button class="btn btn-sm" data-action="review-snooze" data-review-id="${esc(r.id)}" data-days="2">Tunda +2 Hari</button>
              <button class="btn btn-sm" data-action="review-done" data-review-id="${esc(r.id)}">Tandai Selesai</button>
            </div>
          </div>
        `).join('')}
      </section>

      <section class="grid-2">
        <div class="card stack">
          <h2>Materi Baru yang Disarankan</h2>
          ${newLessons.length === 0 ? `<p class="small muted" style="margin:0;">Semua materi saat ini sudah selesai kamu baca!</p>` : newLessons.map((l) => `
            <div class="card-muted row-between">
              <div>
                <strong>${esc(l.title)}</strong>
                <p class="small muted" style="margin:2px 0 0;">Estimasi ${l.estimated_minutes} menit</p>
              </div>
              <button class="btn btn-sm btn-primary" data-route="/materi/${esc(l.slug)}">Baca</button>
            </div>
          `).join('')}
        </div>

        <div class="card stack">
          <h2>Review Mendatang (${upcoming.length})</h2>
          ${upcoming.length === 0 ? `<p class="small muted" style="margin:0;">Jadwal pengulangan otomatis muncul setelah kamu mengerjakan latihan soal.</p>` : upcoming.slice(0, 5).map((r) => `
            <div class="card-muted row-between">
              <div>
                <strong>${esc(r.title)}</strong>
                <p class="small muted" style="margin:2px 0 0;">Jatuh tempo: ${formatShortDate(r.due_at)} (interval ${r.interval_days || 1} hari)</p>
              </div>
              <button class="btn btn-sm" data-action="review-snooze" data-review-id="${esc(r.id)}" data-days="3">+3 Hari</button>
            </div>
          `).join('')}
        </div>
      </section>
    </div>
  `;
}

export function renderProgress(ctx) {
  const { catalog, answers, completedLessons, mistakes, diagnostics, tryouts, ui } = ctx;
  const subtests = flattenSubtests(catalog.exam_config);
  const period = ui.progressPeriod || '30';
  const filteredAnswers = filterByPeriod(answers, period, 'timestamp');
  const totalCorrect = filteredAnswers.filter((a) => a.is_correct).length;
  const overallAcc = filteredAnswers.length ? Math.round((totalCorrect / filteredAnswers.length) * 100) : null;
  const daily = buildDailyActivitySummary(answers, 7);
  const maxDay = Math.max(1, ...daily.map((d) => d.total));
  const latestDiag = (diagnostics || []).find((d) => d.status === 'submitted');
  const latestTryout = (tryouts || []).find((t) => t.status === 'submitted');

  return `
    <div class="stack-lg">
      <div class="row-between">
        <div class="page-header">
          <h1>Progres Belajar</h1>
          <p class="muted" style="margin:0;">Ringkasan latihan dan penguasaan per subtes.</p>
        </div>
        <div class="chip-group" role="group" aria-label="Filter rentang waktu">
          ${[['7', '7 Hari'], ['30', '30 Hari'], ['90', '90 Hari'], ['all', 'Semua']].map(([val, lbl]) => `
            <button class="chip ${period === val ? 'is-active' : ''}" data-action="progress-period" data-value="${val}">${lbl}</button>
          `).join('')}
        </div>
      </div>

      <section class="grid-3">
        <div class="card">
          <span class="muted small">Materi Selesai</span>
          <h2 style="font-size:1.6rem;margin:4px 0;">${completedLessons.length} / ${catalog.lessons.length}</h2>
        </div>
        <div class="card">
          <span class="muted small">Jawaban pada Periode Ini</span>
          <h2 style="font-size:1.6rem;margin:4px 0;">${filteredAnswers.length} soal</h2>
        </div>
        <div class="card">
          <span class="muted small">Akurasi &amp; Tryout Terakhir</span>
          <h2 style="font-size:1.35rem;margin:4px 0;">${overallAcc === null ? 'Belum cukup data' : `${overallAcc}% (${totalCorrect}/${filteredAnswers.length})`}</h2>
          ${latestTryout?.result?.simulated_score ? `<p class="small muted" style="margin:0;">Skor Simulasi Tryout terakhir: <strong>${latestTryout.result.simulated_score}</strong></p>` : ''}
        </div>
      </section>

      <section class="card stack">
        <div class="row-between">
          <h2>Aktivitas 7 Hari Terakhir</h2>
          ${latestDiag ? `<button class="btn btn-sm" data-route="/diagnostik/hasil/${esc(latestDiag.id)}">Hasil Diagnostik Terakhir</button>` : `<button class="btn btn-sm" data-route="/diagnostik">Mulai Diagnostik</button>`}
        </div>
        <div class="trend-bars" role="img" aria-label="Grafik batang jumlah soal dikerjakan selama 7 hari terakhir">
          ${daily.map((d) => {
            const h = Math.round((d.total / maxDay) * 100);
            return `
              <div class="trend-col">
                <span class="small muted">${d.total}</span>
                <div class="trend-bar-wrap"><div class="trend-bar" style="height:${d.total ? Math.max(12, h) : 4}%"></div></div>
                <span class="small muted">${esc(d.label)}</span>
              </div>
            `;
          }).join('')}
        </div>
        <details class="small">
          <summary style="cursor:pointer;font-weight:600;">Lihat tabel ringkasan alternatif (aksesibel)</summary>
          <table class="data-table" style="margin-top:8px;">
            <thead><tr><th>Tanggal</th><th>Soal Dikerjakan</th><th>Benar</th></tr></thead>
            <tbody>
              ${daily.map((d) => `<tr><td>${esc(d.label)}</td><td>${d.total}</td><td>${d.correct}</td></tr>`).join('')}
            </tbody>
          </table>
        </details>
      </section>

      <section class="card stack">
        <h2>Peta Bukti per Subtes</h2>
        <div class="stack">
          ${subtests.map((st) => {
            const stAns = filteredAnswers.filter((a) => a.subtest_id === st.id);
            const m = evaluateMastery(stAns);
            const stMistakes = mistakes.filter((x) => x.subtest_id === st.id && x.status !== 'sudah_paham').length;
            return `
              <div class="card-muted row-between">
                <div>
                  <strong>${esc(st.code)} — ${esc(st.title)}</strong>
                  <p class="small muted" style="margin:2px 0 0;">
                    Sampel: ${m.sample} soal${m.accuracy !== null ? ` &bull; Akurasi: ${m.accuracy}%` : ''}${m.assistedCount ? ` &bull; Pakai hint: ${m.assistedCount}` : ''} &bull; Catatan aktif: ${stMistakes}
                  </p>
                </div>
                <div class="row">
                  <span class="${m.badgeClass}">${esc(m.status)}</span>
                  <button class="btn btn-sm" data-action="quick-practice" data-subtest="${esc(st.id)}">Latih</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <section class="card stack">
        <h2>Rincian per Kompetensi (${catalog.competencies.length} Kompetensi)</h2>
        <div class="grid-2">
          ${catalog.competencies.map((comp) => {
            const cAns = filteredAnswers.filter((a) => (a.competency_ids || []).includes(comp.id));
            const m = evaluateMastery(cAns);
            return `
              <div class="card-muted stack" style="gap:6px;">
                <div class="row-between">
                  <span class="badge">${esc(comp.subtest_id.toUpperCase())}</span>
                  <span class="${m.badgeClass}">${esc(m.status)}</span>
                </div>
                <strong class="small">${esc(comp.name)}</strong>
                <span class="small muted">Bukti: ${m.sample} soal${m.accuracy !== null ? ` (${m.accuracy}% benar)` : ''}</span>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    </div>
  `;
}

export function renderSettings(ctx) {
  const { prefs, ui, cloudStatus, cloudSession } = ctx;
  return `
    <div class="stack-lg">
      <div class="page-header">
        <h1>Pengaturan</h1>
        <p class="muted" style="margin:0;">Tampilan, backup JSON, dan pengelolaan data lokal.</p>
      </div>

      <section class="card stack">
        <h2>Tampilan &amp; Aksesibilitas</h2>
        <div class="grid-2">
          <div class="field">
            <label for="pref-theme">Tema Warna</label>
            <select id="pref-theme" class="select">
              <option value="light" ${prefs.theme === 'light' ? 'selected' : ''}>Terang (Default)</option>
              <option value="dark" ${prefs.theme === 'dark' ? 'selected' : ''}>Gelap (Nyaman di malam hari)</option>
            </select>
          </div>
          <div class="field">
            <label for="pref-scale">Ukuran Teks</label>
            <select id="pref-scale" class="select">
              <option value="normal" ${prefs.textScale === 'normal' ? 'selected' : ''}>Normal (100%)</option>
              <option value="large" ${prefs.textScale === 'large' ? 'selected' : ''}>Besar (112%)</option>
              <option value="xlarge" ${prefs.textScale === 'xlarge' ? 'selected' : ''}>Sangat Besar (124%)</option>
            </select>
          </div>
        </div>
      </section>

      <section class="card stack">
        <h2>Backup &amp; Pemulihan Data Lokal</h2>
        <p class="small muted" style="margin:0;">Ekspor seluruh progres (termasuk diagnostik, tryout, rencana PTN &amp; jadwal review) ke file JSON sebelum mengganti perangkat atau membersihkan cache browser.</p>
        <div class="row">
          <button class="btn btn-primary" data-action="export-backup">Ekspor Backup JSON</button>
          <label class="btn" style="cursor:pointer;">
            Impor Backup JSON
            <input id="import-backup-input" type="file" accept="application/json,.json" hidden>
          </label>
        </div>
      </section>

      <section class="card stack">
        <div class="row-between">
          <h2 style="margin:0;">Sinkronisasi Cloud (Opt-In &bull; Cloudflare D1)</h2>
          <span class="badge ${cloudStatus?.available ? 'badge-success' : ''}">${cloudStatus?.available ? 'Worker API Aktif' : 'Mode Lokal Saja'}</span>
        </div>
        ${!cloudStatus?.available ? `
          <p class="small muted" style="margin:0;">Berjalan dalam mode lokal. Semua fitur belajar, tryout, dan backup JSON tetap aktif penuh.</p>
        ` : !cloudSession ? `
          <p class="small muted" style="margin:0;">Opsional: aktifkan sinkronisasi dengan ID pseudonymous (tanpa email, tanpa nama lengkap, tanpa data sensitif). Kamu bisa menghapus data cloud kapan saja.</p>
          <div><button class="btn btn-primary btn-sm" data-action="cloud-opt-in">Setuju &amp; Aktifkan Sinkronisasi</button></div>
        ` : `
          <p class="small muted" style="margin:0;">Terhubung sebagai <code>${esc(cloudSession.user_id)}</code>${cloudSession.last_synced_at ? ` &bull; Sinkron terakhir: ${formatShortDate(cloudSession.last_synced_at)}` : ''}.</p>
          <div class="row">
            <button class="btn btn-primary btn-sm" data-action="cloud-push">Kirim Progres ke Cloud</button>
            <button class="btn btn-sm" data-action="cloud-pull">Tarik Progres dari Cloud</button>
            <button class="btn btn-danger btn-sm" data-action="cloud-delete">Hapus Akun &amp; Data Cloud</button>
          </div>
        `}
      </section>

      <section class="card stack" style="border-color:var(--danger);">
        <h2>Reset Semua Data Lokal</h2>
        <p class="small muted" style="margin:0;">Menghapus seluruh riwayat latihan, diagnostik, jadwal review, materi selesai, dan Mistake Notebook di browser ini.</p>
        ${!ui.confirmResetStep ? `
          <div><button class="btn btn-danger" data-action="reset-step-1">Mulai Reset Data Lokal</button></div>
        ` : `
          <div class="card-muted stack" style="border-color:var(--danger);">
            <strong>Konfirmasi Langkah 2: Yakin ingin menghapus seluruh data belajar lokal?</strong>
            <div class="row">
              <button class="btn btn-danger" data-action="reset-step-2">Ya, Hapus Semua Data Sekarang</button>
              <button class="btn" data-action="reset-cancel">Batal</button>
            </div>
          </div>
        `}
      </section>
    </div>
  `;
}

export function renderOfflineManager(ctx) {
  const { packManifest, offlinePacks, storageQuota, ui } = ctx;
  const packs = packManifest?.packs || [];
  const storedMap = new Map((offlinePacks || []).map((p) => [p.id, p]));
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const downloadedList = packs.filter((p) => resolvePackState(p, storedMap.get(p.id), ui.packTransient?.[p.id]) === 'downloaded');
  const totalDownloadedBytes = downloadedList.reduce((acc, p) => acc + (p.size_bytes || 0), 0);
  const totalAvailableBytes = packs.reduce((acc, p) => acc + (p.size_bytes || 0), 0);
  const anyNotDownloaded = downloadedList.length < packs.length;

  const statusMeta = {
    not_downloaded: { label: 'Belum diunduh', cls: 'badge' },
    downloading: { label: 'Mengunduh...', cls: 'badge badge-brand' },
    downloaded: { label: '✓ Tersedia offline', cls: 'badge badge-success' },
    update_available: { label: 'Pembaruan tersedia', cls: 'badge badge-warning' },
    failed: { label: 'Gagal mengunduh', cls: 'badge badge-danger' },
    removed: { label: 'Dihapus dari perangkat', cls: 'badge' }
  };

  return `
    <div class="stack-lg">
      <div class="row-between">
        <div class="page-header">
          <h1>Paket Offline</h1>
          <p class="muted" style="margin:0;">Unduh subtes untuk belajar tanpa internet.</p>
        </div>
        <span class="badge ${isOffline ? 'badge-warning' : 'badge-success'}">${isOffline ? 'Offline' : 'Online'}</span>
      </div>

      <section class="grid-3">
        <div class="card">
          <span class="muted small">Paket Tersimpan</span>
          <h2 style="font-size:1.55rem;margin:4px 0;">${downloadedList.length} / ${packs.length} subtes</h2>
          <p class="small muted" style="margin:0;">Ukuran paket tersimpan: ${formatBytes(totalDownloadedBytes)}</p>
        </div>
        <div class="card">
          <span class="muted small">Estimasi Total 7 Paket</span>
          <h2 style="font-size:1.55rem;margin:4px 0;">${formatBytes(totalAvailableBytes)}</h2>
          <p class="small muted" style="margin:0;">Ringan &amp; teks-first untuk kuota hemat.</p>
        </div>
        <div class="card">
          <span class="muted small">Ruang Browser (Estimasi)</span>
          <h2 style="font-size:1.35rem;margin:4px 0;">${storageQuota?.supported ? `${formatBytes(storageQuota.usage)} terpakai` : 'Tidak tersedia'}</h2>
          <p class="small muted" style="margin:0;">${storageQuota?.supported ? `Kuota: ${formatBytes(storageQuota.quota)} (${storageQuota.percent}%)` : 'Browser tidak melaporkan kuota.'}</p>
        </div>
      </section>

      <section class="card row-between">
        <div>
          <strong>Unduh Sekaligus &amp; Strategi Backup</strong>
          <p class="small muted" style="margin:4px 0 0;">Paket konten disimpan di Cache Storage; progres tersimpan terpisah di IndexedDB dan bisa dibackup kapan saja.</p>
        </div>
        <div class="row">
          <button class="btn btn-primary btn-sm" data-action="pack-download-all" ${isOffline || !anyNotDownloaded ? 'disabled' : ''}>
            ${anyNotDownloaded ? 'Unduh Semua Paket' : '✓ Semua Paket Sudah Offline'}
          </button>
          <button class="btn btn-sm" data-route="/pengaturan">Backup IndexedDB</button>
        </div>
      </section>

      <section class="stack">
        <h2>Daftar Paket per Subtes</h2>
        ${packs.map((pack) => {
          const stored = storedMap.get(pack.id);
          const stKey = resolvePackState(pack, stored, ui.packTransient?.[pack.id]);
          const badge = statusMeta[stKey] || statusMeta.not_downloaded;
          const pct = ui.packProgress?.[pack.id] || 0;
          return `
            <article class="card stack" style="gap:10px;">
              <div class="row-between">
                <div class="row">
                  <span class="badge badge-brand">${esc(pack.section_short)} &bull; ${esc(pack.code)}</span>
                  <span class="${badge.cls}">${badge.label}</span>
                </div>
                <span class="small muted">v${esc(pack.version)} &bull; ${formatBytes(pack.size_bytes)}</span>
              </div>
              <div>
                <h3 style="margin:0 0 4px;">${esc(pack.title)}</h3>
                <p class="small muted" style="margin:0;">
                  Isi paket: ${pack.lesson_count} materi &bull; ${pack.question_count} soal + pembahasan
                  ${stored?.evicted_by_browser ? ' &bull; <em>Cache sempat dibersihkan browser, silakan unduh ulang.</em>' : ''}
                </p>
              </div>
              ${stKey === 'downloading' ? `
                <div class="progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
              ` : ''}
              <div class="row">
                ${stKey === 'downloaded' ? `
                  <button class="btn btn-sm btn-primary" data-route="/belajar/${esc(pack.subtest_id)}">Buka Materi</button>
                  <button class="btn btn-sm" data-action="quick-practice" data-subtest="${esc(pack.subtest_id)}">Latihan Offline</button>
                  <button class="btn btn-sm btn-danger" data-action="pack-remove" data-pack-id="${esc(pack.id)}">Hapus Paket</button>
                ` : stKey === 'update_available' ? `
                  <button class="btn btn-sm btn-primary" data-action="pack-download" data-pack-id="${esc(pack.id)}" ${isOffline ? 'disabled' : ''}>Perbarui ke v${esc(pack.version)}</button>
                  <button class="btn btn-sm btn-danger" data-action="pack-remove" data-pack-id="${esc(pack.id)}">Hapus</button>
                ` : `
                  <button class="btn btn-sm btn-primary" data-action="pack-download" data-pack-id="${esc(pack.id)}" ${isOffline || stKey === 'downloading' ? 'disabled' : ''}>
                    ${stKey === 'downloading' ? 'Mengunduh...' : stKey === 'failed' ? 'Coba Unduh Lagi' : `Unduh Paket (${formatBytes(pack.size_bytes)})`}
                  </button>
                `}
              </div>
            </article>
          `;
        }).join('')}
      </section>
    </div>
  `;
}

export function renderTryoutCatalog(ctx) {
  const { tryoutCatalog, tryouts, questions } = ctx;
  const list = tryoutCatalog?.tryouts || [];
  const fullList = list.filter((to) => to.category === 'full_160' || getTryoutQuestionTotal(to) >= 150);
  const compactList = list.filter((to) => !fullList.includes(to));
  const qMap = new Map(questions.map((q) => [q.id, q]));
  const activeAttempt = (tryouts || []).find((t) => t.status === 'in_progress' && !t.locked);
  const history = (tryouts || []).filter((t) => t.status === 'submitted');

  const renderCard = (to) => {
    const mins = Math.round((to.duration_seconds || 0) / 60);
    const qTotal = getTryoutQuestionTotal(to);
    const isBlocking = to.mode === 'blocking_time';
    return `
      <article class="card stack" style="gap:10px;${isBlocking ? 'border-color:var(--brand);' : ''}">
        <div class="row-between">
          <span class="badge ${isBlocking ? 'badge-brand' : ''}">${isBlocking ? 'Blocking Time' : 'Fleksibel'}</span>
          <span class="small muted">${qTotal} soal &bull; ${mins} mnt</span>
        </div>
        <h3 style="margin:0;">${esc(to.title)}</h3>
        <p class="small muted" style="margin:0;">${esc(to.description)}</p>
        <div style="margin-top:auto;">
          <button class="btn btn-primary btn-sm" data-route="/tryout/${esc(to.id)}">Mulai Tryout</button>
        </div>
      </article>
    `;
  };

  return `
    <div class="stack-lg">
      <div class="page-header">
        <h1>Tryout UTBK-SNBT</h1>
        <p class="muted" style="margin:0;">Simulasi 160 soal Blocking Time maupun paket latihan ringkas.</p>
      </div>

      ${activeAttempt ? `
        <section class="card" style="border-left:4px solid var(--warning);">
          <div class="row-between">
            <div>
              <span class="badge badge-warning">Sedang berjalan</span>
              <h3 style="margin:4px 0 2px;">${esc(activeAttempt.tryout_title)}</h3>
              <span class="small muted">Sisa: <strong>${formatClock(computeRemainingSeconds(activeAttempt))}</strong> &bull; ${summarizeAttemptCounts(activeAttempt, qMap).answered}/${activeAttempt.questionIds.length} terjawab</span>
            </div>
            <button class="btn btn-primary btn-sm" data-route="/tryout/sesi/${esc(activeAttempt.id)}">Lanjutkan</button>
          </div>
        </section>
      ` : ''}

      ${fullList.length > 0 ? `
        <section class="stack">
          <h2 style="margin:0;">Tryout Lengkap (160 Soal &bull; 195 Menit)</h2>
          <div class="grid-3">
            ${fullList.map(renderCard).join('')}
          </div>
        </section>
      ` : ''}

      ${compactList.length > 0 ? `
        <section class="stack">
          <h2 style="margin:0;">Simulasi Ringkas</h2>
          <div class="grid-3">
            ${compactList.map(renderCard).join('')}
          </div>
        </section>
      ` : ''}

      ${history.length > 0 ? `
        <section class="card stack">
          <h2 style="margin:0;">Riwayat Tryout</h2>
          ${history.map((h) => `
            <div class="card-muted row-between">
              <div>
                <strong>${esc(h.tryout_title)}</strong>
                <p class="small muted" style="margin:2px 0 0;">
                  Benar ${h.result?.correct ?? 0}/${h.result?.total ?? 0} (${h.result?.accuracy ?? 0}%)${h.result?.simulated_score ? ` &bull; Skor: <strong>${h.result.simulated_score}</strong>` : ''} &bull; ${formatShortDate(h.submitted_at)}
                </p>
              </div>
              <button class="btn btn-sm" data-route="/tryout/hasil/${esc(h.id)}">Review</button>
            </div>
          `).join('')}
        </section>
      ` : ''}

      <p class="footnote">${esc(tryoutCatalog?.disclaimer || 'Simulasi latihan lokal, bukan skor resmi SNPMB.')}</p>
    </div>
  `;
}

export function renderTryoutInstructions(ctx, examId) {
  const { tryoutCatalog } = ctx;
  const to = (tryoutCatalog?.tryouts || []).find((x) => x.id === examId);
  if (!to) {
    return `<section class="card stack"><h1>Simulasi tidak ditemukan</h1><button class="btn" data-route="/tryout">Kembali</button></section>`;
  }
  const mins = Math.round((to.duration_seconds || 0) / 60);
  const qTotal = getTryoutQuestionTotal(to);

  return `
    <div class="stack-lg">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <button data-route="/tryout">Tryout</button>
        <span>/</span>
        <strong>${esc(to.title)}</strong>
      </nav>

      <article class="card stack">
        <div class="row-between">
          <span class="badge badge-brand">${to.mode === 'blocking_time' ? 'Blocking Time' : 'Fleksibel'}</span>
          <span class="badge">${qTotal} soal &bull; ${mins} menit</span>
        </div>
        <h1 style="margin:0;">${esc(to.title)}</h1>
        <p class="muted" style="margin:0;">${esc(to.description)}</p>

        ${to.mode === 'blocking_time' && Array.isArray(to.blocks) ? `
          <section class="card-muted stack" style="gap:8px;">
            <strong class="small">Alokasi Waktu per Subtes</strong>
            <div class="row" style="gap:6px;">
              ${to.blocks.map((b, i) => `<span class="badge">${i + 1}. ${esc(b.subtest_id.toUpperCase())} ${Math.round((b.duration_seconds || 0) / 60)}m</span>`).join('')}
            </div>
          </section>
        ` : ''}

        ${(to.instructions || []).length > 0 ? `
          <ul class="small muted" style="margin:0;padding-left:18px;">
            ${(to.instructions || []).map((ins) => `<li>${esc(ins)}</li>`).join('')}
          </ul>
        ` : ''}

        <div class="row" style="padding-top:6px;">
          <button class="btn btn-primary" data-action="tryout-start" data-tryout-id="${esc(to.id)}">Mulai Sekarang</button>
          <button class="btn" data-route="/tryout">Batal</button>
        </div>
      </article>
      <p class="footnote">Simulasi lokal berbasis struktur referensi <a href="${esc(tryoutCatalog.source_url)}" target="_blank" rel="noopener">SNPMB</a>.</p>
    </div>
  `;
}

export function renderTryoutRunner(ctx, attempt) {
  const { catalog, questions, ui } = ctx;
  if (!attempt) {
    return `<section class="card stack"><h1>Sesi tryout tidak ditemukan</h1><button class="btn btn-primary" data-route="/tryout">Buka Katalog Tryout</button></section>`;
  }
  if (attempt.status === 'submitted' || attempt.locked) {
    return renderTryoutResult(ctx, attempt);
  }

  const qMap = new Map(questions.map((q) => [q.id, q]));
  const isBlocking = attempt.mode === 'blocking_time';
  const activeBlock = getActiveTryoutBlock(attempt);
  const accessibleIds = getAccessibleQuestionIds(attempt);
  const total = accessibleIds.length;
  const idx = Math.min(Math.max(0, attempt.currentIndex || 0), total - 1);
  const q = qMap.get(accessibleIds[idx]);
  if (!q) return `<section class="card"><p>Soal tryout tidak tersedia.</p></section>`;

  const subtests = flattenSubtests(catalog.exam_config);
  const st = subtests.find((s) => s.id === q.subtest_id);
  const userAnswer = attempt.answers?.[q.id] ?? null;
  const isFlagged = Boolean(attempt.flagged?.[q.id]);
  const rem = computeRemainingSeconds(attempt);
  const counts = summarizeAttemptCounts(attempt, qMap, { scope: isBlocking ? 'block' : 'all' });
  const isPadOpen = Boolean(ui.scratchpadOpen?.[q.id]);
  const isLastBlock = isBlocking && attempt.currentBlockIndex >= (attempt.blocks?.length || 1) - 1;

  return `
    <div class="stack-lg">
      <div class="cbt-topbar stack" style="gap:10px;">
        <div class="row-between">
          <div>
            <strong style="font-size:0.96rem;">${esc(attempt.tryout_title)}</strong>
            <div class="small muted">
              ${isBlocking && activeBlock ? `Subtes ${attempt.currentBlockIndex + 1}/${attempt.blocks.length}: <strong>${esc(st ? `${st.code} — ${st.title}` : activeBlock.subtest_id.toUpperCase())}</strong> &bull; ` : ''}
              Terjawab ${counts.answered}/${counts.total} &bull; Ragu: ${counts.flagged} &bull; Autosave
            </div>
          </div>
          <div class="row">
            <span id="tryout-timer-clock" class="timer-clock ${rem <= 60 ? 'is-urgent' : ''}" aria-live="off" aria-label="Sisa waktu">
              &#9201; ${formatClock(rem)}
            </span>
            ${isBlocking && !isLastBlock
              ? `<button class="btn btn-accent btn-sm" data-action="tryout-block-confirm-open" data-attempt-id="${esc(attempt.id)}">Kunci Subtes &rarr;</button>`
              : `<button class="btn btn-accent btn-sm" data-action="tryout-confirm-open" data-attempt-id="${esc(attempt.id)}">Selesai &amp; Kirim</button>`}
          </div>
        </div>
        ${isBlocking && Array.isArray(attempt.blocks) ? `
          <div class="block-stepper" aria-label="Urutan blok subtes">
            ${attempt.blocks.map((b, bIdx) => {
              const locked = Boolean(attempt.lockedBlocks?.[b.subtest_id]);
              const active = bIdx === attempt.currentBlockIndex;
              return `<span class="block-pill ${active ? 'is-active' : locked ? 'is-locked' : ''}">${locked ? '🔒 ' : active ? '▶ ' : ''}${esc(b.subtest_id.toUpperCase())}</span>`;
            }).join('')}
          </div>
        ` : ''}
      </div>

      ${ui.tryoutConfirmOpen ? `
        <div class="modal-backdrop" role="alertdialog" aria-modal="true" aria-label="Konfirmasi kirim tryout">
          <div class="modal-card stack" style="border:2px solid var(--brand);">
            <h2 style="margin:0;">Konfirmasi Kirim Jawaban Tryout</h2>
            <p class="small" style="margin:0;">
              ${isBlocking ? 'Ini adalah blok subtes terakhir. ' : ''}
              Terjawab: <strong>${counts.answered}/${counts.total}</strong> &bull;
              Ragu-ragu: <strong>${counts.flagged}</strong> &bull;
              Belum dijawab: <strong style="color:${counts.unanswered > 0 ? 'var(--danger)' : 'var(--success)'};">${counts.unanswered}</strong>.
              Setelah dikirim, seluruh sesi tryout akan dikunci permanen.
            </p>
            <div class="row" style="justify-content:flex-end;">
              <button class="btn" data-action="tryout-confirm-close">Kembali Mengerjakan</button>
              <button class="btn btn-primary" data-action="tryout-submit-final" data-attempt-id="${esc(attempt.id)}">Ya, Kirim &amp; Lihat Hasil</button>
            </div>
          </div>
        </div>
      ` : ''}

      ${ui.tryoutBlockConfirmOpen ? `
        <div class="modal-backdrop" role="alertdialog" aria-modal="true" aria-label="Konfirmasi kunci blok subtes">
          <div class="modal-card stack" style="border:2px solid var(--warning);">
            <h2 style="margin:0;">Kunci Subtes ${esc(activeBlock?.subtest_id.toUpperCase() || '')} &amp; Lanjut?</h2>
            <p class="small" style="margin:0;">
              Terjawab pada subtes ini: <strong>${counts.answered}/${counts.total}</strong> (kosong: ${counts.unanswered}).
              Sesuai aturan <strong>Blocking Time UTBK</strong>, kamu tidak dapat kembali ke subtes ini setelah dikunci.
            </p>
            <div class="row" style="justify-content:flex-end;">
              <button class="btn" data-action="tryout-confirm-close">Batal</button>
              <button class="btn btn-primary" data-action="tryout-block-advance" data-attempt-id="${esc(attempt.id)}">Ya, Kunci &amp; Lanjut Subtes Berikutnya</button>
            </div>
          </div>
        </div>
      ` : ''}

      ${getScratchpadMarkup(q.id, isPadOpen)}

      <div class="cbt-grid">
        <article class="cbt-question-card stack">
          <div class="row-between" style="padding-bottom:10px;border-bottom:1px solid var(--border);">
            <div class="row" style="gap:6px;">
              <span class="badge badge-brand">Soal No. ${idx + 1} / ${total}</span>
              <span class="badge">${esc(st ? st.code : q.subtest_id.toUpperCase())}</span>
              <span class="badge">${esc(getQuestionFormatBadge(q))}</span>
            </div>
            <div class="row" style="gap:6px;">
              ${renderScratchpadToolbar(q.id, isPadOpen)}
            </div>
          </div>

          ${renderStimulusBox(q, { highlights: ui.highlights?.[q.id] || [], highlightMode: true })}
          <h2 class="cbt-prompt">${renderRichText(q.prompt)}</h2>

          ${renderQuestionInput(q, {
            userAnswer,
            checked: false,
            mode: 'tryout',
            attemptId: attempt.id,
            crossedOptions: ui.crossed?.[q.id] || []
          })}

          <div class="cbt-nav-footer">
            <button class="btn btn-sm" data-action="tryout-nav" data-attempt-id="${esc(attempt.id)}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>&larr; Sebelumnya</button>
            <button class="btn btn-sm cbt-flag-btn ${isFlagged ? 'is-flagged' : ''}" data-action="tryout-flag" data-attempt-id="${esc(attempt.id)}" data-qid="${esc(q.id)}">
              ${isFlagged ? '&#9745; Ragu-ragu' : '&#9744; Ragu-ragu'}
            </button>
            ${idx < total - 1
              ? `<button class="btn btn-sm btn-primary" data-action="tryout-nav" data-attempt-id="${esc(attempt.id)}" data-dir="1">Berikutnya &rarr;</button>`
              : isBlocking && !isLastBlock
                ? `<button class="btn btn-sm btn-primary" data-action="tryout-block-confirm-open" data-attempt-id="${esc(attempt.id)}">Lanjut Subtes &rarr;</button>`
                : `<button class="btn btn-sm btn-primary" data-action="tryout-confirm-open" data-attempt-id="${esc(attempt.id)}">Selesai &amp; Kirim</button>`}
          </div>
        </article>

        <aside class="card stack cbt-sidebar" style="gap:12px;">
          <div class="row-between">
            <h3 style="margin:0;font-size:0.95rem;">Navigasi Soal ${isBlocking && activeBlock ? `(${esc(activeBlock.subtest_id.toUpperCase())})` : ''}</h3>
            <span class="small muted">${counts.answered}/${counts.total}</span>
          </div>
          <div class="cbt-q-grid">
            ${accessibleIds.map((qid, i) => {
              const ans = isAnswerProvided(qMap.get(qid), attempt.answers?.[qid]);
              const flg = Boolean(attempt.flagged?.[qid]);
              let cls = 'q-num-btn';
              if (i === idx) cls += ' is-current';
              if (flg) cls += ' is-flagged';
              else if (ans) cls += ' is-answered';
              return `<button type="button" class="${cls}" style="min-width:0;min-height:40px;" data-action="tryout-jump" data-attempt-id="${esc(attempt.id)}" data-index="${i}" aria-label="Soal ${i + 1}${ans ? ', terjawab' : ', belum dijawab'}${flg ? ', ragu-ragu' : ''}">${i + 1}</button>`;
            }).join('')}
          </div>
          <div class="cbt-legend">
            <span><i class="cbt-legend-dot is-answered"></i>Terjawab</span>
            <span><i class="cbt-legend-dot is-flagged"></i>Ragu</span>
            <span><i class="cbt-legend-dot"></i>Kosong</span>
          </div>
        </aside>
      </div>
    </div>
  `;
}

export function renderTryoutResult(ctx, attempt) {
  const { questions, ui } = ctx;
  if (!attempt || !attempt.result) {
    return `<section class="card stack"><h1>Hasil tryout tidak ditemukan</h1><button class="btn btn-primary" data-route="/tryout">Buka Katalog Tryout</button></section>`;
  }
  const r = attempt.result;
  const qMap = new Map(questions.map((q) => [q.id, q]));
  const filter = ui.tryoutReviewFilter || 'all';
  const filteredItems = r.itemResults.filter((it) => filter === 'all' || it.outcome === filter);
  const reviewLimit = Number(ui.tryoutReviewLimit || 20);
  const shownItems = filteredItems.slice(0, reviewLimit);
  const remainingReview = Math.max(0, filteredItems.length - shownItems.length);
  const wrongIds = r.itemResults.filter((it) => it.outcome === 'wrong').map((it) => it.question_id);

  return `
    <div class="stack-lg">
      <div class="row-between">
        <div>
          <span class="badge badge-success">Tryout Terkunci &bull; ${esc(attempt.config_version)}</span>
          <h1 style="margin-top:8px;">Hasil &amp; Review: ${esc(attempt.tryout_title)}</h1>
          <p class="small muted" style="margin:0;">Dikirim: ${formatShortDate(attempt.submitted_at)} (${attempt.submit_reason === 'timeout' ? 'otomatis saat waktu habis' : 'kirim manual'}) &bull; Total durasi dipakai: ${formatClock(r.elapsed_seconds)}</p>
        </div>
        <div class="row no-print">
          <button class="btn btn-sm" data-action="print-page">Cetak / PDF</button>
          <button class="btn btn-sm btn-accent" data-route="/ptn">Rasionalisasi PTN</button>
          <button class="btn btn-sm" data-route="/tryout">Katalog Tryout</button>
        </div>
      </div>

      <section class="grid-3">
        <div class="card kpi-card">
          <span class="muted small">Skor Simulasi</span>
          <strong class="kpi-value" style="color:var(--brand);">${r.simulated_score ?? 200} <small class="muted" style="font-size:0.85rem;font-weight:500;">/ 850</small></strong>
          <span class="small muted">Akurasi ${r.accuracy}% (${r.correct}/${r.total})</span>
        </div>
        <div class="card kpi-card">
          <span class="muted small">Rincian Jawaban</span>
          <strong class="kpi-value" style="font-size:1.35rem;">✓ ${r.correct} &bull; ✕ ${r.wrong} &bull; ○ ${r.unanswered}</strong>
          <span class="small muted">Benar &bull; Salah &bull; Kosong</span>
        </div>
        <div class="card kpi-card">
          <span class="muted small">Waktu Terpakai</span>
          <strong class="kpi-value" style="font-size:1.35rem;">${formatClock(r.elapsed_seconds)}</strong>
          <span class="small muted">${attempt.submit_reason === 'timeout' ? 'Selesai otomatis' : 'Dikirim manual'}</span>
        </div>
      </section>

      <section class="card stack">
        <div class="row-between">
          <h2 style="margin:0;">Analisis per Subtes &amp; Kecepatan Waktu</h2>
          ${wrongIds.length > 0 ? `<button class="btn btn-primary btn-sm" data-action="tryout-save-mistakes" data-attempt-id="${esc(attempt.id)}">Simpan ${wrongIds.length} Soal Salah ke Mistake Notebook</button>` : ''}
        </div>
        ${r.perSubtest.map((s) => {
          const paceOk = s.avg_seconds_per_question <= (s.official_pace_seconds || 60);
          return `
            <div class="card-muted row-between">
              <div>
                <strong>${esc(s.code)} — ${esc(s.title)}</strong>
                <p class="small muted" style="margin:2px 0 0;">
                  Benar: ${s.correct}/${s.total} (${s.accuracy}%) &bull;
                  Skala simulasi: <strong>${s.simulated_score ?? '-'}</strong> &bull;
                  Kecepatan rata-rata: <strong>${s.avg_seconds_per_question ?? 0} dtk/soal</strong>
                  (target SNPMB ~${s.official_pace_seconds || 60} dtk)
                </p>
              </div>
              <div class="row">
                <span class="badge ${s.avg_seconds_per_question ? (paceOk ? 'badge-success' : 'badge-warning') : ''}">${s.avg_seconds_per_question ? (paceOk ? 'Pace Baik' : 'Perlu Lebih Cepat') : '-'}</span>
                <button class="btn btn-sm" data-route="/belajar/${esc(s.subtest_id)}">Pelajari Materi</button>
              </div>
            </div>
          `;
        }).join('')}
      </section>

      <section class="stack">
        <div class="row-between">
          <h2 style="margin:0;">Review Pembahasan per Soal</h2>
          <div class="chip-group" role="group" aria-label="Filter review soal">
            ${[['all', `Semua (${r.total})`], ['wrong', `Salah (${r.wrong})`], ['unanswered', `Kosong (${r.unanswered})`], ['correct', `Benar (${r.correct})`]].map(([val, lbl]) => `
              <button class="chip ${filter === val ? 'is-active' : ''}" data-action="tryout-review-filter" data-value="${val}">${lbl}</button>
            `).join('')}
          </div>
        </div>

        ${shownItems.map((it, i) => {
          const q = qMap.get(it.question_id);
          if (!q) return '';
          const badgeCls = it.outcome === 'correct' ? 'badge-success' : it.outcome === 'wrong' ? 'badge-danger' : 'badge-warning';
          const selectedTxt = it.selected_display || formatAnswerSummary(q, it.selected);
          const keyTxt = it.answer_key_display || formatCorrectKey(q);
          const badgeTxt = it.outcome === 'correct' ? '✓ Benar' : it.outcome === 'wrong' ? `✕ Salah (${selectedTxt})` : 'Kosong';
          return `
            <article class="card stack" style="gap:10px;">
              <div class="row-between">
                <div class="row" style="gap:6px;">
                  <span class="badge badge-brand">${esc(q.subtest_id.toUpperCase())} &bull; Soal #${i + 1}</span>
                  <span class="badge">${esc(getQuestionFormatBadge(q))}</span>
                  ${it.time_spent_seconds ? `<span class="badge">${it.time_spent_seconds} dtk</span>` : ''}
                </div>
                <span class="badge ${badgeCls}">${esc(badgeTxt)} &bull; Kunci: ${esc(keyTxt)}</span>
              </div>
              ${renderStimulusBox(q, { small: true })}
              <h3 style="margin:0;">${renderRichText(q.prompt)}</h3>
              ${renderExplanationFeedback(q)}
              <div class="row-between no-print" style="padding-top:6px;border-top:1px solid var(--border);">
                <span class="small muted">${esc(q.source?.reference || 'Ruang Belajar')}</span>
                <button class="btn btn-sm" data-action="report-question" data-qid="${esc(q.id)}" data-subtest="${esc(q.subtest_id)}">Laporkan</button>
              </div>
            </article>
          `;
        }).join('')}
        ${remainingReview > 0 ? `
          <div class="row no-print" style="justify-content:center;padding:8px 0;">
            <button type="button" class="btn" data-action="tryout-review-more">Tampilkan ${Math.min(20, remainingReview)} soal lagi (${remainingReview} tersisa)</button>
          </div>
        ` : ''}
      </section>
      <p class="footnote">${esc(r.disclaimer || 'Simulasi latihan lokal, bukan skor resmi SNPMB.')}</p>
    </div>
  `;
}
