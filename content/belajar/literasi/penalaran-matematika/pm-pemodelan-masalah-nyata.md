+++
title = "Pemodelan Tarif, Kapasitas, dan Optimasi Sehari-hari"
slug = "pm-pemodelan-masalah-nyata"
weight = 1
[extra]
id = "lesson-pm-01"
subtest_id = "pm"
topic_id = "pm-pemodelan-masalah-nyata"
version = 1
status = "published"
estimated_minutes = 15
objectives = [
  "Menerjemahkan aturan tarif bertingkat atau biaya tetap + variabel ke dalam persamaan.",
  "Memperhatikan syarat konteks nyata seperti pembulatan ke atas untuk kapasitas atau jam parkir.",
  "Membandingkan dua skenario biaya atau waktu secara sistematis untuk mengambil keputusan."
]
glossary = [
  "Biaya tetap: biaya awal yang tidak bergantung pada jumlah unit tambahan.",
  "Biaya variabel: biaya yang bertambah sesuai jumlah jam, kilometer, atau barang.",
  "Pembulatan konteks: penyesuaian hasil hitung dengan kenyataan (mis. 3,2 bus berarti perlu 4 bus)."
]
+++

## Konsep Inti

**Penalaran Matematika (PM)** menilai kemampuanmu mengubah cerita kehidupan sehari-hari menjadi perhitungan yang masuk akal. Langkah standarnya ada empat:
1. **Tandai angka dan aturan main:** Pisahkan biaya awal (tetap) dari tarif tambahan (variabel).
2. **Cek satuan & syarat pembulatan:** Apakah *"sebagian jam dihitung 1 jam penuh"*? Apakah kapasitas kendaraan harus dibulatkan ke atas?
3. **Hitung dengan rapi:** Tuliskan model sebelum menghitung agar tidak ada langkah terlewat.
4. **Tafsirkan kembali ke pertanyaan:** Pastikan angka akhir menjawab persis apa yang diminta (misalnya *selisih biaya*, bukan *total biaya*).

## Contoh Terbimbing (Worked Example)

**Kasus:** Tarif parkir mobil di sebuah stasiun adalah Rp5.000 untuk 2 jam pertama dan Rp2.000 untuk setiap jam berikutnya (kelebihan menit dihitung 1 jam penuh). Jika seorang penumpang parkir selama 4 jam 20 menit, berapa total biaya parkirnya?

1. **Terapkan aturan pembulatan waktu:** 4 jam 20 menit dibulatkan ke atas menjadi **5 jam**.
2. **Pisahkan 2 jam pertama dan jam tambahan:** 2 jam pertama = Rp5.000; sisa jam tambahan = $5 - 2 = 3$ jam.
3. **Hitung biaya jam tambahan:** $3 \times \text{Rp2.000} = \text{Rp6.000}$.
4. **Jumlahkan:** $\text{Rp5.000} + \text{Rp6.000} = \text{Rp11.000}$.

## Miskonsepsi Umum

> **Jebakan:** Mengalikan seluruh 5 jam dengan Rp2.000 lalu menambah Rp5.000 (menghitung 2 jam pertama dua kali).  
> **Koreksi:** Selalu kurangi durasi awal dari total durasi sebelum mengalikan tarif tambahan.

## Ringkasan

- Buat pemisahan jelas: **bagian awal** vs **bagian tambahan**.
- Periksa kembali syarat pembulatan dan apakah soal menanyakan total, sisa, atau selisih.
