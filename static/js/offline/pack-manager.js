export const PACK_CACHE_NAME = 'ruang-belajar-packs-v2';

export function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Pure helper to determine pack UI status (PRD FR-013):
 * 'not_downloaded' | 'downloading' | 'downloaded' | 'update_available' | 'failed' | 'removed'
 */
export function resolvePackState(manifestPack, storedRecord, transientStatus = null) {
  if (transientStatus === 'downloading' || transientStatus === 'failed') {
    return transientStatus;
  }
  if (!storedRecord || storedRecord.status === 'removed') {
    return storedRecord?.status === 'removed' ? 'removed' : 'not_downloaded';
  }
  if (storedRecord.status === 'downloaded') {
    if (manifestPack && storedRecord.version && storedRecord.version !== manifestPack.version) {
      return 'update_available';
    }
    return 'downloaded';
  }
  return storedRecord.status || 'not_downloaded';
}

export function getDownloadedSubtestIds(storedPacks) {
  return new Set(
    (storedPacks || [])
      .filter((p) => p.status === 'downloaded')
      .map((p) => p.subtest_id)
  );
}

export function filterQuestionsAvailableOffline(allQuestions, storedPacks) {
  const allowed = getDownloadedSubtestIds(storedPacks);
  return (allQuestions || []).filter((q) => allowed.has(q.subtest_id));
}

export async function getStorageQuotaEstimate() {
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
    try {
      const est = await navigator.storage.estimate();
      return {
        supported: true,
        usage: est.usage || 0,
        quota: est.quota || 0,
        percent: est.quota ? Math.min(100, Math.round(((est.usage || 0) / est.quota) * 100)) : 0
      };
    } catch {
      return { supported: false, usage: 0, quota: 0, percent: 0 };
    }
  }
  return { supported: false, usage: 0, quota: 0, percent: 0 };
}

/**
 * Download a pack into Cache Storage and save metadata in IndexedDB.
 * Calls onProgress(0..100). Never modifies user learning progress.
 */
export async function downloadPack(packEntry, storage, onProgress = () => {}) {
  onProgress(15);
  const response = await fetch(packEntry.url, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Gagal mengunduh paket (${response.status}).`);
  }
  onProgress(55);
  const cloned = response.clone();
  const payload = await response.json();
  if (!payload || payload.pack_id !== packEntry.id) {
    throw new Error('Isi paket offline tidak valid.');
  }

  if (typeof caches !== 'undefined') {
    const cache = await caches.open(PACK_CACHE_NAME);
    await cache.put(packEntry.url, cloned);
  }
  onProgress(85);

  const meta = {
    id: packEntry.id,
    subtest_id: packEntry.subtest_id,
    version: packEntry.version,
    url: packEntry.url,
    size_bytes: packEntry.size_bytes,
    lesson_count: packEntry.lesson_count,
    question_count: packEntry.question_count,
    status: 'downloaded',
    downloaded_at: new Date().toISOString()
  };
  await storage.upsertOfflinePack(meta);
  onProgress(100);
  return meta;
}

/**
 * Remove cached pack file from Cache Storage and mark as removed in IndexedDB.
 * Strictly preserves sessions, answers, lessons, mistakes, diagnostics, and reviews.
 */
export async function removePack(packEntry, storage) {
  if (typeof caches !== 'undefined') {
    const cache = await caches.open(PACK_CACHE_NAME);
    await cache.delete(packEntry.url);
  }
  await storage.upsertOfflinePack({
    id: packEntry.id,
    subtest_id: packEntry.subtest_id,
    version: null,
    url: packEntry.url,
    size_bytes: 0,
    status: 'removed',
    removed_at: new Date().toISOString()
  });
}

/**
 * Verify that downloaded packs still exist in Cache Storage (handles browser storage eviction gracefully).
 */
export async function verifyCachedPacks(storedPacks, storage) {
  if (typeof caches === 'undefined') return storedPacks;
  const cache = await caches.open(PACK_CACHE_NAME);
  let changed = false;
  for (const p of storedPacks || []) {
    if (p.status === 'downloaded' && p.url) {
      const match = await cache.match(p.url);
      if (!match) {
        await storage.upsertOfflinePack({ ...p, status: 'removed', evicted_by_browser: true });
        changed = true;
      }
    }
  }
  return changed ? storage.listOfflinePacks() : storedPacks;
}
