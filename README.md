# Analisis Kompleksitas Algoritma: Binary Search (Iteratif vs Rekursif) pada Data Harga Saham Harian

Aplikasi web statis sederhana dan interaktif untuk membandingkan efisiensi algoritma **Binary Search Iteratif** dan **Binary Search Rekursif** pada data historis harga saham harian (Yahoo Finance / Kaggle Stock Market Dataset).

## Fitur Utama
1. **Antarmuka 1 Halaman Sederhana:** Langsung menampilkan pengaturan uji, grafik *running time*, dan tabel perbandingan.
2. **Pemilihan Kunci & Metode:** Mendukung pengurutan berdasarkan `Tanggal (Date)` atau `Harga Penutupan (Close)`, serta pilihan metode `Iteratif`, `Rekursif`, atau `Keduanya`.
3. **Variasi Ukuran Input & Skenario Uji:** Mendukung custom ukuran input `N` serta pengujian `Worst Case`, `Average Case`, dan `Best Case` dengan rata-rata otomatis `5.000` pengulangan per titik (dalam mikrodetik `µs`).
4. **Dukungan Upload CSV Nyata:** Bisa langsung mengunggah file CSV dari Kaggle (`jacksoncrow/stock-market-dataset`) atau Yahoo Finance yang memiliki kolom `Date` dan `Close`.
5. **Animasi & Ekspor PNG Poster:** Grafik dan tabel dilengkapi animasi halus saat analisis dijalankan, serta tombol **Unduh PNG** beresolusi tinggi (2x) untuk ditempel ke poster.

## Cara Menjalankan di Lokal
Cukup buka file `index.html` langsung di browser, atau jalankan static server lokal:

```bash
npx serve .
```

Anggota Kelompok 7:
- Yedija Johanan Siregar - 109082500075
- Husni Rizal Sahbana - 109082500042
- Joshua Nathanael - 109082530033 
