const DB_NAME = 'RuangBelajarDB';
const DB_VERSION = 5;
const PREF_KEY = 'rb_preferences_v1';
const FALLBACK_KEY = 'rb_fallback_store_v2';
const STORES = [
  'sessions',
  'answers',
  'lessons',
  'mistakes',
  'diagnostics',
  'reviews',
  'offline_packs',
  'tryouts',
  'ptn_plans',
  'flashcards',
  'meta'
];

let dbPromise = null;
let useFallback = false;

function emptyFallback() {
  return {
    sessions: {},
    answers: {},
    lessons: {},
    mistakes: {},
    diagnostics: {},
    reviews: {},
    offline_packs: {},
    tryouts: {},
    ptn_plans: {},
    flashcards: {},
    meta: {}
  };
}

function readFallback() {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (raw) return { ...emptyFallback(), ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return emptyFallback();
}

function writeFallback(data) {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(data));
  } catch { /* quota */ }
}

function openDB() {
  if (useFallback || typeof indexedDB === 'undefined') {
    useFallback = true;
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (event) => {
        const db = event.target.result;
        for (const name of STORES) {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name, { keyPath: 'id' });
          }
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        useFallback = true;
        resolve(null);
      };
    } catch {
      useFallback = true;
      resolve(null);
    }
  });
  return dbPromise;
}

async function putRecord(storeName, record) {
  const db = await openDB();
  if (!db) {
    const data = readFallback();
    data[storeName][record.id] = record;
    writeFallback(data);
    return record;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error);
  });
}

