# Ruang Belajar — Persiapan UTBK-SNBT Gratis & Offline-First



**Live App:** https://ruang-belajar-utbk.pages.dev

> **Overview (EN):** Free, offline-first Indonesian UTBK-SNBT learning & CBT exam PWA powered by Cloudflare Workers & D1, featuring 10,000 original Python-verified questions (CC-BY-SA-4.0) and a distraction-free editorial interface. Automated CI validation ensures dataset integrity and offline readiness.

![Ruang Belajar UTBK-SNBT — Home Interface](docs/ruang-belajar-utbk-home.png)

Platform belajar mandiri gratis (PWA Offline-First + Cloudflare Workers & D1) untuk persiapan **UTBK-SNBT** mengacu pada struktur referensi **SNPMB 2026** (7 subtes, 160 soal, 195 menit).

## Fitur Utama

- **10.000 Soal Orisinal `CC-BY-SA-4.0`:**
  - **230 Soal Kurasi Editorial** lintas 7 subtes (`70` Modul Inti + `160` paket lengkap *Tryout Orisinal SNBT #1*), termasuk bacaan otentik `LBI`/`LBE`, *paired passages*, `PPU`, `PBM`, dan diagram SVG.
  - **9.770 Soal Drill Parametrik Terverifikasi Python** (`PU: 3.770`, `PK: 3.000`, `PM: 3.000`) lintas 47 keluarga soal, disimpan dalam **20 shard JSON ringkas** (*lazy-loaded*, hanya `1,38 MB` gzip total / `<82 KB` gzip per shard).
- **14 Materi Konsep** lintas 7 subtes (`PU`, `PPU`, `PBM`, `PK`, `LBI`, `LBE`, `PM`) dengan renderer matematika offline-native (tanpa CDN eksternal).
- **4 Format Soal Resmi UTBK-SNBT:** Pilihan Ganda (termasuk Kecukupan Data & P vs Q), Tabel Benar/Salah Kompleks, Multi-Pilih, dan Isian Singkat — lengkap dengan petunjuk bertingkat, langkah penyelesaian, dan analisis opsi.
- **Latihan Adaptif & Peta Soal:** filter paket/shard, subtes, format soal, tingkat kesulitan, urutan cerdas, dan navigasi lompat nomor soal.
- **Tryout *Blocking Time* 160 Soal (195 Menit):** mengunci blok subtes otomatis saat waktu habis, dilengkapi *review* berhalaman (ringan di mobile), analisis kecepatan per soal, dan ekspor Cetak/PDF.
- **CBT Toolkit & Lab Interaktif (`#/lab`):** papan coretan digital, coret opsi eliminasi, sorot teks bacaan, pintasan keyboard (`A–E`, `←`/`→`, `H`, `Enter`, `S`, `R`), simulator logika, timbangan rata-rata berbobot, deteksi kalimat efektif, 21 flashcard, dan timer Pomodoro.
- **Rasionalisasi PTN (`#/ptn`):** kalkulator keketatan `(Daya Tampung / Peminat) × 100%` dan simulator strategi Pilihan 1–2.
- **Offline-First & Privasi (UU PDP):** progres disimpan lokal di IndexedDB dengan backup/restore JSON, paket offline per subtes, serta sinkronisasi cloud opt-in berbasis akun pseudonymous (Cloudflare D1).

## Menjalankan Secara Lokal

### Python (Paling Cepat)
```bash
py -m http.server 8000
```
Atau klik dua kali `run-local.bat` di Windows, lalu buka `http://localhost:8000`.

### Validasi, Build & Test
```bash
npm run check
```
Perintah terpisah:
- `npm run validate` — validasi skema materi & soal (`scripts/validate-content.py`).
- `npm run build` — build indeks JSON kurasi, 7 paket offline, dan direktori produksi bersih `./dist` (termasuk shard drill).
- `py scripts/generate-parametric-bank.py` — bangun ulang 9.770 soal drill terverifikasi secara deterministik.
- `npm run test:content` — uji validasi Python.
- `npm test` — uji unit JavaScript (Learning Engine, Tryout Engine, Offline Pack Manager, Worker API).

## Deploy ke Cloudflare Pages + Functions + D1

Aplikasi dideploy dari direktori `./dist` (hanya aset runtime bersih, tanpa file skrip/test/source) dengan Pages Function `functions/api/[[path]].js` yang meneruskan `/api/*` ke `workers/src/index.js` + D1 (`ruang-belajar-db`).

```bash
npm run db:migrate:remote
npm run deploy
```

## Lisensi & Atribusi

- **Kode aplikasi** (UI, engine, skrip build, Cloudflare Worker): [MIT License](LICENSE).
- **Konten edukatif:** seluruh **10.000 soal** (230 soal kurasi orisinal + 9.770 soal drill parametrik terverifikasi) berlisensi **`CC-BY-SA-4.0`**, 100% bebas materi pihak ketiga. Struktur ujian mengacu pada [SNPMB](https://snpmb.id/fr/); estimasi skor simulasi bukan skor IRT resmi SNPMB.
