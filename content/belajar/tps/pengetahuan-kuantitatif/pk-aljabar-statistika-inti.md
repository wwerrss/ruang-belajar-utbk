+++
title = "Aljabar Linear, Rata-Rata Gabungan, dan Peluang Dasar"
slug = "pk-aljabar-statistika-inti"
weight = 1
[extra]
id = "lesson-pk-01"
subtest_id = "pk"
topic_id = "pk-aljabar-statistika-inti"
version = 1
status = "published"
estimated_minutes = 15
objectives = [
  "Menyelesaikan persamaan linear dan perbandingan tanpa terjebak kesalahan tanda.",
  "Menghitung rata-rata gabungan dengan memperhitungkan banyaknya data (bobot).",
  "Menentukan peluang kejadian sederhana dari ruang sampel diskret."
]
glossary = [
  "Rata-rata gabungan: total seluruh nilai dibagi total seluruh frekuensi, bukan rata-rata dari dua rata-rata.",
  "Ruang sampel: himpunan seluruh hasil yang mungkin terjadi dalam suatu percobaan.",
  "Variabel: simbol (seperti x atau y) yang mewakili nilai yang belum diketahui."
]
+++

## Konsep Inti

**Pengetahuan Kuantitatif (PK)** menguji pemahaman konsep matematika dasar, bukan hafalan rumus panjang. Tiga konsep yang sangat sering diuji:

1. **Rata-rata gabungan:** Jika kelompok A berisi $n_1$ orang dengan rata-rata $\bar{x}_1$ dan kelompok B berisi $n_2$ orang dengan rata-rata $\bar{x}_2$, maka:
   $$\bar{x}_{\text{gab}} = \frac{n_1 \bar{x}_1 + n_2 \bar{x}_2}{n_1 + n_2}$$
2. **Aljabar linear & identitas aljabar:** Sebelum mencari nilai $x$ dan $y$ satu per satu, cek apakah soal hanya menanyakan kombinasi seperti $x + y$, $2x - y$, atau identitas selisih kuadrat $a^2 - b^2 = (a - b)(a + b)$.
3. **Peluang dasar:** $P(A) = \frac{n(A)}{n(S)}$, dengan nilai selalu berada di antara $0$ dan $1$, serta komplemen $P(A') = 1 - P(A)$.

## Contoh Terbimbing (Worked Example)

**Soal:** Rata-rata nilai 12 siswa kelas A adalah 75, sedangkan rata-rata nilai 8 siswa kelas B adalah 85. Berapa rata-rata gabungan keduanya?

1. **Hitung total nilai kelas A:** $12 \times 75 = 900$.
2. **Hitung total nilai kelas B:** $8 \times 85 = 680$.
3. **Jumlahkan total nilai dan total siswa:** Total nilai $= 900 + 680 = 1580$; total siswa $= 12 + 8 = 20$.
4. **Bagi total nilai dengan total siswa:** $1580 \div 20 = 79$.

## Miskonsepsi Umum

> **Jebakan:** Langsung menjumlahkan $75 + 85 = 160$, lalu dibagi 2 menjadi $80$.  
> **Koreksi:** Cara itu hanya benar jika jumlah siswa di kedua kelas sama. Karena kelas A lebih banyak (12 vs 8), rata-rata gabungan tertarik lebih dekat ke 75, yaitu **79**.

## Ringkasan

- Selalu periksa apakah jumlah anggota tiap kelompok sama sebelum merata-ratakan.
- Manfaatkan selisih kuadrat $(a^2 - b^2) = (a-b)(a+b)$ untuk menghindari perkalian desimal panjang.
- Gunakan cek kewajaran (estimasi batas atas dan batas bawah) untuk mengeliminasi opsi yang tidak masuk akal.
