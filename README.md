# Query Clinic

**Main:** <https://ravelino-r.github.io/QueryClinic/>

Game singkat tentang query SQL yang lambat. Anda menjadi dokternya: lihat rontgen query, beri resep, lalu foto ulang. Ada lima pasien, dan tiap pasien sakit karena sebab yang berbeda.

Resepnya dijalankan di PostgreSQL 19 sungguhan, di dalam browser lewat [PGlite](https://github.com/electric-sql/pglite). Tidak ada server. Dibuat dengan React dan TypeScript, dan tersedia dalam bahasa Indonesia dan Inggris.

![Dua film rontgen di kotak lampu. Di kiri, 1.539 blok menyala semua. Di kanan, setelah diberi indeks, hanya 5 kotak yang menyala](docs/gambar/banding.jpg)

Satu kotak adalah satu blok tabel (8 KB), dan yang menyala dibaca oleh query. Filmnya bisa dilihat dengan kaca pembesar. Pilihan resep menghasilkan SQL yang bisa disunting, jadi Anda juga boleh menulis resep sendiri.

## Menambah indeks tidak selalu menyembuhkan

Angka di bawah adalah jumlah blok yang dibaca. Empat pasien pertama sembuh kalau membaca paling banyak 60 blok.

| Pasien | Awal | Resep yang menggoda | Resep yang tepat |
|---|---|---|---|
| Riwayat pesanan | 1.539 | indeks pada status: 1.539 | indeks pada pelanggan: 7 |
| Penjualan harian | 1.539 | indeks tanggal sekali lagi: 1.539 | syarat ditulis sebagai rentang waktu: 16 |
| Sepuluh pesanan terbesar | 1.539 | dua indeks terpisah: 1.988 | satu indeks gabungan: 13 |
| Halaman belakang | 1.632 | indeks pada id: 1.632 | lanjut dari id terakhir, tanpa OFFSET: 3 |
| Kasir dengan sepuluh indeks | 6.009 | buang semua indeks: 1.201, tetapi tiga query lain menjadi 1.539 | sisakan tiga indeks: 2.601, dan query lain tetap cepat |

![Rapor berisi film kelima pasien setelah sembuh, dengan istilah teknis untuk tiap pelajaran](docs/gambar/rapor.jpg)

## Cara kerjanya

- **Yang dinilai jumlah blok, bukan milidetik.** Waktu berbeda di tiap perangkat, sedangkan jumlah blok hampir selalu sama. Angkanya dari `EXPLAIN (ANALYZE, BUFFERS)`.
- **Letak kotaknya sungguhan.** Syarat di rencana Postgres dijalankan lagi untuk mencari alamat baris (`ctid`) yang dibaca ([`berobat.ts`](src/db/berobat.ts)). Kalau letaknya tidak bisa dipastikan, film hanya menunjukkan jumlah.
- **Query yang ditulis ulang harus memberi hasil yang sama,** di toko ini dan di toko kembaran yang isinya berbeda. Jawaban yang ditulis langsung akan ketahuan.
- **Setiap percobaan dibatalkan** dengan `ROLLBACK`, jadi pasien kembali seperti semula.
- **Postgres berjalan di Web Worker.** Query yang lebih dari 15 detik dihentikan dengan mematikan worker, lalu databasenya disiapkan lagi ([`klinik.ts`](src/db/klinik.ts)).

Datanya contoh: 100.000 pesanan yang dibuat dengan rumus tetap, seluruhnya di memori, dengan satu pemakai. Di server sungguhan selisihnya bisa berbeda. Unduhan Postgres sekitar 5,7 MB, dan memorinya sekitar 200 MB.

## Yang diuji

- **Tiap pasien adil.** Di Postgres yang sama dengan permainan, keadaan awal gagal, semua resep yang benar lulus, dan semua resep yang menggoda gagal. Putusannya tetap sama setelah statistik tabel dihitung ulang sepuluh kali ([`ujiPasien.ts`](src/pasien/uji/ujiPasien.ts)).
- **Kotak yang menyala** di layar dihitung dari pikselnya, dan jumlahnya sama dengan laporan Postgres ([`alur.spec.ts`](uji/alur.spec.ts)).
- **Perintah selain indeks dan query dengan hasil berbeda ditolak.**
- **Kelima pasien bisa disembuhkan** di browser, di ukuran komputer dan HP. Satu pasien juga disembuhkan dengan papan tombol saja.
- **Kalau Postgres gagal diunduh,** pemain melihat rekaman kelima pasien dan bisa mencoba lagi.

## Menjalankan di komputer

Memerlukan Node 26.

```sh
npm install
npm run dev          # buka alamat yang tampil
npm test             # pengukuran, pasien, kemajuan, dan teks
npx playwright test  # alur di browser, memakai Chrome yang terpasang
```

Rancangan dan rencana kerjanya ada di [`docs/`](docs/).

Kemajuan hanya tersimpan di browser, dan tidak ada data yang dikirim. Lisensi PostgreSQL, PGlite, React, dan huruf yang dipakai ikut diterbitkan di `lisensi.txt`.