async function getRecord(storeName, id) {
  const db = await openDB();
  if (!db) {
    const data = readFallback();
    return data[storeName][id] || null;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function getAllRecords(storeName) {
  const db = await openDB();
  if (!db) {
    const data = readFallback();
    return Object.values(data[storeName] || {});
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function deleteRecord(storeName, id) {
  const db = await openDB();
  if (!db) {
    const data = readFallback();
    delete data[storeName][id];
    writeFallback(data);
    return;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const storage = {
  getPreferences() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
      return {
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        textScale: ['normal', 'large', 'xlarge'].includes(parsed.textScale) ? parsed.textScale : 'normal',
        weeklyGoalSessions: Number(parsed.weeklyGoalSessions) >= 1 && Number(parsed.weeklyGoalSessions) <= 21 ? Number(parsed.weeklyGoalSessions) : 4
      };
    } catch {
      return { theme: 'light', textScale: 'normal', weeklyGoalSessions: 4 };
    }
  },

  savePreferences(prefs) {
    const next = { ...this.getPreferences(), ...prefs };
    localStorage.setItem(PREF_KEY, JSON.stringify(next));
    this.applyPreferences(next);
    return next;
  },

  applyPreferences(prefs = this.getPreferences()) {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.theme = prefs.theme;
    document.documentElement.dataset.textScale = prefs.textScale;
  },

  async saveSession(session) {
    return putRecord('sessions', { ...session, updated_at: new Date().toISOString() });
  },

  async getSession(id) {
    return getRecord('sessions', id);
  },

  async listSessions() {
    const list = await getAllRecords('sessions');
    return list.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  },

  async recordAnswer(answerEvent) {
    const id = answerEvent.id || `ans-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    return putRecord('answers', { ...answerEvent, id, timestamp: answerEvent.timestamp || new Date().toISOString() });
  },

  async listAnswers() {
    const list = await getAllRecords('answers');
    return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
  },

  async setLessonCompleted(lessonId, completed) {
    if (!completed) {
      await deleteRecord('lessons', lessonId);
      return null;
    }
    return putRecord('lessons', { id: lessonId, completed: true, completed_at: new Date().toISOString() });
  },

  async listCompletedLessons() {
    return getAllRecords('lessons');
  },

  async upsertMistake(entry) {
    const existing = await getRecord('mistakes', entry.id);
    const merged = {
      id: entry.id,
      question_id: entry.question_id || entry.id,
      subtest_id: entry.subtest_id || existing?.subtest_id || '',
      reason: entry.reason ?? existing?.reason ?? 'belum_diisi',
      reflection: entry.reflection ?? existing?.reflection ?? '',
      status: entry.status ?? existing?.status ?? 'perlu_diulang',
      flagged_manually: entry.flagged_manually ?? existing?.flagged_manually ?? false,
      wrong_count: entry.incrementWrong ? (existing?.wrong_count || 0) + 1 : (existing?.wrong_count || 0),
      updated_at: new Date().toISOString()
    };
    return putRecord('mistakes', merged);
  },

  async deleteMistake(questionId) {
    return deleteRecord('mistakes', questionId);
  },

  async listMistakes() {
    const list = await getAllRecords('mistakes');
    return list.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  },

  async saveDiagnostic(attempt) {
    return putRecord('diagnostics', { ...attempt, updated_at: new Date().toISOString() });
  },

  async getDiagnostic(id) {
    return getRecord('diagnostics', id);
  },

  async listDiagnostics() {
    const list = await getAllRecords('diagnostics');
    return list.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
  },

  async upsertReviewItem(item) {
    const existing = await getRecord('reviews', item.id);
    const merged = {
      ...existing,
      ...item,
      updated_at: new Date().toISOString()
    };
    return putRecord('reviews', merged);
  },

  async deleteReviewItem(id) {
    return deleteRecord('reviews', id);
  },

  async listReviewItems() {
    const list = await getAllRecords('reviews');
    return list.sort((a, b) => (a.due_at || '').localeCompare(b.due_at || ''));
  },

  async upsertOfflinePack(packMeta) {
    const existing = await getRecord('offline_packs', packMeta.id);
    const merged = { ...existing, ...packMeta, updated_at: new Date().toISOString() };
    return putRecord('offline_packs', merged);
  },

  async deleteOfflinePack(packId) {
    return deleteRecord('offline_packs', packId);
  },

  async listOfflinePacks() {
    return getAllRecords('offline_packs');
  },

  async saveTryoutAttempt(attempt) {
    return putRecord('tryouts', { ...attempt, updated_at: new Date().toISOString() });
  },

  async getTryoutAttempt(id) {
    return getRecord('tryouts', id);
  },

  async listTryoutAttempts() {
    const list = await getAllRecords('tryouts');
    return list.sort((a, b) => (b.started_at || '').localeCompare(a.started_at || ''));
  },

  // Target PTN Plan ( Pilihan 1 & 2 )
  async savePtnPlan(plan) {
    return putRecord('ptn_plans', { id: 'active-plan', ...plan, updated_at: new Date().toISOString() });
  },

  async getPtnPlan() {
    return getRecord('ptn_plans', 'active-plan');
  },

  // Active Recall Flashcards mastery
  async saveFlashcardState(cardId, status) {
    return putRecord('flashcards', { id: cardId, status, updated_at: new Date().toISOString() });
  },

  async listFlashcardStates() {
    return getAllRecords('flashcards');
  },

  async setMeta(id, value) {
    return putRecord('meta', { id, value, updated_at: new Date().toISOString() });
  },

  async getMeta(id) {
    const rec = await getRecord('meta', id);
    return rec ? rec.value : null;
  },

  async exportBackup() {
    const [sessions, answers, lessons, mistakes, diagnostics, reviews, tryouts, ptn_plans, flashcards, meta] = await Promise.all([
      getAllRecords('sessions'),
      getAllRecords('answers'),
      getAllRecords('lessons'),
      getAllRecords('mistakes'),
      getAllRecords('diagnostics'),
      getAllRecords('reviews'),
      getAllRecords('tryouts'),
      getAllRecords('ptn_plans'),
      getAllRecords('flashcards'),
      getAllRecords('meta')
    ]);
    return {
      app: 'RuangBelajar',
      backup_version: 4,
      exported_at: new Date().toISOString(),
      preferences: this.getPreferences(),
      data: { sessions, answers, lessons, mistakes, diagnostics, reviews, tryouts, ptn_plans, flashcards, meta }
    };
  },

  async importBackup(payload) {
    if (!payload || payload.app !== 'RuangBelajar' || ![1, 2, 3, 4].includes(payload.backup_version) || !payload.data) {
      throw new Error('Format file backup tidak dikenali atau versi tidak cocok.');
    }
    const BACKUP_STORES = STORES.filter((name) => name !== 'offline_packs');
    await this.clearStores(BACKUP_STORES);
    if (payload.preferences) this.savePreferences(payload.preferences);
    for (const store of BACKUP_STORES) {
      const items = payload.data[store];
      if (!Array.isArray(items)) continue;
      for (const item of items) {
        if (item && item.id) await putRecord(store, item);
      }
    }
  },

  async clearStores(storeNames = STORES) {
    const db = await openDB();
    if (!db) {
      const data = readFallback();
      for (const name of storeNames) data[name] = {};
      writeFallback(data);
      return;
    }
    await Promise.all(
      storeNames.map(
        (name) =>
          new Promise((resolve, reject) => {
            const tx = db.transaction(name, 'readwrite');
            tx.objectStore(name).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          })
      )
    );
  },

  async resetAllData() {
    await this.clearStores(STORES);
  }
};
