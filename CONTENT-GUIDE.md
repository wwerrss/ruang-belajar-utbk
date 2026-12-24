# Panduan Editorial Konten & Soal (Ruang Belajar v2.0)

## 1. Menambah Soal Baru (4 Format Resmi UTBK-SNBT)

Buat file JSON di `static/data/questions/<subtest_id>/q-<subtest_id>-XXXX.json`.
Subtes yang diizinkan: `pu`, `ppu`, `pbm`, `pk`, `lbi`, `lbe`, `pm`.

Format `type` yang didukung:
1. `single_choice`: Pilihan ganda A–E (termasuk `sub_type`: `kecukupan_data` dan `perbandingan_pq`).
2. `complex_table`: Tabel pernyataan majemuk (`columns`: `["Benar", "Salah"]` atau sejenis, `statements`, `answer_key` map, `explanation.statement_feedback`).
3. `multi_select`: Pilihan ganda kompleks multi-pilih (`answer_key` berupa array >= 2 opsi valid).
4. `short_answer`: Isian singkat numerik/teks (`answer_key` string, opsional `acceptable_answers` array).

Stimulus mendukung teks dengan matematika `$...$` / `$$...$$`, tabel terstruktur (`stimulus.table`), maupun diagram SVG tajam (`stimulus.svg`).

## 2. Menambah Materi (Lesson)

Tambahkan file Markdown + TOML front matter di `content/belajar/<komponen>/<subtes>/<slug>.md` lalu daftarkan topiknya di `data/topics.json`.
Pastikan menulis LaTeX bersih (tanpa karakter kontrol korup `\x08`, `\x0c`, atau tab).

## 3. Validasi Sebelum Terbit

Selalu jalankan validator dan builder sebelum rilis:
```bash
py scripts/validate-content.py
py scripts/build-question-index.py
```
atau klik dua kali `validate-data.bat` di Windows.
