+++
title = "Geometri Datar, Kecukupan Data (1)(2), dan P vs Q"
slug = "pk-geometri-kecukupan-data"
weight = 2
[extra]
id = "lesson-pk-02"
subtest_id = "pk"
topic_id = "pk-geometri-kecukupan-data"
version = 1
status = "published"
estimated_minutes = 16
objectives = [
  "Menerapkan algoritma uji Pernyataan (1) dan (2) secara terpisah lalu gabungan tanpa terjebak bias.",
  "Membandingkan kuantitas P dan Q menggunakan uji bilangan positif, nol, negatif, dan pecahan.",
  "Menyelesaikan persoalan sudut garis sejajar, segitiga, dan luas bangun datar gabungan."
]
glossary = [
  "Kecukupan data: syarat bahwa suatu pernyataan menghasilkan tepat satu jawaban pasti (tunggal) bagi pertanyaan.",
  "Kuantitas P vs Q: tipe soal yang meminta membandingkan dua nilai, termasuk opsi informasi tidak cukup.",
  "Sudut berpelurus: dua sudut yang jumlah besarnya tepat 180 derajat."
]
+++

## Konsep Inti

Dua format khas **Pengetahuan Kuantitatif (PK)** yang sering menjebak peserta UTBK adalah **Kecukupan Data** dan **Perbandingan Kuantitas $P$ dan $Q$**.

1. **Algoritma Kecukupan Data (Pernyataan 1 & 2):**
   - **Langkah 1:** Uji Pernyataan **(1) SAJA** (lupakan pernyataan 2 sementara!). Apakah menghasilkan **satu nilai/jawaban pasti**?
   - **Langkah 2:** Uji Pernyataan **(2) SAJA** (lupakan pernyataan 1!).
   - **Langkah 3:** Jika salah satu atau keduanya cukup, pilih opsi A, B, atau D. Hanya jika keduanya gagal secara mandiri, baru gabungkan **(1) dan (2) bersama-sama** untuk menentukan opsi C atau E.
   - **Aturan emas:** Untuk pertanyaan *"Apakah $x > 0$?"*, jawaban pasti *"Tidak ($x$ pasti $\le 0$)"* juga dianggap **CUKUP**! Yang tidak cukup adalah jika kadang *Ya*, kadang *Tidak*.
2. **Strategi $P$ vs $Q$:** Jangan hanya menguji $x = 2$! Selalu uji kasus ekstrem: bilangan negatif ($-2$), nol ($0$), pecahan di antara $0$ dan $1$ ($\frac{1}{2}$), serta bilangan besar ($10$). Jika hasil perbandingan berubah antar kasus uji, maka jawabannya adalah **informasi tidak cukup memutuskan**.

## Contoh Terbimbing (Worked Example)

**Pertanyaan:** Berapakah nilai $x - y$?  
**Pernyataan (1):** $x + y = 10$  
**Pernyataan (2):** $2x - 2y = 14$

1. **Uji (1) saja:** $x + y = 10$ bisa menghasilkan $x=6, y=4$ ($x-y=2$) atau $x=8, y=2$ ($x-y=6$). Tidak tunggal $\rightarrow$ **(1) tidak cukup**.
2. **Uji (2) saja:** $2x - 2y = 14 \rightarrow 2(x - y) = 14 \rightarrow x - y = 7$. Tunggal! $\rightarrow$ **(2) SAJA cukup**.
3. **Kesimpulan:** Opsi **(B)** — Pernyataan (2) SAJA cukup untuk menjawab pertanyaan, tetapi pernyataan (1) SAJA tidak cukup.

## Miskonsepsi Umum

> **Jebakan:** Mengira dua variabel ($x$ dan $y$) selalu butuh dua persamaan untuk mengetahui nilai ekspresi seperti $x - y$.  
> **Koreksi:** Kadang satu persamaan sudah langsung memberi nilai kombinasi yang ditanyakan ($2x - 2y = 14 \Rightarrow x - y = 7$).

## Ringkasan

- Jangan pernah mencampur informasi Pernyataan (1) saat sedang menguji Pernyataan (2) secara mandiri.
- Untuk $P$ vs $Q$, wajib uji minimal 3 kelas angka: negatif, pecahan ($0 < x < 1$), dan bulat positif.
- Pada geometri datar, ingat jumlah sudut segitiga $= 180^\circ$, garis lurus $= 180^\circ$, dan teorema Pythagoras $(3,4,5)$, $(5,12,13)$, $(8,15,17)$.
