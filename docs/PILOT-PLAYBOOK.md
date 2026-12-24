# Panduan Pilot Terbatas (R7 — Ruang Belajar)

Dokumen ini memandu pelaksanaan uji coba terbatas bersama **10–30 siswa SMA/MA/SMK atau alumni** dan **2–5 pendidik/penelaah soal** sebelum rilis publik (R8).

## 1. Tujuan Pilot
1. Memastikan alur utama (Beranda → Diagnostik → Materi → Latihan + Hint + Pembahasan → Mistake Notebook → Offline Pack → Tryout) berjalan mulus di perangkat Android kelas bawah dan desktop.
2. Menguji kejelasan bahasa materi, petunjuk bertingkat, dan pembahasan pada 35 soal awal (5 per subtes).
3. Menemukan bug kritis pada penyimpanan lokal (IndexedDB), timer tryout saat reload, dan mode offline.

## 2. Skenario Uji Wajib (Perangkat Nyata)
1. **Lebar layar kecil (320 px / 360 px / 390 px):** tidak ada elemen terpotong atau overflow horizontal; tombol sentuh minimal 44 × 44 px.
2. **Alur belajar inti tanpa akun:** buka Beranda → pilih 1 subtes → baca materi → tandai selesai → kerjakan 5 soal → buka hint bertingkat → periksa jawaban.
3. **Reload recovery:** di tengah sesi latihan dan di tengah Tryout, muat ulang browser; pastikan jawaban tetap ada dan timer Tryout **tidak reset**.
4. **Mode Offline:** buka menu **Offline** → unduh minimal 2 paket subtes → matikan jaringan / aktifkan Airplane Mode → pastikan materi dan latihan tetap bisa diselesaikan.
5. **Backup & Restore:** ekspor JSON dari menu Pengaturan → reset data lokal (2 langkah) → impor kembali JSON → pastikan seluruh progres pulih.
6. **Review Pendidik:** minta 2 pendidik memeriksa kunci jawaban, langkah pembahasan, dan distraktor pada `static/data/questions/` menggunakan tombol **Laporkan Error Soal** atau lembar review editorial.

## 3. Prinsip Privasi Selama Pilot
- Jangan meminta nama lengkap, NISN, atau data sensitif siswa di dalam aplikasi.
- Kumpulkan umpan balik secara anonim (kode peserta mis. `P01`, jenis perangkat, browser, catatan temuan).

## 4. Kriteria Lulus Gate R7 → R8 (Public Release)
- [ ] Seluruh bug kritis (crash, kehilangan jawaban saat reload, timer reset, gagal offline) selesai diperbaiki.
- [ ] Seluruh laporan kesalahan kunci atau soal ambigu telah ditindaklanjuti dan lulus `scripts/validate-content.py`.
- [ ] Skor Lighthouse mobile pada Beranda & halaman Materi memenuhi target PRD (LCP ≤ 2,5 dtk, INP ≤ 200 mdtk, CLS ≤ 0,1, Aksesibilitas ≥ 90).
