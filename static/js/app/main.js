import { storage } from '../storage/db.js';
import { cloudSync } from '../storage/cloud-sync.js';
import {
  esc,
  buildPracticeQuestions,
  buildDiagnosticQuestions,
  evaluateDiagnostic,
  evaluateQuestionAnswer,
  isAnswerProvided,
  computeNextReview,
  snoozeReviewDate,
  flattenSubtests
} from '../learning/engine.js';
import { initOfflineSupport } from '../offline/register-sw.js';
import { downloadPack, removePack, getStorageQuotaEstimate, verifyCachedPacks } from '../offline/pack-manager.js';
import {
  selectTryoutQuestions,
  createTryoutAttempt,
  computeRemainingSeconds,
  finalizeTryoutAttempt,
  advanceTryoutBlock,
  recordQuestionTiming,
  getAccessibleQuestionIds,
  formatClock
} from '../learning/tryout-engine.js';
import {
  mountScratchpadCanvas,
  setScratchpadColor,
  setScratchpadEraser,
  clearScratchpad,
  setScratchpadNote
} from '../components/scratchpad.js';
import { FLASHCARDS, getSentenceChallenges } from '../components/interactive-labs.js';
import { renderKeketatanResult, renderPtnStrategyResult } from '../components/ptn-planner.js';
import {
  renderHome,
  renderDiagnosticIntro,
  renderDiagnosticSession,
  renderDiagnosticResult,
  renderCatalog,
  renderSubtest,
  renderLesson,
  renderPracticeSetup,
  renderQuestionRunner,
  renderMistakeNotebook,
  renderSchedule,
  renderProgress,
  renderOfflineManager,
  renderTryoutCatalog,
  renderTryoutInstructions,
  renderTryoutRunner,
  renderTryoutResult,
  renderInteractiveLabPage,
  renderPtnPlanner,
  renderSettings
} from './views.js';

const appEl = document.getElementById('main-content');
const modalRootEl = document.getElementById('modal-root');
const navDrawerEl = document.getElementById('nav-drawer');
const toastEl = document.getElementById('toast');

let toastTimer = null;
let tryoutTimerId = null;
let pomoTimerId = null;
let lastRouteKey = '';
const inputSaveTimers = new Map();

function debouncedSave(key, fn, delayMs = 150) {
  clearTimeout(inputSaveTimers.get(key));
  inputSaveTimers.set(
    key,
    setTimeout(() => {
      inputSaveTimers.delete(key);
      fn();
    }, delayMs)
  );
}

function resolveDrillShardForQid(qid) {
  const m = /^q-(pu|pk|pm)-d(\d{4})$/.exec(String(qid || ''));
  if (!m) return null;
  const sub = m[1];
  const num = parseInt(m[2], 10);
  const shardNum = Math.floor((num - 1) / 500) + 1;
  return `drill-${sub}-${String(shardNum).padStart(2, '0')}`;
}

async function loadDrillShard(shardId) {
  if (!shardId || state.loadedDrillShards.has(shardId)) return true;
  const entry = (state.drillManifest?.shards || []).find((s) => s.id === shardId);
  if (!entry) return false;
  const res = await fetch(entry.url);
  if (!res.ok) return false;
  const payload = await res.json();
  const existingIds = new Set(state.questions.map((q) => q.id));
  for (const q of payload.questions || []) {
    if (!existingIds.has(q.id)) {
      state.questions.push(q);
      existingIds.add(q.id);
    }
  }
  state.loadedDrillShards.add(shardId);
  return true;
}

async function ensureQuestionsForIds(ids) {
  const existing = new Set(state.questions.map((q) => q.id));
  const needed = new Set();
  for (const id of ids || []) {
    if (existing.has(id)) continue;
    const shardId = resolveDrillShardForQid(id);
    if (shardId && !state.loadedDrillShards.has(shardId)) needed.add(shardId);
  }
  if (needed.size === 0) return;
  await Promise.all([...needed].map((sid) => loadDrillShard(sid)));
}

function updatePracticeMatchHint() {
  const form = document.getElementById('practice-setup-form');
  const btn = document.getElementById('practice-start-btn');
  const hint = document.getElementById('practice-match-hint');
  if (!form || !btn) return;
  const fd = new FormData(form);
  const packId = String(fd.get('packId') || 'all');
  const reqCount = Number(fd.get('count') || 10);
  if (packId.startsWith('drill-')) {
    const sub = packId.split('-')[1];
    const subSel = form.querySelector('#setup-subtest');
    if (subSel && subSel.value !== sub) {
      subSel.value = sub;
    }
    const totalDrill = Number(state.drillManifest?.counts_by_subtest?.[sub] || 0);
    btn.disabled = totalDrill === 0;
    btn.textContent = totalDrill === 0 ? 'Bank drill belum tersedia' : `Mulai Latihan (${Math.min(reqCount, totalDrill)} soal)`;
    if (hint) {
      hint.textContent = totalDrill === 0 ? '' : `${totalDrill.toLocaleString('id-ID')} soal drill ${sub.toUpperCase()} siap dimuat bertahap.`;
    }
    return;
  }
  const curated = state.questions.filter((q) => !String(q.pack_id || '').startsWith('drill-'));
  const allMatches = buildPracticeQuestions(curated, {
    packId,
    subtestId: String(fd.get('subtestId') || 'all'),
    questionType: String(fd.get('questionType') || 'all'),
    difficulty: String(fd.get('difficulty') || 'all'),
    count: 9999,
    orderMode: 'sequential'
  });
  const willUse = Math.min(allMatches.length, reqCount);
  btn.disabled = allMatches.length === 0;
  btn.textContent = allMatches.length === 0 ? 'Tidak ada soal cocok' : `Mulai Latihan (${willUse} soal)`;
  if (hint) {
    hint.textContent = allMatches.length === 0 ? 'Ubah salah satu filter.' : `${allMatches.length} soal tersedia sesuai filter.`;
  }
}

const state = {
  catalog: null,
  questions: [],
  answers: [],
  completedLessons: [],
  mistakes: [],
  sessions: [],
  diagnostics: [],
  reviews: [],
  packManifest: { packs: [] },
  drillManifest: { total_questions: 0, counts_by_subtest: {}, shards: [] },
  loadedDrillShards: new Set(),
  offlinePacks: [],
  tryoutCatalog: { tryouts: [] },
  tryouts: [],
  ptnPlan: null,
  flashcardStates: [],
  cloudStatus: { available: false },
  cloudSession: cloudSync.getSession(),
  storageQuota: { supported: false, usage: 0, quota: 0, percent: 0 },
  prefs: storage.getPreferences(),
  ui: {
    homeFeedTab: 'all',
    catalogSearch: '',
    catalogFilter: 'all',
    catalogOfflineOnly: false,
    packTransient: {},
    packProgress: {},
    mistakeSubtest: 'all',
    mistakeStatus: 'all',
    mistakeSearch: '',
    practiceMapOpen: false,
    progressPeriod: '30',
    tryoutConfirmOpen: false,
    tryoutBlockConfirmOpen: false,
    tryoutReviewFilter: 'all',
    tryoutReviewLimit: 20,
    confirmResetStep: false,
    scratchpadOpen: {},
    crossed: {},
    highlights: {},
    ptnCalcDt: 80,
    ptnCalcPeminat: 2000,
    ptnSearch: '',
    lab: {
      logicP: true,
      logicQ: true,
      n1: 12,
      x1: 75,
      n2: 8,
      x2: 85,
      sentenceIdx: 0,
      sentencePicked: null,
      fcSubtest: 'all',
      fcIndex: 0,
      fcFlipped: false,
      pomoRunning: false,
      pomoRemaining: 1500
    }
  }
};

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2800);
}

