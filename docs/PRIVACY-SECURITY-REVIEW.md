# Checklist Review Privasi & Keamanan (R6 Gate)

Mengacu pada **Bab 14 PRD v1.0** dan **UU Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)**.

## 1. Minimisasi Data
- [x] Mode belajar inti (materi, latihan, diagnostik, Mistake Notebook, offline pack, tryout) berjalan 100% tanpa akun.
- [x] Skema D1 (`0001_init.sql`) tidak memiliki kolom nama lengkap, NIK, tanggal lahir, alamat, nomor telepon, atau lokasi presisi.
- [x] Akun sinkronisasi menggunakan `user_id` pseudonymous (`usr-<uuid>`).

## 2. Persetujuan & Hak Subjek Data
- [x] Endpoint `/api/auth/guest-opt-in` menolak permintaan tanpa `consent_accepted: true` dan mencatat `consent_version`.
- [x] Endpoint `DELETE /api/account` menyediakan penghapusan data sinkronisasi dan pencabutan seluruh sesi secara langsung.
- [x] Sebelum membuka fitur akun ber-email atau komunitas bagi pengguna di bawah umur, wajib menambahkan alur persetujuan anak & wali sesuai hukum yang berlaku.

## 3. Keamanan Teknis
- [x] Token sesi di-hash dengan `SHA-256` sebelum disimpan ke D1.
- [x] Semua respons API dan static assets dilengkapi header `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, dan `Permissions-Policy`.
- [x] Validasi ukuran payload (`<= 512 KB`), validasi skema JSON, dan rate limiting dasar per IP aktif di Worker.
- [x] Tidak ada API key atau secret yang disimpan di repository atau file statis.
