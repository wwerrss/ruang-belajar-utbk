/**
 * Cloudflare Worker — Ruang Belajar (Production-Ready)
 * - Menyajikan Static Assets bersih dari ./dist melalui env.ASSETS dengan security headers ketat
 * - Menyediakan API opt-in pseudonymous sync & pelaporan soal anonim berbasis D1 (env.DB)
 * - Prinsip minimisasi data (UU PDP No. 27/2022), validasi streaming body limit, dan structured JSON logs
 */

const DEFAULT_MAX_SYNC_BYTES = 524288; // 512 KB
const MAX_SMALL_JSON_BYTES = 8192; // 8 KB for auth & report endpoints
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 60;
const MAX_RATE_BUCKETS = 2000;
const ALLOWED_SUBTESTS = new Set(['pu', 'ppu', 'pbm', 'pk', 'lbi', 'lbe', 'pm']);
const ALLOWED_REPORT_CATS = new Set(['kunci_salah', 'soal_ambigu', 'typo_ejaan', 'lainnya']);
const ALLOWED_BACKUP_VERSIONS = new Set([1, 2, 3, 4]);
const rateBuckets = new Map();

export const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com/beacon.min.js; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://cloudflareinsights.com; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()'
};

function logJson(level, payload) {
  const entry = JSON.stringify({ ...payload, ts: new Date().toISOString() });
  if (level === 'error') console.error(entry);
  else console.log(entry);
}

function withSecurityHeaders(response, requestUrl = null) {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(k)) headers.set(k, v);
  }
  if (requestUrl?.protocol === 'https:' && !headers.has('Strict-Transport-Security')) {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

function jsonResponse(payload, status = 200, requestUrl = null) {
  return withSecurityHeaders(
    new Response(JSON.stringify(payload), {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    }),
    requestUrl
  );
}

export async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(byteLen = 24) {
  const arr = new Uint8Array(byteLen);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Safely reads request body as UTF-8 text up to maxBytes using a stream reader,
 * avoiding unbounded memory buffering even when Content-Length is omitted or spoofed.
 */
async function readTextWithLimit(request, maxBytes) {
  const contentLen = Number(request.headers.get('Content-Length') || 0);
  if (Number.isFinite(contentLen) && contentLen > maxBytes) {
    return { ok: false, tooLarge: true, text: '' };
  }
  if (!request.body) {
    return { ok: true, tooLarge: false, text: '' };
  }
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, tooLarge: true, text: '' };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock?.();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, tooLarge: false, text: new TextDecoder().decode(merged) };
}

async function parseJsonWithLimit(request, maxBytes) {
  const bodyRes = await readTextWithLimit(request, maxBytes);
  if (!bodyRes.ok) {
    return { error: `Ukuran payload melebihi batas ${maxBytes} byte.`, status: 413 };
  }
  if (!bodyRes.text.trim()) {
    return { error: 'Body JSON kosong.', status: 400 };
  }
  try {
    return { data: JSON.parse(bodyRes.text), status: 200 };
  } catch {
    return { error: 'Body JSON tidak valid.', status: 400 };
  }
}

function checkRateLimit(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const now = Date.now();
  if (rateBuckets.size > MAX_RATE_BUCKETS) {
    for (const [k, v] of rateBuckets.entries()) {
      if (now > v.resetAt) rateBuckets.delete(k);
    }
  }
  const bucket = rateBuckets.get(ip) || { count: 0, resetAt: now + RATE_WINDOW_MS };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + RATE_WINDOW_MS;
  }
  bucket.count += 1;
  rateBuckets.set(ip, bucket);
  return bucket.count <= RATE_LIMIT_MAX;
}

function parseValidIso(value) {
  const str = String(value || '').trim();
  if (!str) return null;
  const ms = Date.parse(str);
  if (!Number.isFinite(ms)) return null;
  return { iso: new Date(ms).toISOString(), ms };
}

async function authenticate(request, env, ctx) {
  const auth = request.headers.get('Authorization') || '';
  const match = auth.match(/^Bearer\s+([a-f0-9]{32,128})$/i);
  if (!match) return null;
  const tokenHash = await sha256Hex(match[1]);
  const row = await env.DB.prepare(
    'SELECT s.user_id, s.expires_at FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND u.deleted_at IS NULL'
  )
    .bind(tokenHash)
    .first();
  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    const cleanup = env.DB.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').bind(tokenHash).run().catch(() => {});
    if (ctx?.waitUntil) ctx.waitUntil(cleanup);
    return null;
  }
  return { userId: row.user_id, tokenHash };
}