function getRoute() {
  const hash = location.hash.replace(/^#/, '');
  return hash || '/';
}

function navigate(route) {
  closeNavDrawer();
  location.hash = '#' + route;
}

function toggleNavDrawer(forceState = null) {
  if (!navDrawerEl) return;
  const open = forceState !== null ? forceState : navDrawerEl.hidden;
  navDrawerEl.hidden = !open;
  document.querySelectorAll('[data-action="toggle-nav-drawer"]').forEach((btn) => {
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
}

function closeNavDrawer() {
  toggleNavDrawer(false);
}

function openModal(innerHtml) {
  if (!modalRootEl) return;
  modalRootEl.innerHTML = `<div class="modal-backdrop" role="dialog" aria-modal="true">${innerHtml}</div>`;
  const firstBtn = modalRootEl.querySelector('input, select, textarea, button');
  if (firstBtn) firstBtn.focus();
}

function closeModal() {
  if (modalRootEl) modalRootEl.innerHTML = '';
}

function showConfirmModal({ title, message, confirmLabel = 'Ya, Lanjutkan', danger = false, onConfirm }) {
  openModal(`
    <div class="modal-card stack">
      <h2 style="margin:0;">${esc(title)}</h2>
      <p class="small muted" style="margin:0;">${esc(message)}</p>
      <div class="row" style="justify-content:flex-end;">
        <button type="button" class="btn btn-sm" data-action="modal-close">Batal</button>
        <button type="button" class="btn btn-sm ${danger ? 'btn-danger' : 'btn-primary'}" id="modal-confirm-btn">${esc(confirmLabel)}</button>
      </div>
    </div>
  `);
  document.getElementById('modal-confirm-btn')?.addEventListener('click', async () => {
    closeModal();
    await onConfirm();
  });
}

function updateActiveNav(route) {
  const topSection = route === '/' ? '/' : '/' + route.split('/').filter(Boolean)[0];
  document.querySelectorAll('[data-route]').forEach((el) => {
    if (!el.classList.contains('nav-link') && !el.classList.contains('mobile-nav-item')) return;
    const target = el.dataset.route;
    const active = target === topSection || (target === '/belajar' && topSection === '/materi');
    el.classList.toggle('is-active', active);
    el.setAttribute('aria-current', active ? 'page' : 'false');
  });
}

async function refreshLocalData() {
  const [answers, completedLessons, mistakes, sessions, diagnostics, reviews, rawOfflinePacks, storageQuota, tryouts, ptnPlan, flashcardStates] = await Promise.all([
    storage.listAnswers(),
    storage.listCompletedLessons(),
    storage.listMistakes(),
    storage.listSessions(),
    storage.listDiagnostics(),
    storage.listReviewItems(),
    storage.listOfflinePacks(),
    getStorageQuotaEstimate(),
    storage.listTryoutAttempts(),
    storage.getPtnPlan(),
    storage.listFlashcardStates()
  ]);
  const offlinePacks = await verifyCachedPacks(rawOfflinePacks, storage);
  state.answers = answers;
  state.completedLessons = completedLessons;
  state.mistakes = mistakes;
  state.sessions = sessions;
  state.diagnostics = diagnostics;
  state.reviews = reviews;
  state.offlinePacks = offlinePacks;
  state.storageQuota = storageQuota;
  state.tryouts = tryouts;
  state.ptnPlan = ptnPlan;
  state.flashcardStates = flashcardStates;
}

function getActiveSession() {
  return state.sessions.find((s) => s.status === 'active') || null;
}

function applyOptionSelection(currentVal, qType, el) {
  const opt = el.dataset.option;
  if (qType === 'multi_select') {
    const prev = Array.isArray(currentVal) ? [...currentVal] : [];
    const idx = prev.indexOf(opt);
    if (idx >= 0) prev.splice(idx, 1);
    else prev.push(opt);
    return prev.sort();
  }
  if (qType === 'complex_table') {
    const stmtId = el.dataset.stmt;
    const base = currentVal && typeof currentVal === 'object' && !Array.isArray(currentVal) ? { ...currentVal } : {};
    base[stmtId] = opt;
    return base;
  }
  return opt;
}

async function startSession({ subtestId = 'all', packId = 'all', difficulty = 'all', questionType = 'all', count = 5, orderMode = 'smart', mode = 'belajar', questionIds = null, title = '' }) {
  if (Array.isArray(questionIds) && questionIds.length > 0) {
    await ensureQuestionsForIds(questionIds);
  }
  let pool = state.questions;
  let effectiveSubtest = subtestId;
  let effectivePack = packId;
  if (packId && packId.startsWith('drill-')) {
    const sub = packId.split('-')[1];
    effectiveSubtest = sub;
    const subShards = (state.drillManifest?.shards || []).filter((s) => s.subtest_id === sub);
    if (subShards.length > 0) {
      const chosenShard = subShards[Math.floor(Math.random() * subShards.length)];
      if (!state.loadedDrillShards.has(chosenShard.id)) {
        showToast(`Memuat ${chosenShard.title}...`);
      }
      const ok = await loadDrillShard(chosenShard.id);
      if (!ok) {
        showToast('Gagal memuat shard bank drill (periksa koneksi).');
        return;
      }
      pool = state.questions.filter((q) => q.drill_shard_id === chosenShard.id);
      effectivePack = 'all';
    }
  } else if (!Array.isArray(questionIds)) {
    pool = state.questions.filter((q) => !String(q.pack_id || '').startsWith('drill-'));
  }
  const answeredIds = new Set(state.answers.map((a) => a.question_id));
  const wrongIds = new Set(state.mistakes.filter((m) => m.status !== 'sudah_paham').map((m) => m.id));
  let picked = buildPracticeQuestions(pool, {
    subtestId: effectiveSubtest,
    packId: effectivePack,
    difficulty,
    questionType,
    count,
    orderMode,
    answeredIds,
    wrongIds,
    questionIds
  });
  if (picked.length === 0 && packId && packId.startsWith('drill-')) {
    const sub = packId.split('-')[1];
    const subShards = (state.drillManifest?.shards || []).filter((s) => s.subtest_id === sub);
    for (const s of subShards) {
      await loadDrillShard(s.id);
      const retryPool = state.questions.filter((q) => q.drill_shard_id === s.id);
      picked = buildPracticeQuestions(retryPool, { subtestId: sub, packId: 'all', difficulty, questionType, count, orderMode, answeredIds, wrongIds });
      if (picked.length > 0) break;
    }
  }
  if (picked.length === 0) {
    showToast('Tidak ada soal yang cocok dengan kombinasi filter tersebut.');
    return;
  }
  const packLabels = {
    ori01: 'TO Orisinal SNBT #1',
    core: 'Modul Inti',
    'drill-pu': 'Drill PU',
    'drill-pk': 'Drill PK',
    'drill-pm': 'Drill PM'
  };
  const baseTitle = subtestId === 'all' ? 'Latihan Campuran' : `Latihan ${subtestId.toUpperCase()}`;
  const defaultTitle = packId && packId !== 'all' && packLabels[packId] ? `${baseTitle} • ${packLabels[packId]}` : baseTitle;
  const id = `sesi-${Date.now()}`;
  const session = {
    id,
    title: title || defaultTitle,
    mode,
    status: 'active',
    questionIds: picked.map((q) => q.id),
    currentIndex: 0,
    items: {},
    started_at: new Date().toISOString()
  };
  await storage.saveSession(session);
  await refreshLocalData();
  navigate(`/latihan/sesi/${id}`);
}

function stopTryoutTimer() {
  if (tryoutTimerId) {
    clearInterval(tryoutTimerId);
    tryoutTimerId = null;
  }
}

function startTryoutTimer(attemptId) {
  stopTryoutTimer();
  tryoutTimerId = setInterval(async () => {
    const route = getRoute();
    if (!route.startsWith('/tryout/sesi/')) {
      stopTryoutTimer();
      return;
    }
    const attempt = state.tryouts.find((t) => t.id === attemptId);
    if (!attempt || attempt.status === 'submitted' || attempt.locked) {
      stopTryoutTimer();
      return;
    }
    const rem = computeRemainingSeconds(attempt);
    const clockEl = document.getElementById('tryout-timer-clock');
    if (clockEl) {
      clockEl.textContent = `⏱ ${formatClock(rem)}`;
      clockEl.classList.toggle('is-urgent', rem <= 60);
    }
    if (rem <= 0) {
      stopTryoutTimer();
      if (attempt.mode === 'blocking_time') {
        const adv = advanceTryoutBlock(attempt, { reason: 'timeout' });
        if (!adv.finished) {
          state.ui.tryoutBlockConfirmOpen = false;
          await storage.saveTryoutAttempt(adv.attempt);
          await refreshLocalData();
          showToast('Waktu blok subtes habis! Otomatis lanjut ke subtes berikutnya.');
          render({ preserveScroll: false });
          return;
        }
        const locked = finalizeTryoutAttempt(adv.attempt, state.questions, state.catalog.exam_config, { reason: 'timeout' });
        await storage.saveTryoutAttempt(locked);
        await refreshLocalData();
        showToast('Seluruh blok tryout selesai! Jawaban otomatis dikirim.');
        navigate(`/tryout/hasil/${attempt.id}`);
        return;
      }
      const locked = finalizeTryoutAttempt(attempt, state.questions, state.catalog.exam_config, { reason: 'timeout' });
      await storage.saveTryoutAttempt(locked);
      await refreshLocalData();
      showToast('Waktu habis! Jawaban otomatis dikirim dan dikunci.');
      navigate(`/tryout/hasil/${attempt.id}`);
    }
  }, 1000);
}

function togglePomoTimer() {
  const lab = state.ui.lab;
  if (lab.pomoRunning) {
    lab.pomoRunning = false;
    clearInterval(pomoTimerId);
    pomoTimerId = null;
  } else {
    lab.pomoRunning = true;
    clearInterval(pomoTimerId);
    pomoTimerId = setInterval(() => {
      if (!state.ui.lab.pomoRunning) return;
      state.ui.lab.pomoRemaining = Math.max(0, state.ui.lab.pomoRemaining - 1);
      const clock = document.getElementById('pomo-clock');
      if (clock) {
        const m = String(Math.floor(state.ui.lab.pomoRemaining / 60)).padStart(2, '0');
        const s = String(state.ui.lab.pomoRemaining % 60).padStart(2, '0');
        clock.textContent = `${m}:${s}`;
      }
      if (state.ui.lab.pomoRemaining <= 0) {
        state.ui.lab.pomoRunning = false;
        clearInterval(pomoTimerId);
        pomoTimerId = null;
        showToast('Sesi fokus 25 menit selesai! Istirahat sebentar 5 menit.');
        render({ preserveScroll: true });
      }
    }, 1000);
  }
}

async function render({ preserveScroll = true } = {}) {
  stopTryoutTimer();
  const route = getRoute();
  const routeChanged = route !== lastRouteKey;
  lastRouteKey = route;
  const pageKind =
    route === '/' || route === ''
      ? 'home'
      : route.startsWith('/tryout/sesi/') || route.startsWith('/latihan/sesi/') || route.startsWith('/diagnostik/sesi/')
        ? 'exam'
        : 'app';
  document.body.dataset.page = pageKind;
  updateActiveNav(route);
  const ctx = { ...state, activeSession: getActiveSession() };

  let html = '';
  if (route === '/' || route === '') {
    html = renderHome(ctx);
  } else if (route === '/diagnostik') {
    html = renderDiagnosticIntro(ctx);
  } else if (route.startsWith('/diagnostik/sesi/')) {
    const aid = route.split('/')[3];
    const attempt = state.diagnostics.find((d) => d.id === aid) || (await storage.getDiagnostic(aid));
    html = renderDiagnosticSession(ctx, attempt);
  } else if (route.startsWith('/diagnostik/hasil/')) {
    const aid = route.split('/')[3];
    const attempt = state.diagnostics.find((d) => d.id === aid) || (await storage.getDiagnostic(aid));
    html = renderDiagnosticResult(ctx, attempt);
  } else if (route === '/belajar') {
    html = renderCatalog(ctx);
  } else if (route.startsWith('/belajar/')) {
    html = renderSubtest(ctx, route.split('/')[2]);
  } else if (route.startsWith('/materi/')) {
    html = renderLesson(ctx, route.split('/')[2]);
  } else if (route === '/latihan') {
    html = renderPracticeSetup(ctx);
  } else if (route.startsWith('/latihan/sesi/')) {
    const sid = route.split('/')[3];
    const session = state.sessions.find((s) => s.id === sid) || (await storage.getSession(sid));
    if (session?.questionIds) await ensureQuestionsForIds(session.questionIds);
    html = renderQuestionRunner(ctx, session);
  } else if (route === '/lab') {
    html = renderInteractiveLabPage(ctx);
  } else if (route === '/ptn') {
    html = renderPtnPlanner(ctx);
  } else if (route === '/catatan') {
    await ensureQuestionsForIds(state.mistakes.map((m) => m.id));
    html = renderMistakeNotebook(ctx);
  } else if (route === '/jadwal') {
    html = renderSchedule(ctx);
  } else if (route === '/tryout') {
    html = renderTryoutCatalog(ctx);
  } else if (route.startsWith('/tryout/sesi/')) {
    const aid = route.split('/')[3];
    let attempt = state.tryouts.find((t) => t.id === aid) || (await storage.getTryoutAttempt(aid));
    if (attempt && attempt.status === 'in_progress' && computeRemainingSeconds(attempt) <= 0) {
      if (attempt.mode === 'blocking_time') {
        let cur = attempt;
        while (cur.status === 'in_progress' && computeRemainingSeconds(cur) <= 0) {
          const adv = advanceTryoutBlock(cur, { reason: 'timeout' });
          if (adv.finished) {
            cur = finalizeTryoutAttempt(adv.attempt, state.questions, state.catalog.exam_config, { reason: 'timeout' });
            break;
          }
          cur = adv.attempt;
        }
        attempt = cur;
      } else {
        attempt = finalizeTryoutAttempt(attempt, state.questions, state.catalog.exam_config, { reason: 'timeout' });
      }
      await storage.saveTryoutAttempt(attempt);
      await refreshLocalData();
    }
    html = renderTryoutRunner(ctx, attempt);
    if (attempt && attempt.status === 'in_progress') startTryoutTimer(attempt.id);
  } else if (route.startsWith('/tryout/hasil/')) {
    const aid = route.split('/')[3];
    const attempt = state.tryouts.find((t) => t.id === aid) || (await storage.getTryoutAttempt(aid));
    html = renderTryoutResult(ctx, attempt);
  } else if (route.startsWith('/tryout/')) {
    html = renderTryoutInstructions(ctx, route.split('/')[2]);
  } else if (route === '/offline') {
    html = renderOfflineManager(ctx);
  } else if (route === '/progres') {
    html = renderProgress(ctx);
  } else if (route === '/pengaturan') {
    if (navigator.onLine) {
      state.cloudStatus = { ...(await cloudSync.checkBackendAvailable()), _checked: true };
    } else {
      state.cloudStatus = { available: false, _checked: true };
    }
    html = renderSettings(ctx);
  } else {
    html = renderHome(ctx);
  }

  const prevScrollY = window.scrollY;
  appEl.innerHTML = html;
  mountScratchpadCanvas();
  updatePracticeMatchHint();
  if (routeChanged || !preserveScroll) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  } else {
    window.scrollTo({ top: prevScrollY, behavior: 'instant' });
  }
}

document.addEventListener('click', async (event) => {
  if (event.target === navDrawerEl) {
    closeNavDrawer();
    return;
  }
  if (event.target.classList?.contains('modal-backdrop')) {
    closeModal();
    return;
  }

  const routeEl = event.target.closest('[data-route]');
  if (routeEl) {
    event.preventDefault();
    state.ui.confirmResetStep = false;
    navigate(routeEl.dataset.route);
    return;
  }

  const actionEl = event.target.closest('[data-action]');
  if (!actionEl) return;
  const action = actionEl.dataset.action;

  if (action === 'toggle-nav-drawer') {
    toggleNavDrawer();
    return;
  }
  if (action === 'close-nav-drawer') {
    closeNavDrawer();
    return;
  }
  if (action === 'modal-close') {
    closeModal();
    return;
  }

  if (action === 'show-shortcuts') {
    openModal(`
      <div class="modal-card stack">
        <h2 style="margin:0;">Pintasan Keyboard CBT</h2>
        <ul class="small" style="margin:0;padding-left:18px;">
          <li><strong>A–E</strong> atau <strong>1–5</strong>: Pilih opsi jawaban (PG / Multi-Pilih)</li>
          <li><strong>&larr; / &rarr;</strong>: Pindah ke soal sebelumnya / berikutnya</li>
          <li><strong>Enter</strong>: Periksa jawaban (pada Mode Latihan)</li>
          <li><strong>H</strong>: Buka petunjuk bertingkat berikutnya</li>
          <li><strong>S</strong>: Buka / tutup Papan Coretan digital</li>
          <li><strong>R</strong>: Tandai Ragu-ragu / Simpan ke Catatan</li>
          <li><strong>Esc</strong>: Tutup jendela dialog atau menu</li>
        </ul>
        <div class="row" style="justify-content:flex-end;">
          <button type="button" class="btn btn-sm btn-primary" data-action="modal-close">Tutup</button>
        </div>
      </div>
    `);
    return;
  }

  if (action === 'toggle-scratchpad') {
    const qid = actionEl.dataset.qid;
    state.ui.scratchpadOpen[qid] = !state.ui.scratchpadOpen[qid];
    render({ preserveScroll: true });
    return;
  }
  if (action === 'pad-color') {
    setScratchpadColor(actionEl.dataset.color);
    render({ preserveScroll: true });
    return;
  }
  if (action === 'pad-eraser') {
    setScratchpadEraser(true);
    render({ preserveScroll: true });
    return;
  }
  if (action === 'pad-clear') {
    clearScratchpad(actionEl.dataset.qid);
    render({ preserveScroll: true });
    return;
  }

  if (action === 'toggle-strike') {
    const qid = actionEl.dataset.qid;
    const opt = actionEl.dataset.option;
    const prev = state.ui.crossed[qid] || [];
    state.ui.crossed[qid] = prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt];
    render({ preserveScroll: true });
    return;
  }

  if (action === 'highlight-selection') {
    const qid = actionEl.dataset.qid;
    const sel = window.getSelection()?.toString()?.trim();
    if (!sel || sel.length < 3) {
      showToast('Blok/seleksi dulu kata atau kalimat di dalam bacaan, lalu klik tombol Sorot.');
      return;
    }
    const cur = state.ui.highlights[qid] || [];
    if (!cur.includes(sel)) {
      state.ui.highlights[qid] = [...cur, sel];
    }
    window.getSelection()?.removeAllRanges();
    render({ preserveScroll: true });
    return;
  }
  if (action === 'highlight-clear') {
    delete state.ui.highlights[actionEl.dataset.qid];
    render({ preserveScroll: true });
    return;
  }

  if (action === 'report-question') {
    const qid = actionEl.dataset.qid;
    const subtestId = actionEl.dataset.subtest;
    openModal(`
      <form id="report-question-form" class="modal-card stack">
        <h2 style="margin:0;">Laporkan Kendala Soal (${esc(qid)})</h2>
        <p class="small muted" style="margin:0;">Bantu kami menjaga akurasi bank soal gratis Indonesia. Laporan dikirim secara anonim.</p>
        <div class="field">
          <label for="report-cat">Kategori Kendala</label>
          <select id="report-cat" name="category" class="select">
            <option value="kunci_salah">Kunci jawaban atau pembahasan keliru</option>
            <option value="soal_ambigu">Pertanyaan atau opsi jawaban ambigu</option>
            <option value="typo_ejaan">Salah ketik / ejaan / tampilan rumus</option>
            <option value="lainnya">Lainnya</option>
          </select>
        </div>
        <div class="field">
          <label for="report-note">Penjelasan Singkat (min. 5 karakter)</label>
          <textarea id="report-note" name="note" class="textarea" required minlength="5" placeholder="Jelaskan bagian mana yang perlu diperiksa..."></textarea>
        </div>
        <input type="hidden" name="qid" value="${esc(qid)}">
        <input type="hidden" name="subtestId" value="${esc(subtestId)}">
        <div class="row" style="justify-content:flex-end;">
          <button type="button" class="btn btn-sm" data-action="modal-close">Batal</button>
          <button type="submit" class="btn btn-sm btn-primary">Kirim Laporan</button>
        </div>
      </form>
    `);
    return;
  }

  // Interactive Lab & Flashcards actions
  if (action === 'lab-toggle-p') {
    state.ui.lab.logicP = !state.ui.lab.logicP;
    render({ preserveScroll: true });
    return;
  }
  if (action === 'lab-toggle-q') {
    state.ui.lab.logicQ = !state.ui.lab.logicQ;
    render({ preserveScroll: true });
    return;
  }
  if (action === 'lab-pick-token') {
    state.ui.lab.sentencePicked = Number(actionEl.dataset.index);
    render({ preserveScroll: true });
    return;
  }
  if (action === 'lab-next-sentence') {
    state.ui.lab.sentenceIdx = (state.ui.lab.sentenceIdx + 1) % getSentenceChallenges().length;
    state.ui.lab.sentencePicked = null;
    render({ preserveScroll: true });
    return;
  }
  if (action === 'fc-filter') {
    state.ui.lab.fcSubtest = actionEl.dataset.value;
    state.ui.lab.fcIndex = 0;
    state.ui.lab.fcFlipped = false;
    render({ preserveScroll: true });
    return;
  }
  if (action === 'fc-flip') {
    state.ui.lab.fcFlipped = !state.ui.lab.fcFlipped;
    render({ preserveScroll: true });
    return;
  }
  if (action === 'fc-nav') {
    const fcSub = state.ui.lab.fcSubtest || 'all';
    const filtered = FLASHCARDS.filter((c) => fcSub === 'all' || c.subtest === fcSub);
    const next = (state.ui.lab.fcIndex || 0) + Number(actionEl.dataset.dir);
    state.ui.lab.fcIndex = (next + filtered.length) % Math.max(1, filtered.length);
    state.ui.lab.fcFlipped = false;
    render({ preserveScroll: true });
    return;
  }
  if (action === 'fc-mark') {
    const cid = actionEl.dataset.cardId;
    const status = actionEl.dataset.status;
    await storage.saveFlashcardState(cid, status);
    await refreshLocalData();
    const fcSub = state.ui.lab.fcSubtest || 'all';
    const filtered = FLASHCARDS.filter((c) => fcSub === 'all' || c.subtest === fcSub);
    state.ui.lab.fcIndex = ((state.ui.lab.fcIndex || 0) + 1) % Math.max(1, filtered.length);
    state.ui.lab.fcFlipped = false;
    showToast(status === 'hafal' ? 'Kartu ditandai sudah hafal!' : 'Kartu masuk antrean ulang.');
    render({ preserveScroll: true });
    return;
  }
  if (action === 'pomo-toggle') {
    togglePomoTimer();
    render({ preserveScroll: true });
    return;
  }
  if (action === 'pomo-reset') {
    state.ui.lab.pomoRunning = false;
    clearInterval(pomoTimerId);
    pomoTimerId = null;
    state.ui.lab.pomoRemaining = 1500;
    render({ preserveScroll: true });
    return;
  }

  // Home editorial feed tabs
  if (action === 'home-feed-tab') {
    state.ui.homeFeedTab = actionEl.dataset.tab || 'all';
    render({ preserveScroll: true });
    return;
  }

  // PTN Planner actions
  if (action === 'ptn-load-calc') {
    state.ui.ptnCalcDt = Number(actionEl.dataset.dt || 80);
    state.ui.ptnCalcPeminat = Number(actionEl.dataset.pm || 2000);
    showToast('Data daya tampung & peminat dimuat ke kalkulator.');
    render({ preserveScroll: false });
    return;
  }

  // Cloud Sync actions
  if (action === 'cloud-opt-in') {
    try {
      await cloudSync.optIn();
      state.cloudSession = cloudSync.getSession();
      showToast('Sinkronisasi pseudonymous diaktifkan.');
      render({ preserveScroll: true });
    } catch (err) {
      showToast(err.message || 'Gagal mengaktifkan sinkronisasi.');
    }
    return;
  }

  if (action === 'cloud-push') {
    try {
      const res = await cloudSync.pushSnapshot(storage);
      if (res.conflict) {
        showConfirmModal({
          title: 'Konflik Sinkronisasi Cloud',
          message: 'Data di server lebih baru daripada perangkat ini. Timpa data server dengan data perangkat ini?',
          confirmLabel: 'Ya, Timpa Data Server',
          onConfirm: async () => {
            await cloudSync.pushSnapshot(storage, { force: true });
            state.cloudSession = cloudSync.getSession();
            showToast('Progres berhasil disinkronkan ke cloud.');
            render({ preserveScroll: true });
          }
        });
        return;
      }
      showToast('Progres berhasil dikirim ke cloud.');
      state.cloudSession = cloudSync.getSession();
      render({ preserveScroll: true });
    } catch (err) {
      showToast(err.message || 'Gagal mengirim progres.');
    }
    return;
  }

  if (action === 'cloud-pull') {
    try {
      const res = await cloudSync.pullSnapshot(storage);
      state.cloudSession = cloudSync.getSession();
      await refreshLocalData();
      showToast(res.restored ? 'Progres dari cloud berhasil dipulihkan.' : 'Belum ada snapshot tersimpan di cloud.');
      render({ preserveScroll: true });
    } catch (err) {
      showToast(err.message || 'Gagal menarik progres.');
    }
    return;
  }

  if (action === 'cloud-delete') {
    showConfirmModal({
      title: 'Hapus Data Cloud?',
      message: 'Akun pseudonymous dan seluruh snapshot progres di cloud akan dihapus. Data lokal di browser ini tetap aman.',
      confirmLabel: 'Hapus Akun Cloud',
      danger: true,
      onConfirm: async () => {
        try {
          await cloudSync.deleteCloudAccount();
          state.cloudSession = null;
          showToast('Data cloud berhasil dihapus.');
          render({ preserveScroll: true });
        } catch (err) {
          showToast(err.message || 'Gagal menghapus data cloud.');
        }
      }
    });
    return;
  }

  // Tryout actions
  if (action === 'tryout-start') {
    const tid = actionEl.dataset.tryoutId;
    const cfg = (state.tryoutCatalog?.tryouts || []).find((t) => t.id === tid);
    if (!cfg) return;
    const picked = selectTryoutQuestions(cfg, state.questions);
    if (picked.length === 0) {
      showToast('Soal untuk simulasi ini belum tersedia.');
      return;
    }
    const attempt = createTryoutAttempt(cfg, picked);
    state.ui.tryoutConfirmOpen = false;
    state.ui.tryoutBlockConfirmOpen = false;
    await storage.saveTryoutAttempt(attempt);
    await refreshLocalData();
    navigate(`/tryout/sesi/${attempt.id}`);
    return;
  }

  if ([
    'tryout-select', 'tryout-flag', 'tryout-nav', 'tryout-jump',
    'tryout-confirm-open', 'tryout-confirm-close', 'tryout-submit-final',
    'tryout-block-confirm-open', 'tryout-block-advance'
  ].includes(action)) {
    if (action === 'tryout-confirm-close') {
      state.ui.tryoutConfirmOpen = false;
      state.ui.tryoutBlockConfirmOpen = false;
      render({ preserveScroll: true });
      return;
    }
    const aid = actionEl.dataset.attemptId;
    const attempt = state.tryouts.find((t) => t.id === aid) || (await storage.getTryoutAttempt(aid));
    if (!attempt || attempt.locked) return;

    const accessibleIds = getAccessibleQuestionIds(attempt);
    const activeQid = accessibleIds[attempt.currentIndex || 0];

    if (action === 'tryout-confirm-open') {
      state.ui.tryoutConfirmOpen = true;
      state.ui.tryoutBlockConfirmOpen = false;
      render({ preserveScroll: true });
      return;
    }
    if (action === 'tryout-block-confirm-open') {
      state.ui.tryoutBlockConfirmOpen = true;
      state.ui.tryoutConfirmOpen = false;
      render({ preserveScroll: true });
      return;
    }
    if (action === 'tryout-block-advance') {
      state.ui.tryoutBlockConfirmOpen = false;
      const adv = advanceTryoutBlock(attempt, { reason: 'manual' });
      if (adv.finished) {
        stopTryoutTimer();
        const locked = finalizeTryoutAttempt(adv.attempt, state.questions, state.catalog.exam_config, { reason: 'manual' });
        await storage.saveTryoutAttempt(locked);
        await refreshLocalData();
        navigate(`/tryout/hasil/${locked.id}`);
        return;
      }
      await storage.saveTryoutAttempt(adv.attempt);
      await refreshLocalData();
      showToast('Subtes dikunci. Memulai blok subtes berikutnya!');
      render({ preserveScroll: false });
      return;
    }
    if (action === 'tryout-select') {
      attempt.answers = attempt.answers || {};
      const qid = actionEl.dataset.qid;
      const qType = actionEl.dataset.qtype || 'single_choice';
      attempt.answers[qid] = applyOptionSelection(attempt.answers[qid], qType, actionEl);
      await storage.saveTryoutAttempt(attempt);
      await refreshLocalData();
      render({ preserveScroll: true });
      return;
    }
    if (action === 'tryout-flag') {
      attempt.flagged = attempt.flagged || {};
      attempt.flagged[actionEl.dataset.qid] = !attempt.flagged[actionEl.dataset.qid];
      await storage.saveTryoutAttempt(attempt);
      await refreshLocalData();
      render({ preserveScroll: true });
      return;
    }
    if (action === 'tryout-nav') {
      recordQuestionTiming(attempt, activeQid);
      const next = (attempt.currentIndex || 0) + Number(actionEl.dataset.dir);
      attempt.currentIndex = Math.max(0, Math.min(accessibleIds.length - 1, next));
      await storage.saveTryoutAttempt(attempt);
      await refreshLocalData();
      render({ preserveScroll: false });
      return;
    }
    if (action === 'tryout-jump') {
      recordQuestionTiming(attempt, activeQid);
      attempt.currentIndex = Math.max(0, Math.min(accessibleIds.length - 1, Number(actionEl.dataset.index)));
      await storage.saveTryoutAttempt(attempt);
      await refreshLocalData();
      render({ preserveScroll: false });
      return;
    }
    if (action === 'tryout-submit-final') {
      stopTryoutTimer();
      state.ui.tryoutConfirmOpen = false;
      state.ui.tryoutBlockConfirmOpen = false;
      const locked = finalizeTryoutAttempt(attempt, state.questions, state.catalog.exam_config, { reason: 'manual' });
      await storage.saveTryoutAttempt(locked);
      await refreshLocalData();
      showToast('Tryout selesai dan dikunci!');
      navigate(`/tryout/hasil/${locked.id}`);
      return;
    }
  }

  if (action === 'tryout-review-filter') {
    state.ui.tryoutReviewFilter = actionEl.dataset.value;
    state.ui.tryoutReviewLimit = 20;
    render({ preserveScroll: true });
    return;
  }
  if (action === 'tryout-review-more') {
    state.ui.tryoutReviewLimit = Number(state.ui.tryoutReviewLimit || 20) + 20;
    render({ preserveScroll: true });
    return;
  }
  if (action === 'print-page') {
    window.print();
    return;
  }
  if (action === 'practice-map-toggle') {
    state.ui.practiceMapOpen = !state.ui.practiceMapOpen;
    render({ preserveScroll: true });
    return;
  }

  if (action === 'tryout-save-mistakes') {
    const aid = actionEl.dataset.attemptId;
    const attempt = state.tryouts.find((t) => t.id === aid) || (await storage.getTryoutAttempt(aid));
    if (!attempt?.result) return;
    let added = 0;
    for (const it of attempt.result.itemResults) {
      if (it.outcome === 'wrong') {
        await storage.upsertMistake({
          id: it.question_id,
          question_id: it.question_id,
          subtest_id: it.subtest_id,
          status: 'perlu_diulang',
          incrementWrong: true
        });
        added += 1;
      }
    }
    await refreshLocalData();
    showToast(`${added} soal salah disimpan ke Mistake Notebook.`);
    return;
  }

  if (action === 'catalog-offline-toggle') {
    state.ui.catalogOfflineOnly = !state.ui.catalogOfflineOnly;
    render({ preserveScroll: true });
    return;
  }

  if (action === 'pack-download') {
    const pid = actionEl.dataset.packId;
    const entry = (state.packManifest?.packs || []).find((p) => p.id === pid);
    if (!entry) return;
    state.ui.packTransient[pid] = 'downloading';
    state.ui.packProgress[pid] = 10;
    render({ preserveScroll: true });
    try {
      await downloadPack(entry, storage, (pct) => {
        state.ui.packProgress[pid] = pct;
        render({ preserveScroll: true });
      });
      delete state.ui.packTransient[pid];
      await refreshLocalData();
      showToast(`Paket ${entry.code} berhasil diunduh untuk mode offline.`);
    } catch (err) {
      state.ui.packTransient[pid] = 'failed';
      showToast(err.message || 'Gagal mengunduh paket.');
    }
    render({ preserveScroll: true });
    return;
  }

  if (action === 'pack-download-all') {
    const packs = state.packManifest?.packs || [];
    let ok = 0;
    for (const entry of packs) {
      state.ui.packTransient[entry.id] = 'downloading';
      state.ui.packProgress[entry.id] = 20;
      render({ preserveScroll: true });
      try {
        await downloadPack(entry, storage, (pct) => { state.ui.packProgress[entry.id] = pct; });
        delete state.ui.packTransient[entry.id];
        ok += 1;
      } catch {
        state.ui.packTransient[entry.id] = 'failed';
      }
    }
    await refreshLocalData();
    showToast(`${ok} dari ${packs.length} paket siap digunakan offline.`);
    render({ preserveScroll: true });
    return;
  }

  if (action === 'pack-remove') {
    const pid = actionEl.dataset.packId;
    const entry = (state.packManifest?.packs || []).find((p) => p.id === pid);
    if (!entry) return;
    showConfirmModal({
      title: `Hapus Paket Offline ${entry.code}?`,
      message: 'File cache offline subtes ini akan dihapus untuk menghemat ruang. Progres belajar dan catatan kesalahanmu tetap aman.',
      confirmLabel: 'Hapus Paket',
      danger: true,
      onConfirm: async () => {
        await removePack(entry, storage);
        delete state.ui.packTransient[pid];
        await refreshLocalData();
        showToast(`Paket ${entry.code} dihapus dari penyimpanan offline.`);
        render({ preserveScroll: true });
      }
    });
    return;
  }

  if (action === 'catalog-filter') {
    state.ui.catalogFilter = actionEl.dataset.value;
    render({ preserveScroll: true });
    return;
  }

  if (action === 'progress-period') {
    state.ui.progressPeriod = actionEl.dataset.value;
    render({ preserveScroll: true });
    return;
  }

  if (action === 'quick-practice') {
    await startSession({ subtestId: actionEl.dataset.subtest, count: 5, orderMode: 'smart', mode: 'belajar' });
    return;
  }

  // Diagnostic actions
  if (action === 'start-diagnostic') {
    const perSubtest = Number(actionEl.dataset.perSubtest || 1);
    const picked = buildDiagnosticQuestions(state.questions, state.catalog.exam_config, perSubtest);
    const attempt = {
      id: `diag-${Date.now()}`,
      status: 'paused',
      questionIds: picked.map((q) => q.id),
      answers: {},
      currentIndex: 0,
      started_at: new Date().toISOString()
    };
    await storage.saveDiagnostic(attempt);
    await refreshLocalData();
    navigate(`/diagnostik/sesi/${attempt.id}`);
    return;
  }

  if (action === 'diag-select' || action === 'diag-nav' || action === 'diag-pause' || action === 'diag-submit') {
    const aid = actionEl.dataset.attemptId;
    const attempt = state.diagnostics.find((d) => d.id === aid) || (await storage.getDiagnostic(aid));
    if (!attempt) return;

    if (action === 'diag-select') {
      attempt.answers = attempt.answers || {};
      const qid = actionEl.dataset.qid;
      const qType = actionEl.dataset.qtype || 'single_choice';
      attempt.answers[qid] = applyOptionSelection(attempt.answers[qid], qType, actionEl);
      await storage.saveDiagnostic(attempt);
      await refreshLocalData();
      render({ preserveScroll: true });
      return;
    }

    if (action === 'diag-nav') {
      const next = (attempt.currentIndex || 0) + Number(actionEl.dataset.dir);
      attempt.currentIndex = Math.max(0, Math.min(attempt.questionIds.length - 1, next));
      await storage.saveDiagnostic(attempt);
      await refreshLocalData();
      render({ preserveScroll: false });
      return;
    }

    if (action === 'diag-pause') {
      attempt.status = 'paused';
      await storage.saveDiagnostic(attempt);
      await refreshLocalData();
      showToast('Diagnostik dijeda dan tersimpan lokal.');
      navigate('/diagnostik');
      return;
    }

    if (action === 'diag-submit') {
      const result = evaluateDiagnostic(attempt, state.questions, state.catalog.exam_config);
      attempt.status = 'submitted';
      attempt.submitted_at = new Date().toISOString();
      attempt.result = result;
      await storage.saveDiagnostic(attempt);

      const qMap = new Map(state.questions.map((q) => [q.id, q]));
      for (const [qid, rawAns] of Object.entries(attempt.answers || {})) {
        const q = qMap.get(qid);
        if (!q || !isAnswerProvided(q, rawAns)) continue;
        const isCorrect = evaluateQuestionAnswer(q, rawAns).isCorrect;
        await storage.recordAnswer({
          session_id: attempt.id,
          source: 'diagnostic',
          question_id: q.id,
          subtest_id: q.subtest_id,
          competency_ids: q.competency_ids,
          selected_option: rawAns,
          is_correct: isCorrect,
          hint_level: 0
        });
      }
      for (const area of result.perSubtest) {
        if (area.category === 'Sedang berkembang') {
          const revId = `rev-subtest-${area.subtest_id}`;
          const existing = state.reviews.find((r) => r.id === revId);
          const sched = computeNextReview(existing, { isCorrect: false });
          await storage.upsertReviewItem({
            id: revId,
            target_type: 'subtest',
            subtest_id: area.subtest_id,
            title: `${area.code} — ${area.title}`,
            ...sched
          });
        }
      }

      await refreshLocalData();
      showToast('Pemetaan diagnostik selesai!');
      navigate(`/diagnostik/hasil/${attempt.id}`);
      return;
    }
  }

  // Spaced repetition actions
  if (action === 'review-snooze') {
    const rid = actionEl.dataset.reviewId;
    const days = Number(actionEl.dataset.days || 1);
    const existing = state.reviews.find((r) => r.id === rid);
    if (!existing) return;
    await storage.upsertReviewItem({
      ...existing,
      due_at: snoozeReviewDate(existing.due_at, days),
      status: 'scheduled'
    });
    await refreshLocalData();
    showToast(`Review ditunda +${days} hari.`);
    render({ preserveScroll: true });
    return;
  }

  if (action === 'review-done') {
    const rid = actionEl.dataset.reviewId;
    const existing = state.reviews.find((r) => r.id === rid);
    if (!existing) return;
    const next = computeNextReview(existing, { isCorrect: true, hintLevel: 0 });
    await storage.upsertReviewItem({ ...existing, ...next });
    await refreshLocalData();
    showToast(`Bagus! Review berikutnya dijadwalkan ${next.interval_days} hari lagi.`);
    render({ preserveScroll: true });
    return;
  }

  if (action === 'toggle-lesson-done') {
    const lid = actionEl.dataset.lessonId;
    const isDone = state.completedLessons.some((l) => l.id === lid);
    await storage.setLessonCompleted(lid, !isDone);
    await refreshLocalData();
    showToast(!isDone ? 'Materi ditandai selesai.' : 'Tanda selesai dibatalkan.');
    render({ preserveScroll: true });
    return;
  }

  // Practice Runner actions
  if (['select-option', 'next-hint', 'check-answer', 'flag-mistake', 'nav-question'].includes(action)) {
    const sid = getRoute().split('/')[3];
    const session = state.sessions.find((s) => s.id === sid) || (await storage.getSession(sid));
    if (!session) return;

    const qid = actionEl.dataset.qid || session.questionIds[session.currentIndex];
    const q = state.questions.find((x) => x.id === qid);
    if (!q) return;

    session.items[qid] = session.items[qid] || { selected: null, checked: false, hintLevel: 0, flagged: false };
    const item = session.items[qid];

    if (action === 'select-option' && !item.checked) {
      const qType = actionEl.dataset.qtype || q.type || 'single_choice';
      item.selected = applyOptionSelection(item.selected, qType, actionEl);
      await storage.saveSession(session);
      await refreshLocalData();
      render({ preserveScroll: true });
      return;
    }

    if (action === 'next-hint' && !item.checked) {
      item.hintLevel = Math.min((q.hints || []).length, (item.hintLevel || 0) + 1);
      await storage.saveSession(session);
      await refreshLocalData();
      render({ preserveScroll: true });
      return;
    }

    if (action === 'check-answer' && isAnswerProvided(q, item.selected) && !item.checked) {
      item.checked = true;
      const isCorrect = evaluateQuestionAnswer(q, item.selected).isCorrect;
      await storage.saveSession(session);
      await storage.recordAnswer({
        session_id: session.id,
        source: 'practice',
        question_id: q.id,
        subtest_id: q.subtest_id,
        competency_ids: q.competency_ids,
        selected_option: item.selected,
        is_correct: isCorrect,
        hint_level: item.hintLevel || 0
      });
      if (!isCorrect) {
        await storage.upsertMistake({
          id: q.id,
          question_id: q.id,
          subtest_id: q.subtest_id,
          status: 'perlu_diulang',
          incrementWrong: true
        });
      }
      const st = flattenSubtests(state.catalog.exam_config).find((s) => s.id === q.subtest_id);
      const revId = `rev-subtest-${q.subtest_id}`;
      const existingRev = state.reviews.find((r) => r.id === revId);
      const sched = computeNextReview(existingRev, { isCorrect, hintLevel: item.hintLevel || 0 });
      await storage.upsertReviewItem({
        id: revId,
        target_type: 'subtest',
        subtest_id: q.subtest_id,
        title: st ? `${st.code} — ${st.title}` : q.subtest_id,
        ...sched
      });

      await refreshLocalData();
      showToast(isCorrect ? 'Jawaban tepat!' : 'Belum tepat — masuk ke Mistake Notebook & jadwal review.');
      render({ preserveScroll: true });
      return;
    }

    if (action === 'flag-mistake') {
      item.flagged = !item.flagged;
      await storage.saveSession(session);
      if (item.flagged) {
        await storage.upsertMistake({ id: q.id, question_id: q.id, subtest_id: q.subtest_id, flagged_manually: true });
        showToast('Soal disimpan ke Mistake Notebook.');
      } else {
        showToast('Tanda review dilepas dari sesi ini.');
      }
      await refreshLocalData();
      render({ preserveScroll: true });
      return;
    }

    if (action === 'nav-question') {
      const dir = Number(actionEl.dataset.dir);
      const next = session.currentIndex + dir;
      if (next >= session.questionIds.length) {
        session.status = 'completed';
        await storage.saveSession(session);
        await refreshLocalData();
        showToast('Sesi latihan selesai! Lihat progresmu.');
        navigate('/progres');
        return;
      }
      session.currentIndex = Math.max(0, next);
      await storage.saveSession(session);
      await refreshLocalData();
      render({ preserveScroll: false });
      return;
    }
  }

  if (action === 'practice-jump') {
    const sid = getRoute().split('/')[3];
    const session = state.sessions.find((s) => s.id === sid) || (await storage.getSession(sid));
    if (!session) return;
    session.currentIndex = Math.max(0, Math.min(session.questionIds.length - 1, Number(actionEl.dataset.index || 0)));
    await storage.saveSession(session);
    await refreshLocalData();
    render({ preserveScroll: false });
    return;
  }

  if (action === 'resolve-mistake') {
    await storage.upsertMistake({ id: actionEl.dataset.qid, status: 'sudah_paham' });
    await refreshLocalData();
    showToast('Mantap! Soal ditandai Sudah Paham di Mistake Notebook.');
    render({ preserveScroll: true });
    return;
  }

  if (action === 'retry-single') {
    await startSession({ questionIds: [actionEl.dataset.qid], mode: 'belajar', title: 'Latihan Ulang dari Mistake Notebook' });
    return;
  }

  if (action === 'practice-mistakes') {
    const ids = state.mistakes
      .filter((m) => {
        if (state.ui.mistakeSubtest !== 'all' && m.subtest_id !== state.ui.mistakeSubtest) return false;
        if (state.ui.mistakeStatus !== 'all' && m.status !== state.ui.mistakeStatus) return false;
        const sq = (state.ui.mistakeSearch || '').trim().toLowerCase();
        if (sq) {
          const qObj = state.questions.find((q) => q.id === m.id);
          const hay = `${qObj?.prompt || ''} ${qObj?.stimulus?.content || ''} ${m.reflection || ''} ${m.subtest_id}`.toLowerCase();
          if (!hay.includes(sq)) return false;
        }
        return true;
      })
      .map((m) => m.id);
    await startSession({ questionIds: ids, mode: 'belajar', title: 'Sesi Review Mistake Notebook' });
    return;
  }

  if (action === 'delete-mistake') {
    const qid = actionEl.dataset.qid;
    showConfirmModal({
      title: 'Hapus dari Mistake Notebook?',
      message: 'Catatan refleksi pada soal ini akan dihapus dari daftar kesalahanmu.',
      confirmLabel: 'Ya, Hapus',
      danger: true,
      onConfirm: async () => {
        await storage.deleteMistake(qid);
        await refreshLocalData();
        showToast('Catatan dihapus.');
        render({ preserveScroll: true });
      }
    });
    return;
  }

  if (action === 'export-backup') {
    const backup = await storage.exportBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ruang-belajar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON berhasil diunduh.');
    return;
  }

  if (action === 'reset-step-1') {
    state.ui.confirmResetStep = true;
    render({ preserveScroll: true });
    return;
  }

  if (action === 'reset-cancel') {
    state.ui.confirmResetStep = false;
    render({ preserveScroll: true });
    return;
  }

  if (action === 'reset-step-2') {
    await storage.resetAllData();
    state.ui.confirmResetStep = false;
    await refreshLocalData();
    showToast('Semua data lokal berhasil dihapus.');
    render({ preserveScroll: true });
  }
});

document.addEventListener('submit', async (event) => {
  if (event.target.id === 'practice-setup-form') {
    event.preventDefault();
    const fd = new FormData(event.target);
    await startSession({
      packId: String(fd.get('packId') || 'all'),
      subtestId: String(fd.get('subtestId') || 'all'),
      questionType: String(fd.get('questionType') || 'all'),
      difficulty: String(fd.get('difficulty') || 'all'),
      count: Number(fd.get('count') || 10),
      orderMode: String(fd.get('orderMode') || 'smart'),
      mode: String(fd.get('mode') || 'belajar')
    });
    return;
  }

  if (event.target.id === 'report-question-form') {
    event.preventDefault();
    const fd = new FormData(event.target);
    const payload = {
      question_id: String(fd.get('qid') || ''),
      subtest_id: String(fd.get('subtestId') || ''),
      category: String(fd.get('category') || 'lainnya'),
      note: String(fd.get('note') || '').trim()
    };
    if (payload.note.length < 5) {
      showToast('Catatan laporan minimal 5 karakter.');
      return;
    }
    closeModal();
    if (!state.cloudStatus?._checked) {
      state.cloudStatus = { ...(await cloudSync.checkBackendAvailable()), _checked: true };
    }
    if (state.cloudStatus?.available) {
      try {
        const res = await fetch('./api/reports/question', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          showToast('Terima kasih! Laporan soal terkirim secara anonim.');
          return;
        }
      } catch { /* fallback to local queue */ }
    }
    const existing = (await storage.getMeta('local_question_reports')) || [];
    existing.push({ ...payload, created_at: new Date().toISOString() });
    await storage.setMeta('local_question_reports', existing);
    showToast('Laporan disimpan lokal. Terima kasih atas masukanmu!');
  }
});

document.addEventListener('input', async (event) => {
  const el = event.target;
  if (el.id === 'catalog-search') {
    state.ui.catalogSearch = el.value;
    const pos = el.selectionStart;
    await render({ preserveScroll: true });
    const input = document.getElementById('catalog-search');
    if (input) {
      input.focus();
      input.setSelectionRange(pos, pos);
    }
    return;
  }
  if (el.id === 'ptn-search') {
    state.ui.ptnSearch = el.value;
    const pos = el.selectionStart;
    await render({ preserveScroll: true });
    const input = document.getElementById('ptn-search');
    if (input) {
      input.focus();
      input.setSelectionRange(pos, pos);
    }
    return;
  }
  if (el.id === 'mistake-search') {
    state.ui.mistakeSearch = el.value;
    const pos = el.selectionStart;
    await render({ preserveScroll: true });
    const input = document.getElementById('mistake-search');
    if (input) {
      input.focus();
      input.setSelectionRange(pos, pos);
    }
    return;
  }
  if (el.id === 'ptn-calc-dt' || el.id === 'ptn-calc-pm') {
    if (el.id === 'ptn-calc-dt') state.ui.ptnCalcDt = el.value;
    else state.ui.ptnCalcPeminat = el.value;
    const resultEl = document.getElementById('ptn-calc-result');
    if (resultEl) {
      resultEl.innerHTML = renderKeketatanResult(state.ui.ptnCalcDt, state.ui.ptnCalcPeminat);
    }
    return;
  }
  if (el.id === 'ptn-sim-score') {
    const score = Number(el.value || 580);
    const valEl = document.getElementById('ptn-sim-score-val');
    if (valEl) valEl.textContent = String(score);
    const outEl = document.getElementById('ptn-strategy-output');
    if (outEl) {
      const c1 = document.getElementById('ptn-choice-1')?.value || state.ptnPlan?.choice1_id || 'ui-ilkom';
      const c2 = document.getElementById('ptn-choice-2')?.value || state.ptnPlan?.choice2_id || 'ub-si';
      outEl.innerHTML = renderPtnStrategyResult(score, c1, c2);
    }
    await storage.savePtnPlan({ ...(state.ptnPlan || {}), sim_score: score });
    state.ptnPlan = await storage.getPtnPlan();
    return;
  }
  if (el.dataset.action === 'lab-slider') {
    state.ui.lab[el.dataset.field] = Number(el.value);
    const field = el.dataset.field;
    await render({ preserveScroll: true });
    const nextRange = document.querySelector(`[data-action="lab-slider"][data-field="${field}"]`);
    nextRange?.focus();
    return;
  }
  if (el.dataset.action === 'pad-note') {
    setScratchpadNote(el.dataset.qid, el.value);
    return;
  }
  if (el.dataset.action === 'mistake-reflection') {
    const qid = el.dataset.qid;
    const val = el.value;
    const rec = state.mistakes.find((m) => m.id === qid);
    if (rec) rec.reflection = val;
    debouncedSave(`mistake-${qid}`, async () => {
      await storage.upsertMistake({ id: qid, reflection: val });
      state.mistakes = await storage.listMistakes();
    });
    return;
  }
  if (el.dataset.action === 'short-answer-input') {
    const qid = el.dataset.qid;
    const mode = el.dataset.mode;
    const val = el.value;
    if (mode === 'practice') {
      const sid = getRoute().split('/')[3];
      const session = state.sessions.find((s) => s.id === sid);
      if (session) {
        session.items[qid] = session.items[qid] || { selected: null, checked: false, hintLevel: 0, flagged: false };
        session.items[qid].selected = val;
        const checkBtn = document.querySelector(`[data-action="check-answer"][data-qid="${qid}"]`);
        if (checkBtn) checkBtn.disabled = !val.trim();
        debouncedSave(`practice-sa-${sid}-${qid}`, () => storage.saveSession(session));
      }
    } else if (mode === 'diagnostic') {
      const aid = el.dataset.attemptId;
      const attempt = state.diagnostics.find((d) => d.id === aid);
      if (attempt) {
        attempt.answers = attempt.answers || {};
        attempt.answers[qid] = val;
        debouncedSave(`diag-sa-${aid}-${qid}`, () => storage.saveDiagnostic(attempt));
      }
    } else if (mode === 'tryout') {
      const aid = el.dataset.attemptId;
      const attempt = state.tryouts.find((t) => t.id === aid);
      if (attempt && !attempt.locked) {
        attempt.answers = attempt.answers || {};
        attempt.answers[qid] = val;
        debouncedSave(`tryout-sa-${aid}-${qid}`, () => storage.saveTryoutAttempt(attempt));
      }
    }
  }
});

document.addEventListener('change', async (event) => {
  const el = event.target;
  if (el.closest?.('#practice-setup-form')) {
    updatePracticeMatchHint();
    return;
  }
  if (el.id === 'ptn-choice-1' || el.id === 'ptn-choice-2') {
    const key = el.id === 'ptn-choice-1' ? 'choice1_id' : 'choice2_id';
    await storage.savePtnPlan({ ...(state.ptnPlan || {}), [key]: el.value });
    state.ptnPlan = await storage.getPtnPlan();
    render({ preserveScroll: true });
    return;
  }
  if (el.id === 'mistake-filter-subtest') {
    state.ui.mistakeSubtest = el.value;
    render({ preserveScroll: true });
    return;
  }
  if (el.id === 'mistake-filter-status') {
    state.ui.mistakeStatus = el.value;
    render({ preserveScroll: true });
    return;
  }
  if (el.id === 'weekly-goal-select') {
    state.prefs = storage.savePreferences({ weeklyGoalSessions: Number(el.value) });
    showToast(`Target mingguan diubah menjadi ${el.value} sesi.`);
    render({ preserveScroll: true });
    return;
  }
  if (el.dataset.action === 'mistake-reason') {
    await storage.upsertMistake({ id: el.dataset.qid, reason: el.value });
    await refreshLocalData();
    showToast('Tipe kesalahan tersimpan.');
    return;
  }
  if (el.dataset.action === 'mistake-status') {
    await storage.upsertMistake({ id: el.dataset.qid, status: el.value });
    await refreshLocalData();
    showToast('Status review diperbarui.');
    render({ preserveScroll: true });
    return;
  }
  if (el.id === 'pref-theme') {
    state.prefs = storage.savePreferences({ theme: el.value });
    showToast('Tema diperbarui.');
    return;
  }
  if (el.id === 'pref-scale') {
    state.prefs = storage.savePreferences({ textScale: el.value });
    showToast('Ukuran teks diperbarui.');
    return;
  }
  if (el.id === 'import-backup-input' && el.files?.[0]) {
    try {
      const text = await el.files[0].text();
      await storage.importBackup(JSON.parse(text));
      state.prefs = storage.getPreferences();
      storage.applyPreferences(state.prefs);
      await refreshLocalData();
      showToast('Backup berhasil dipulihkan.');
      render({ preserveScroll: true });
    } catch (err) {
      showToast(err.message || 'Gagal mengimpor file backup.');
    }
  }
});

// CBT Keyboard Shortcuts
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeModal();
    closeNavDrawer();
    return;
  }
  const tag = event.target?.tagName;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
  if (modalRootEl?.innerHTML.trim()) return;

  const route = getRoute();
  const inRunner = route.startsWith('/latihan/sesi/') || route.startsWith('/tryout/sesi/') || route.startsWith('/diagnostik/sesi/');
  if (!inRunner) return;

  const key = event.key.toLowerCase();
  if (event.key === 'ArrowLeft') {
    const prevBtn = appEl.querySelector('[data-action$="-nav"][data-dir="-1"]:not(:disabled)');
    if (prevBtn) { event.preventDefault(); prevBtn.click(); }
    return;
  }
  if (event.key === 'ArrowRight') {
    const nextBtn = appEl.querySelector('[data-action$="-nav"][data-dir="1"]:not(:disabled)');
    if (nextBtn) { event.preventDefault(); nextBtn.click(); }
    return;
  }
  if (key === 'h') {
    const hintBtn = appEl.querySelector('[data-action="next-hint"]');
    if (hintBtn) { event.preventDefault(); hintBtn.click(); }
    return;
  }
  if (key === 's') {
    const padBtn = appEl.querySelector('[data-action="toggle-scratchpad"]');
    if (padBtn) { event.preventDefault(); padBtn.click(); }
    return;
  }
  if (key === 'r') {
    const flagBtn = appEl.querySelector('[data-action="flag-mistake"], [data-action="tryout-flag"]');
    if (flagBtn) { event.preventDefault(); flagBtn.click(); }
    return;
  }
  if (event.key === 'Enter' && tag !== 'BUTTON') {
    const checkBtn = appEl.querySelector('[data-action="check-answer"]:not(:disabled)');
    if (checkBtn) { event.preventDefault(); checkBtn.click(); }
    return;
  }
  const mapNum = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', '5': 'E', a: 'A', b: 'B', c: 'C', d: 'D', e: 'E' };
  const mappedOpt = mapNum[key];
  if (mappedOpt) {
    const optBtn = appEl.querySelector(`.option-btn[data-option="${mappedOpt}"]:not(:disabled)`);
    if (optBtn) { event.preventDefault(); optBtn.click(); }
  }
});

