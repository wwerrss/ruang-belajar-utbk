-- Migration 0001: Skema awal D1 Ruang Belajar (R6 Cloud Readiness)
-- Prinsip: Minimisasi data (UU PDP No. 27/2022). Tidak menyimpan nama lengkap, NIK, tanggal lahir, atau alamat.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,              -- Pseudonymous UUID v4
  consent_version TEXT NOT NULL,    -- Versi persetujuan privasi yang disetujui
  created_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY,      -- SHA-256 hex dari bearer token (token mentah tidak pernah disimpan)
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sync_snapshots (
  user_id TEXT PRIMARY KEY,
  schema_version INTEGER NOT NULL,
  client_updated_at TEXT NOT NULL,
  server_updated_at TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS error_reports (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL,
  subtest_id TEXT NOT NULL,
  category TEXT NOT NULL,
  note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_type TEXT NOT NULL,         -- 'user' | 'system'
  action TEXT NOT NULL,             -- 'opt_in' | 'sync_push' | 'account_delete'
  target_id TEXT NOT NULL,          -- Pseudonymous ID
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_error_reports_question ON error_reports(question_id);
