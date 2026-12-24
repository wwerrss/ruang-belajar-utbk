+++
title = "Geometri Terapan, Peluang Kontekstual, dan Grafik"
slug = "pm-geometri-peluang-grafik"
weight = 2
[extra]
id = "lesson-pm-02"
subtest_id = "pm"
topic_id = "pm-geometri-peluang-grafik"
version = 1
status = "published"
estimated_minutes = 16
objectives = [
  "Menghitung luas, keliling, dan volume pada konteks nyata seperti ubin lantai, tangki air, dan kemasan.",
  "Menentukan laju gabungan, waktu berpapasan, dan peluang praktis dalam situasi sehari-hari.",
  "Membaca nilai, gradien perubahan, dan simpulan akurat dari tabel atau grafik tren."
]
glossary = [
  "Laju kerja gabungan: jumlah laju masing-masing satuan (1/t1 + 1/t2 = 1/t_gab), bukan rata-rata waktunya.",
  "Konversi satuan: menyamakan satuan panjang/volume sebelum menghitung (mis. 1 m = 100 cm, 1 liter = 1.000 cm^3).",
  "Pembulatan bahan: kebutuhan kotak ubin atau cat yang bersisa desimal harus dibulatkan ke atas agar mencukupi."
]
+++

## Konsep Inti

Soal **Penalaran Matematika (PM)** sering memadukan cerita kehidupan nyata dengan **geometri ruang/datar, laju kerja/kecepatan, peluang, dan pembacaan grafik**. Kunci suksesnya adalah ketelitian satuan dan pemodelan yang jernih.

1. **Geometri Terapan & Satuan:**
   - Selalu samakan satuan di langkah pertama! Ingat $1\text{ m}^2 = 10.000\text{ cm}^2$ dan $1\text{ liter} = 1\text{ dm}^3 = 1.000\text{ cm}^3$.
   - Jika memasang keramik/ubin tanpa pemotongan atau menghitung dus pembungkus, periksa apakah ukuran sisi ruangan habis dibagi sisi ubin, atau apakah hasil perlu dibulatkan ke atas.
2. **Laju Kerja & Pengisian Pipa:** Jika Pompa A mengisi kolam dalam $a$ jam dan Pompa B dalam $b$ jam, dalam 1 jam keduanya mengisi $\frac{1}{a} + \frac{1}{b}$ bagian kolam. Jangan pernah merata-ratakan $\frac{a+b}{2}$!
3. **Membaca Grafik & Tabel:** Cek judul sumbu $X$ dan $Y$ beserta satuannya (apakah dalam *ribuan*, *persen*, atau *kumulatif*?).

## Contoh Terbimbing (Worked Example)

**Kasus:** Lantai kamar berukuran $4\text{ m} \times 3\text{ m}$ akan dipasangi keramik persegi berukuran $40\text{ cm} \times 40\text{ cm}$. Satu kardus berisi 6 keping keramik. Berapa kardus minimal yang harus dibeli?

1. **Ubah ke cm:** Panjang $= 400\text{ cm}$, lebar $= 300\text{ cm}$.
2. **Hitung luas lantai dan luas 1 keramik:** Luas lantai $= 400 \times 300 = 120.000\text{ cm}^2$; luas 1 keramik $= 40 \times 40 = 1.600\text{ cm}^2$.
3. **Banyak keramik:** $120.000 \div 1.600 = 75$ keping (cek ukuran: lebar $300 \div 40 = 7{,}5$ keping sehingga tetap muat bila potongan sisa dipakai ulang; jika tanpa potong, perlu dicek baris/kolom).
4. **Hitung jumlah kardus:** $75 \div 6 = 12{,}5 \rightarrow$ dibulatkan ke atas menjadi **13 kardus**.

## Miskonsepsi Umum

> **Jebakan:** Membulatkan $12{,}5$ kardus ke bawah menjadi $12$ kardus atau lupa mengonversi meter ke sentimeter.  
> **Koreksi:** Membeli 12 kardus ($72$ keping) akan membuat lantai kurang 3 keping keramik, sehingga wajib beli **13 kardus**.

## Ringkasan

- Konversi satuan (`m` $\leftrightarrow$ `cm`, `liter` $\leftrightarrow$ `cm^3`) di awal sebelum mengalikan apa pun.
- Untuk laju gabungan, jumlahkan **kecepatannya** ($\frac{1}{t_1} + \frac{1}{t_2}$), bukan waktunya.
- Cek pembulatan ke atas untuk pembelian kemasan, kendaraan, atau bahan bangunan.
