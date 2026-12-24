import { webcrypto } from 'node:crypto';
if (!globalThis.crypto) globalThis.crypto = webcrypto;
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { sha256Hex } from '../../workers/src/index.js';

/** Minimal in-memory mock of Cloudflare D1 binding for local unit testing */
function createMockD1() {
  const tables = {
    users: new Map(),
    auth_sessions: new Map(),
    sync_snapshots: new Map(),
    error_reports: new Map(),
    audit_logs: []
  };

  return {
    tables,
    prepare(sql) {
      let bindings = [];
      return {
        bind(...args) {
          bindings = args;
          return this;
        },
        async run() {
          if (sql.startsWith('INSERT INTO users')) {
            const [id, consent_version, created_at] = bindings;
            tables.users.set(id, { id, consent_version, created_at, deleted_at: null });
          } else if (sql.startsWith('INSERT INTO auth_sessions')) {
            const [token_hash, user_id, created_at, expires_at] = bindings;
            tables.auth_sessions.set(token_hash, { token_hash, user_id, created_at, expires_at });
          } else if (sql.startsWith('INSERT INTO audit_logs')) {
            tables.audit_logs.push(bindings);
          } else if (sql.startsWith('INSERT INTO sync_snapshots')) {
            const [user_id, schema_version, client_updated_at, server_updated_at, payload_json] = bindings;
            tables.sync_snapshots.set(user_id, { user_id, schema_version, client_updated_at, server_updated_at, payload_json });
          } else if (sql.startsWith('DELETE FROM sync_snapshots')) {
            tables.sync_snapshots.delete(bindings[0]);
          } else if (sql.startsWith('DELETE FROM auth_sessions')) {
            for (const [k, v] of tables.auth_sessions.entries()) {
              if (v.user_id === bindings[0]) tables.auth_sessions.delete(k);
            }
          } else if (sql.startsWith('UPDATE users SET deleted_at')) {
            const [deleted_at, id] = bindings;
            const u = tables.users.get(id);
            if (u) u.deleted_at = deleted_at;
          } else if (sql.startsWith('INSERT INTO error_reports')) {
            const [id, question_id, subtest_id, category, note, status, created_at] = bindings;
            tables.error_reports.set(id, { id, question_id, subtest_id, category, note, status, created_at });
          }
          return { success: true };
        },
        async first() {
          if (sql.includes('FROM auth_sessions')) {
            const sess = tables.auth_sessions.get(bindings[0]);
            if (!sess) return null;
            const u = tables.users.get(sess.user_id);
            if (!u || u.deleted_at) return null;
            return { user_id: sess.user_id, expires_at: sess.expires_at };
          }
          if (sql.includes('FROM sync_snapshots')) {
            return tables.sync_snapshots.get(bindings[0]) || null;
          }
          return null;
        }
      };
    }
  };
}

function makeEnv() {
  return {
    APP_ENV: 'test',
    MAX_SYNC_BYTES: '524288',
    DB: createMockD1(),
    ASSETS: {
      async fetch() {
        return new Response('<html>ok</html>', { headers: { 'Content-Type': 'text/html' } });
      }
    }
  };
}

test('GET /api/health returns ok and enforces security headers', async () => {
  const env = makeEnv();
  const res = await worker.fetch(new Request('http://localhost/api/health'), env);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(res.headers.get('X-Frame-Options'), 'DENY');
  assert.ok(res.headers.get('Content-Security-Policy').includes("default-src 'self'"));
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.d1_bound, true);
});

test('guest opt-in requires explicit consent and stores only hashed token', async () => {
  const env = makeEnv();
  const bad = await worker.fetch(
    new Request('http://localhost/api/auth/guest-opt-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ consent_accepted: false })
    }),
    env
  );
  assert.equal(bad.status, 400);

  const ok = await worker.fetch(
    new Request('http://localhost/api/auth/guest-opt-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ consent_accepted: true })
    }),
    env
  );
  assert.equal(ok.status, 201);
  const data = await ok.json();
  assert.ok(data.user_id.startsWith('usr-'));
  assert.ok(data.token.length >= 32);

  // Raw token must NOT be stored as key; SHA-256 hash must be stored
  assert.equal(env.DB.tables.auth_sessions.has(data.token), false);
  const hashed = await sha256Hex(data.token);
  assert.equal(env.DB.tables.auth_sessions.has(hashed), true);
});

