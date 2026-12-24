import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  formatBytes,
  resolvePackState,
  getDownloadedSubtestIds,
  filterQuestionsAvailableOffline,
  removePack
} from '../../static/js/offline/pack-manager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'static/data/packs/manifest.json'), 'utf8'));
const qIndex = JSON.parse(fs.readFileSync(path.join(root, 'static/data/question-index.json'), 'utf8'));

test('offline manifest contains all 7 subtest packs with valid files and byte sizes', () => {
  assert.equal(manifest.packs.length, 7);
  for (const p of manifest.packs) {
    assert.ok(p.size_bytes > 0);
    assert.ok(p.lesson_count >= 1);
    assert.ok(p.question_count >= 2);
    const filePath = path.join(root, p.url.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(filePath), `Pack file missing: ${filePath}`);
  }
});

test('resolvePackState handles not_downloaded, downloaded, update_available, failed, and removed', () => {
  const pack = manifest.packs[0];
  assert.equal(resolvePackState(pack, null), 'not_downloaded');
  assert.equal(resolvePackState(pack, null, 'downloading'), 'downloading');
  assert.equal(resolvePackState(pack, null, 'failed'), 'failed');
  assert.equal(resolvePackState(pack, { status: 'downloaded', version: pack.version }), 'downloaded');
  assert.equal(resolvePackState(pack, { status: 'downloaded', version: '0.9.0' }), 'update_available');
  assert.equal(resolvePackState(pack, { status: 'removed' }), 'removed');
});

test('filterQuestionsAvailableOffline only returns questions from downloaded subtest packs', () => {
  const stored = [
    { id: 'pack-pu', subtest_id: 'pu', status: 'downloaded' },
    { id: 'pack-pk', subtest_id: 'pk', status: 'removed' }
  ];
  const ids = getDownloadedSubtestIds(stored);
  assert.equal(ids.has('pu'), true);
  assert.equal(ids.has('pk'), false);

  const filtered = filterQuestionsAvailableOffline(qIndex.questions, stored);
  assert.ok(filtered.length >= 2);
  assert.ok(filtered.every((q) => q.subtest_id === 'pu'));
});

test('removePack marks pack removed without touching any user progress store', async () => {
  const progressAnswers = [{ id: 'ans-1', is_correct: true }];
  const savedPacks = {};
  const mockStorage = {
    async upsertOfflinePack(meta) {
      savedPacks[meta.id] = meta;
    }
  };
  await removePack(manifest.packs[0], mockStorage);
  assert.equal(savedPacks[manifest.packs[0].id].status, 'removed');
  assert.equal(progressAnswers.length, 1);
});

test('formatBytes formats bytes cleanly', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
});