async function handleApi(request, env, url, ctx) {
  if (!checkRateLimit(request)) {
    return jsonResponse({ error: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.' }, 429, url);
  }

  // 1. Health check
  if (url.pathname === '/api/health' && request.method === 'GET') {
    const dbReady = Boolean(env.DB);
    return jsonResponse(
      {
        status: 'ok',
        app: 'Ruang Belajar',
        env: env.APP_ENV || 'local',
        d1_bound: dbReady,
        timestamp: new Date().toISOString()
      },
      200,
      url
    );
  }

  if (!env.DB) {
    return jsonResponse({ error: 'Database D1 belum terhubung pada environment ini.' }, 503, url);
  }

  // 2. Pseudonymous Guest Opt-In (UU PDP No. 27/2022)
  if (url.pathname === '/api/auth/guest-opt-in' && request.method === 'POST') {
    const parsed = await parseJsonWithLimit(request, MAX_SMALL_JSON_BYTES);
    if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status, url);
    const body = parsed.data;

    if (body?.consent_accepted !== true) {
      return jsonResponse(
        { error: 'Persetujuan privasi (consent_accepted: true) wajib diberikan sebelum membuat akun sinkronisasi.' },
        400,
        url
      );
    }

    const userId = `usr-${crypto.randomUUID()}`;
    const rawToken = randomHex(24);
    const tokenHash = await sha256Hex(rawToken);
    const nowIso = new Date().toISOString();
    const expiresIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const consentVersion = String(body.consent_version || '2026-12-v1').trim().slice(0, 32) || '2026-12-v1';

    await env.DB.prepare('INSERT INTO users (id, consent_version, created_at) VALUES (?, ?, ?)')
      .bind(userId, consentVersion, nowIso)
      .run();
    await env.DB.prepare('INSERT INTO auth_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(tokenHash, userId, nowIso, expiresIso)
      .run();
    await env.DB.prepare('INSERT INTO audit_logs (id, actor_type, action, target_id, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(`aud-${crypto.randomUUID()}`, 'user', 'opt_in', userId, nowIso)
      .run();

    logJson('info', { event: 'guest_opt_in', user_id: userId, consent_version: consentVersion });
    return jsonResponse(
      {
        user_id: userId,
        token: rawToken,
        expires_at: expiresIso,
        privacy_note: 'Akun bersifat pseudonymous tanpa email, nama lengkap, atau data sensitif.'
      },
      201,
      url
    );
  }

  // 3. Pull synced snapshot
  if (url.pathname === '/api/sync/pull' && request.method === 'GET') {
    const auth = await authenticate(request, env, ctx);
    if (!auth) return jsonResponse({ error: 'Autentikasi diperlukan.' }, 401, url);

    const row = await env.DB.prepare(
      'SELECT schema_version, client_updated_at, server_updated_at, payload_json FROM sync_snapshots WHERE user_id = ?'
    )
      .bind(auth.userId)
      .first();

    if (!row) {
      return jsonResponse({ has_snapshot: false, snapshot: null }, 200, url);
    }
    return jsonResponse(
      {
        has_snapshot: true,
        schema_version: row.schema_version,
        client_updated_at: row.client_updated_at,
        server_updated_at: row.server_updated_at,
        snapshot: JSON.parse(row.payload_json)
      },
      200,
      url
    );
  }

  // 4. Push synced snapshot with validated timestamp conflict check
  if (url.pathname === '/api/sync/push' && request.method === 'POST') {
    const auth = await authenticate(request, env, ctx);
    if (!auth) return jsonResponse({ error: 'Autentikasi diperlukan.' }, 401, url);

    const maxBytes = Number(env.MAX_SYNC_BYTES || DEFAULT_MAX_SYNC_BYTES);
    const parsed = await parseJsonWithLimit(request, maxBytes);
    if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status, url);
    const body = parsed.data;

    const snapshot = body?.snapshot;
    if (
      !snapshot ||
      snapshot.app !== 'RuangBelajar' ||
      !ALLOWED_BACKUP_VERSIONS.has(snapshot.backup_version) ||
      !snapshot.data ||
      typeof snapshot.data !== 'object'
    ) {
      return jsonResponse({ error: 'Skema snapshot tidak valid.' }, 400, url);
    }

    const parsedTs = parseValidIso(body.client_updated_at || snapshot.exported_at || new Date().toISOString());
    if (!parsedTs) {
      return jsonResponse({ error: 'Format client_updated_at harus berupa ISO-8601 yang valid.' }, 400, url);
    }

    const clientUpdatedAt = parsedTs.iso;
    const force = Boolean(body.force);
    const existing = await env.DB.prepare(
      'SELECT client_updated_at, server_updated_at, payload_json FROM sync_snapshots WHERE user_id = ?'
    )
      .bind(auth.userId)
      .first();

    const existingMs = existing ? Date.parse(existing.client_updated_at) : NaN;
    if (existing && !force && Number.isFinite(existingMs) && existingMs > parsedTs.ms) {
      return jsonResponse(
        {
          status: 'conflict_server_newer',
          error: 'Data di server lebih baru daripada perangkat ini. Tarik data server atau kirim ulang dengan force: true.',
          server_client_updated_at: existing.client_updated_at,
          server_updated_at: existing.server_updated_at
        },
        409,
        url
      );
    }

    const serverUpdatedAt = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO sync_snapshots (user_id, schema_version, client_updated_at, server_updated_at, payload_json)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         schema_version = excluded.schema_version,
         client_updated_at = excluded.client_updated_at,
         server_updated_at = excluded.server_updated_at,
         payload_json = excluded.payload_json`
    )
      .bind(auth.userId, snapshot.backup_version, clientUpdatedAt, serverUpdatedAt, JSON.stringify(snapshot))
      .run();

    await env.DB.prepare('INSERT INTO audit_logs (id, actor_type, action, target_id, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(`aud-${crypto.randomUUID()}`, 'user', 'sync_push', auth.userId, serverUpdatedAt)
      .run();

    logJson('info', { event: 'sync_push', user_id: auth.userId, schema_version: snapshot.backup_version, forced: force });
    return jsonResponse(
      {
        status: 'synced',
        server_updated_at: serverUpdatedAt,
        client_updated_at: clientUpdatedAt
      },
      200,
      url
    );
  }

  // 5. Delete account & cloud data (UU PDP Right to Erasure)
  if (url.pathname === '/api/account' && request.method === 'DELETE') {
    const auth = await authenticate(request, env, ctx);
    if (!auth) return jsonResponse({ error: 'Autentikasi diperlukan.' }, 401, url);

    const nowIso = new Date().toISOString();
    await env.DB.prepare('DELETE FROM sync_snapshots WHERE user_id = ?').bind(auth.userId).run();
    await env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ?').bind(auth.userId).run();
    await env.DB.prepare('UPDATE users SET deleted_at = ? WHERE id = ?').bind(nowIso, auth.userId).run();
    await env.DB.prepare('INSERT INTO audit_logs (id, actor_type, action, target_id, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(`aud-${crypto.randomUUID()}`, 'user', 'account_delete', auth.userId, nowIso)
      .run();

    logJson('info', { event: 'account_delete', user_id: auth.userId });
    return jsonResponse({ status: 'deleted', deleted_at: nowIso }, 200, url);
  }

  // 6. Anonymous question error report
  if (url.pathname === '/api/reports/question' && request.method === 'POST') {
    const parsed = await parseJsonWithLimit(request, MAX_SMALL_JSON_BYTES);
    if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status, url);
    const body = parsed.data;

    const qid = String(body?.question_id || '').trim().slice(0, 64);
    const subtestId = String(body?.subtest_id || '').trim().toLowerCase().slice(0, 16);
    const category = String(body?.category || '').trim();
    const note = String(body?.note || '').trim().slice(0, 500);

    if (
      !qid ||
      !/^[a-z0-9_-]+$/i.test(qid) ||
      !ALLOWED_SUBTESTS.has(subtestId) ||
      !ALLOWED_REPORT_CATS.has(category) ||
      note.length < 5
    ) {
      return jsonResponse(
        { error: 'Field question_id, subtest_id, category valid, dan note (>= 5 karakter) wajib diisi.' },
        400,
        url
      );
    }

    const reportId = `rep-${crypto.randomUUID()}`;
    await env.DB.prepare(
      'INSERT INTO error_reports (id, question_id, subtest_id, category, note, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(reportId, qid, subtestId, category, note, 'open', new Date().toISOString())
      .run();

    logJson('info', { event: 'question_report', report_id: reportId, question_id: qid, subtest_id: subtestId, category });
    return jsonResponse({ status: 'received', report_id: reportId }, 201, url);
  }

  return jsonResponse({ error: 'Endpoint API tidak ditemukan.' }, 404, url);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) {
        return await handleApi(request, env, url, ctx);
      }
      if (env.ASSETS) {
        const assetRes = await env.ASSETS.fetch(request);
        return withSecurityHeaders(assetRes, url);
      }
      return jsonResponse({ error: 'Static assets binding tidak tersedia.' }, 404, url);
    } catch (err) {
      logJson('error', {
        event: 'unhandled_exception',
        method: request.method,
        path: url.pathname,
        error: err instanceof Error ? err.message : String(err)
      });
      return jsonResponse({ error: 'Terjadi kesalahan internal server.' }, 500, url);
    }
  }
};
