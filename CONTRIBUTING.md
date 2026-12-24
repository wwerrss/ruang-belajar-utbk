# Panduan Kontribusi — Ruang Belajar

Terima kasih sudah ikut berkontribusi untuk pendidikan gratis Indonesia.

## Menjalankan Pemeriksaan Wajib

Sebelum membuat Pull Request, pastikan semua pemeriksaan lulus:

```bash
npm run check
```

Perintah tersebut menjalankan:
1. `py scripts/validate-content.py` — validasi skema materi & soal.
2. `py scripts/build-question-index.py` — build indeks JSON & 7 paket offline terkompresi.
3. `py scripts/build-dist.py` — build direktori produksi bersih `./dist`.
4. `py -m unittest discover -s tests/content -v` — uji validasi konten.
5. `npm test` — uji unit `engine.js`, `tryout-engine.js`, `pack-manager.js`, dan Worker API.

## Lisensi & Atribusi Konten

- **Kode aplikasi** berlisensi **MIT**.
- **Soal & materi kontribusi baru** harus orisinal atau memiliki izin distribusi ulang yang jelas, serta mencantumkan field `source` dan `license` (direkomendasikan `CC-BY-SA-4.0`). Jangan menghapus atribusi atau memasukkan soal berhak cipta pihak ketiga tanpa izin.

## Alur Kontribusi

1. Buat branch fitur dari `main`.
2. Tambahkan perubahan (kode, materi, atau soal sesuai [CONTENT-GUIDE.md](CONTENT-GUIDE.md)).
3. Jalankan `npm run check` hingga 0 error.
4. Ajukan Pull Request dengan ringkasan perubahan yang singkat dan jelas.