window.addEventListener('hashchange', () => render({ preserveScroll: false }));

async function bootstrap() {
  storage.applyPreferences(state.prefs);
  initOfflineSupport();
  try {
    const [catRes, qRes, packRes, toRes, drillRes] = await Promise.all([
      fetch('./static/data/catalog-bundle.json'),
      fetch('./static/data/question-index.json'),
      fetch('./static/data/packs/manifest.json'),
      fetch('./static/data/tryout-catalog.json'),
      fetch('./static/data/drills/manifest.json').catch(() => null)
    ]);
    if (!catRes.ok || !qRes.ok) throw new Error('Gagal memuat katalog atau bank soal.');
    state.catalog = await catRes.json();
    const qIndex = await qRes.json();
    if (packRes.ok) state.packManifest = await packRes.json();
    if (toRes.ok) state.tryoutCatalog = await toRes.json();
    if (drillRes && drillRes.ok) state.drillManifest = await drillRes.json();
    state.cloudSession = cloudSync.getSession();
    if (state.cloudSession) {
      state.cloudStatus = { ...(await cloudSync.checkBackendAvailable()), _checked: true };
    }
    state.questions = qIndex.questions || [];
    await refreshLocalData();
    await render({ preserveScroll: false });
  } catch (err) {
    appEl.innerHTML = `<section class="card stack"><h1>Gagal memuat data lokal</h1><p class="muted">${esc(err.message)}</p><p class="small muted">Pastikan aplikasi dijalankan lewat <code>run-local.bat</code> atau <code>py -m http.server 8000</code>, bukan dibuka langsung lewat <code>file://</code>.</p></section>`;
  }
}

bootstrap();
