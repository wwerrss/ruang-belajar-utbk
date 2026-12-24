# Kontrak API & Desain Sinkronisasi (Cloudflare Workers + D1)

Seluruh endpoint berada di bawah `/api/*` (`run_worker_first: ["/api/*"]`) dan dijalankan oleh Cloudflare Workers (`workers/src/index.js`) dengan binding D1 `DB` (`ruang-belajar-db`). Konten publik dan fitur belajar inti tidak memerlukan autentikasi.

## 1. Desain Autentikasi (Pseudonymous Opt-In)

- Default pengguna adalah mode **Guest Lokal** (IndexedDB).
- Sinkronisasi cloud bersifat **opt-in**: Worker menerbitkan `user_id` pseudonymous (`usr-<uuid>`) dan bearer token acak (48 hex char).
- Server hanya menyimpan `SHA-256(token)` di `auth_sessions` (kedaluwarsa 30 hari; dibersihkan otomatis saat terdeteksi kedaluwarsa). Tidak ada email, password, nama lengkap, atau NIK.

## 2. Daftar Endpoint

| Method | Path | Auth | Ringkasan |
|---|---|---|---|
| `GET` | `/api/health` | Publik | Status Worker & ketersediaan binding D1. |
| `POST` | `/api/auth/guest-opt-in` | Publik | Membuat akun pseudonymous (wajib `consent_accepted: true`, maks 8 KB). |
| `GET` | `/api/sync/pull` | Bearer | Mengambil snapshot progres terakhir milik `user_id`. |
| `POST` | `/api/sync/push` | Bearer | Mengirim snapshot JSON tervalidasi (streaming limit 512 KB, skema v1–v4, validasi ISO-8601, audit log `sync_push`). |
| `DELETE` | `/api/account` | Bearer | Menghapus snapshot & sesi pengguna, menandai `deleted_at`, mencatat audit log `account_delete`. |
| `POST` | `/api/reports/question` | Publik | Melaporkan kendala soal secara anonim (validasi `subtest_id`, kategori, panjang catatan, maks 8 KB). |

## 3. Resolusi Konflik Sinkronisasi

1. Setiap `push` wajib menyertakan `client_updated_at` berformat ISO-8601 valid (HTTP 400 jika tidak valid).
2. Jika `existing.client_updated_at > incoming.client_updated_at` dan `force !== true`, server mengembalikan **HTTP 409 (`conflict_server_newer`)** tanpa menimpa data server.
3. Klien menawarkan pengguna memilih **Tarik Data Server** atau **Timpa dengan Perangkat Ini** (`force: true`).

## 4. Keamanan & Observability

- Header `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, dan `Strict-Transport-Security` (HTTPS).
- Rate limiting per IP (60 req/menit) dan structured JSON logs + Traces via Cloudflare Observability.
