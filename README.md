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

## Cara Deploy Gratis ke GitHub Pages
1. Buat repository baru di GitHub dan unggah seluruh file (`index.html`, `styles.css`, `app.js`, `README.md`).
2. Buka **Settings → Pages** pada repository tersebut.
3. Pada bagian **Build and deployment**, pilih **Source: Deploy from a branch**, lalu pilih branch `main` dan folder `/ (root)`.
4. Klik **Save** — dalam 1–2 menit link aplikasi GitHub Pages siap dibuka dan dicantumkan di poster (atau dijadikan QR Code).