test('sync push/pull enforces auth, detects server_newer conflicts, and deletes account cleanly', async () => {
  const env = makeEnv();
  const unauth = await worker.fetch(new Request('http://localhost/api/sync/pull'), env);
  assert.equal(unauth.status, 401);

  const optInRes = await worker.fetch(
    new Request('http://localhost/api/auth/guest-opt-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ consent_accepted: true })
    }),
    env
  );
  const { token } = await optInRes.json();
  const authHeaders = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const snapshotV1 = { app: 'RuangBelajar', backup_version: 3, exported_at: '2026-12-13T10:00:00.000Z', data: { answers: [] } };
  const push1 = await worker.fetch(
    new Request('http://localhost/api/sync/push', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ client_updated_at: '2026-12-13T10:00:00.000Z', snapshot: snapshotV1 })
    }),
    env
  );
  assert.equal(push1.status, 200);

  // Older timestamp without force -> 409 conflict
  const conflict = await worker.fetch(
    new Request('http://localhost/api/sync/push', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ client_updated_at: '2026-12-13T09:00:00.000Z', snapshot: snapshotV1 })
    }),
    env
  );
  assert.equal(conflict.status, 409);

  // Pull returns saved snapshot
  const pullRes = await worker.fetch(new Request('http://localhost/api/sync/pull', { headers: authHeaders }), env);
  assert.equal(pullRes.status, 200);
  const pulled = await pullRes.json();
  assert.equal(pulled.has_snapshot, true);
  assert.equal(pulled.snapshot.app, 'RuangBelajar');

  // Delete account revokes session
  const delRes = await worker.fetch(new Request('http://localhost/api/account', { method: 'DELETE', headers: authHeaders }), env);
  assert.equal(delRes.status, 200);
  const afterDel = await worker.fetch(new Request('http://localhost/api/sync/pull', { headers: authHeaders }), env);
  assert.equal(afterDel.status, 401);
});

test('anonymous question error report validates inputs and persists report', async () => {
  const env = makeEnv();
  const res = await worker.fetch(
    new Request('http://localhost/api/reports/question', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question_id: 'q-pu-0001',
        subtest_id: 'pu',
        category: 'typo_ejaan',
        note: 'Ada sedikit salah ketik pada pilihan D.'
      })
    }),
    env
  );
  assert.equal(res.status, 201);
  assert.equal(env.DB.tables.error_reports.size, 1);

  const badSub = await worker.fetch(
    new Request('http://localhost/api/reports/question', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question_id: 'q-pu-0001',
        subtest_id: 'invalid_subtest',
        category: 'typo_ejaan',
        note: 'Tes validasi subtes.'
      })
    }),
    env
  );
  assert.equal(badSub.status, 400);
});

test('sync push rejects invalid timestamps, enforces streaming byte limit, and logs sync_push audit', async () => {
  const env = { ...makeEnv(), MAX_SYNC_BYTES: '1024' };
  const optInRes = await worker.fetch(
    new Request('http://localhost/api/auth/guest-opt-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ consent_accepted: true })
    }),
    env
  );
  const { token } = await optInRes.json();
  const authHeaders = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const badDate = await worker.fetch(
    new Request('http://localhost/api/sync/push', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        client_updated_at: 'not-a-valid-date',
        snapshot: { app: 'RuangBelajar', backup_version: 4, data: {} }
      })
    }),
    env
  );
  assert.equal(badDate.status, 400);

  const tooBig = await worker.fetch(
    new Request('http://localhost/api/sync/push', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        client_updated_at: '2026-12-23T08:00:00.000Z',
        snapshot: { app: 'RuangBelajar', backup_version: 4, data: { pad: 'x'.repeat(1500) } }
      })
    }),
    env
  );
  assert.equal(tooBig.status, 413);

  const valid = await worker.fetch(
    new Request('http://localhost/api/sync/push', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        client_updated_at: '2026-12-23T08:00:00.000Z',
        snapshot: { app: 'RuangBelajar', backup_version: 4, data: { answers: [] } }
      })
    }),
    env
  );
  assert.equal(valid.status, 200);
  assert.ok(env.DB.tables.audit_logs.some((row) => row[2] === 'sync_push'));

  // Expire session manually and confirm 401
  const hashed = await sha256Hex(token);
  env.DB.tables.auth_sessions.get(hashed).expires_at = '2020-01-01T00:00:00.000Z';
  const expired = await worker.fetch(new Request('http://localhost/api/sync/pull', { headers: authHeaders }), env);
  assert.equal(expired.status, 401);
});

test('HTTPS requests receive Strict-Transport-Security header', async () => {
  const env = makeEnv();
  const res = await worker.fetch(new Request('https://ruang-belajar.example/api/health'), env);
  assert.equal(res.status, 200);
  assert.ok(res.headers.get('Strict-Transport-Security')?.includes('max-age=31536000'));
});
