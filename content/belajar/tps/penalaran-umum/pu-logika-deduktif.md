+++
title = "Silogisme, Syarat Perlu-Cukup, dan Pola Data"
slug = "pu-logika-deduktif"
weight = 1
[extra]
id = "lesson-pu-01"
subtest_id = "pu"
topic_id = "pu-logika-deduktif"
version = 1
status = "published"
estimated_minutes = 12
objectives = [
  "Membedakan simpulan deduktif yang pasti sah dari pernyataan yang hanya mungkin benar.",
  "Menggunakan kontraposisi untuk memeriksa ekuivalensi pernyataan 'Jika P, maka Q'.",
  "Mengenali pola bertingkat (selisih tingkat kedua) pada deret bilangan sederhana."
]
glossary = [
  "Premis: pernyataan dasar yang dianggap benar sebagai pijakan penarikan simpulan.",
  "Kontraposisi: bentuk ekuivalen dari 'Jika P maka Q', yaitu 'Jika bukan Q maka bukan P'.",
  "Penalaran induktif: penarikan pola umum dari beberapa contoh atau data khusus."
]
+++

## Konsep Inti

Dalam **Penalaran Umum (PU)**, kesalahan paling sering terjadi bukan karena soal sulit, melainkan karena pembaca menambahkan asumsi di luar premis. Ingat aturan emas logika deduktif: **hanya simpulkan apa yang dijamin pasti benar oleh premis**.

Untuk pernyataan bersyarat **"Jika $P$, maka $Q$"** ($P \rightarrow Q$):
- Pernyataan yang **pasti ekuivalen** adalah **kontraposisinya**: *"Jika bukan $Q$, maka bukan $P$"* ($\neg Q \rightarrow \neg P$).
- Pernyataan yang **belum tentu benar** adalah konvers (*"Jika $Q$, maka $P$"*) dan invers (*"Jika bukan $P$, maka bukan $Q$"*).

Untuk **pola data atau deret bilangan**, selalu periksa secara berurutan: (1) selisih tetap, (2) selisih bertingkat, (3) rasio perkalian, lalu (4) pola loncat dua larik.

## Contoh Terbimbing (Worked Example)

**Premis 1:** Semua peserta yang lolos tahap wawancara wajib mengikuti pembekalan daring.  
**Premis 2:** Raka tidak mengikuti pembekalan daring.

1. **Ubah Premis 1 ke bentuk syarat:** Jika lolos tahap wawancara ($P$), maka wajib mengikuti pembekalan daring ($Q$).
2. **Cocokkan Premis 2:** Raka tidak mengikuti pembekalan daring ($\neg Q$).
3. **Terapkan kontraposisi ($\neg Q \rightarrow \neg P$):** Karena $\neg Q$ terjadi, maka $\neg P$ pasti terjadi.
4. **Simpulan sah:** Raka tidak lolos tahap wawancara.

## Miskonsepsi Umum

> **Jebakan:** "Raka mengikuti pembekalan daring, berarti Raka pasti lolos tahap wawancara."  
> **Koreksi:** Salah. Premis tidak menyatakan bahwa *hanya* peserta lolos wawancara yang boleh ikut pembekalan. Bisa saja panitia atau peserta jalur lain juga mengikutinya.

## Ringkasan

- Uji setiap opsi dengan bertanya: *"Apakah opsi ini masih bisa salah sementara semua premis benar?"* Jika ya, eliminasi.
- Hafalkan satu pasangan pasti benar: $P \rightarrow Q$ selalu setara dengan $\neg Q \rightarrow \neg P$.
- Pada deret bilangan, tulis selisih antarangka di bawahnya sebelum menebak rumus rumit.
