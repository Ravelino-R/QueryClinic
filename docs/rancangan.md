# Rancangan Query Clinic (disetujui 2026-12-29)

**Tujuan:** game singkat di browser. Pemain menjadi dokter yang menyembuhkan query SQL yang lambat, di PostgreSQL sungguhan. Proyek ini menunjukkan kemampuan Ravelino di database dan backend.

**Untuk siapa:** perekrut dan engineer yang datang dari portofolio. Orang awam harus paham kenapa query menjadi cepat, dan engineer harus percaya angkanya. (Dugaan, silakan dikoreksi.)

**Gagal kalau:** terasa seperti kursus SQL, "tambah indeks" selalu menjadi jawaban, atau hasilnya tampak dikarang.

**Sudah dipilih Ravelino:** ide memperbaiki query lambat dengan Postgres di browser, tanpa server. Selebihnya usulan yang sudah disetujui, termasuk nama "Query Clinic", yang mengikuti kebiasaan nama Inggris seperti Bug Hunt dan Flash Crowd.

## Pembeda

- [YeSQL](https://tapoueh.org/blog/2026/08/introducing-yesql-practical-postgresql-one-concept-at-a-time/) dan beberapa playground lain sudah memakai Postgres di browser, untuk belajar menulis SQL.
- [PGSimCity](https://github.com/NikolayS/PGSimCity) menggambarkan bagian dalam PostgreSQL sebagai kota 3D.
- Game SQL yang ada, misalnya SQL Murder Mystery, meminta jawaban yang benar, bukan query yang cepat.

Dari pencarian singkat, belum ditemukan game tentang mempercepat query dengan Postgres sungguhan di browser. Pencariannya tidak menyeluruh.

## Inti permainan

1. **Pasien datang.** Sebuah query dari toko online, dengan keluhan dalam bahasa sehari-hari: "Riwayat pesanan lama sekali terbuka."
2. **Rontgen.** Tabel digambar sebagai rak berisi ribuan kotak. Satu kotak adalah satu blok data (8 KB). Kotak yang dibaca query menyala. Pasien sakit menyalakan seluruh rak.
3. **Resep.** Pemain memilih tindakan, lalu bisa menyunting SQL-nya.
4. **Rontgen ulang,** berdampingan dengan yang sebelumnya: dari 3.077 kotak menjadi 12.

**Yang dinilai adalah jumlah blok yang dibaca, bukan milidetik.** Waktu berbeda di tiap perangkat, sedangkan jumlah blok hampir selalu sama. Milidetik tetap ditampilkan sebagai keterangan.

## Pendekatan

| Pilihan | Pertimbangan |
|---|---|
| **Tindakan siap pilih yang menghasilkan SQL dan bisa disunting (usulan)** | Bisa dimainkan orang awam dan di HP, tetapi engineer tetap bebas menulis sendiri. Perlu penjagaan supaya tidak bisa curang. |
| Hanya editor SQL | Paling leluasa, tetapi orang awam langsung buntu dan sulit dipakai di HP. |
| Hanya kartu tindakan, hasilnya ditulis lebih dulu | Ringan dan cepat dibuka, tetapi Postgres-nya tidak sungguhan. Pembedanya hilang. |

## Layar

```
┌ Pasien 1/5  RIWAYAT PESANAN ─────────────────────┐
│ "Pelanggan membuka riwayat, lalu menunggu lama." │
│                                                  │
│  SEBELUM  3.077 blok      SESUDAH  12 blok       │
│  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓       ░░░░░▓░░░░░░░░░░░░     │
│  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓       ░░░░░░░░░░░▓░░░░░░     │
├──────────────────────────────────────────────────┤
│ Resep  [+ Indeks] [- Indeks] [Tulis ulang query] │
│ > create index on pesanan (pelanggan_id)         │
│                               [ Beri resep ▶ ]   │
└──────────────────────────────────────────────────┘
```

Pembuka, lima pasien, lalu rapor dengan istilah teknis untuk tiap pelajaran.

## Lima pasien

Angka di bawah hasil uji di Chrome dengan 200.000 pesanan. Gamenya memakai 100.000 pesanan (diputuskan setelah uji HP), jadi angkanya sekitar setengahnya.

| # | Keluhan | Yang menggoda tetapi keliru | Yang menyembuhkan | Blok dibaca | Pelajaran |
|---|---|---|---|---|---|
| 1 | Riwayat pesanan seorang pelanggan lama terbuka | Tidak ada; ini pemanasan | Indeks pada pelanggan | 3.077 → 12 | Indeks |
| 2 | Penjualan per hari lambat, padahal kolom tanggalnya sudah berindeks | Menambah indeks yang sama lagi | Tulis ulang syaratnya menjadi rentang tanggal | 3.077 → 17 | Kolom yang dibungkus fungsi membuat indeks tidak terpakai |
| 3 | Sepuluh pesanan "menunggu" dengan nilai terbesar | Indeks pada status saja: 1.003 | Indeks gabungan status dan nilai | 3.077 → 13 | Indeks gabungan |
| 4 | Halaman belakang daftar pesanan makin lambat | Menambah indeks; indeksnya sudah ada dan sudah terpakai | Lanjut dari nomor terakhir, bukan melompati baris | 3.264 → 4 | Keyset pagination, pengganti OFFSET |
| 5 | Kasir lambat mencatat pesanan karena ada sepuluh indeks | Menambah indeks, atau membuang semuanya | Buang indeks yang tidak berguna, sisakan tiga | 6.411 → 3.274 saat mencatat 200 pesanan | Tiap indeks punya harga |

Pasien kelima membalik pelajaran sebelumnya. Kalau semua indeks dibuang, pencatatan paling ringan, tetapi tiga query lain kembali membaca seluruh tabel.

Target diberi jarak aman dari angka yang menang dan yang keliru. Semua resep yang memenuhi target diterima, tidak hanya satu jawaban. Lencana "Resep paling ringan" diberikan untuk indeks tambahan yang paling sedikit.

## Supaya jujur

- **Query yang ditulis ulang harus memberi hasil yang sama** dengan aslinya, baris demi baris. Kalau berbeda, pemain diberi tahu.
- **Resep hanya boleh membuat atau membuang indeks,** dan query hanya boleh satu `SELECT`. Menghapus data supaya cepat tidak diterima.
- **Jumlah kotak yang menyala** diambil dari `EXPLAIN (ANALYZE, BUFFERS)`. Letak kotaknya diambil dari alamat baris yang sebenarnya (`ctid`). Blok milik indeks disebut sebagai angka di bawah film.
- Halaman "Cara kerjanya" menjelaskan batasnya: datanya contoh, seluruhnya di memori, dan hanya ada satu pengguna. Di server sungguhan, selisihnya bisa berbeda.

## Teknologi

- React, TypeScript, Vite, Vitest, dan Playwright, dengan susunan folder seperti Flash Crowd.
- [PGlite](https://github.com/electric-sql/pglite) 0.6.4, berisi PostgreSQL 19. Lisensinya Apache-2.0. Berkasnya ikut diterbitkan bersama game, tanpa layanan luar.
- Postgres berjalan di Web Worker supaya layar tidak macet. Query yang terlalu lama dihentikan dengan mematikan worker, lalu datanya dibuat ulang.
- Data dibuat di browser dengan rumus tetap, jadi selalu sama untuk semua pemain.
- Gaya visual dipilih Ravelino dari tiga contoh sebelum layarnya dibuat. Harus berbeda dari Bug Hunt dan Flash Crowd.
- Dua bahasa, bisa dengan sentuhan, tetikus, dan papan tombol. Kemajuan disimpan di browser.
- Terbit di GitHub Pages, repo `QueryClinic`, setelah disetujui Ravelino. Di portofolio menempati petak kosong di pulau yang ada.

## Hasil uji kelayakan

| Yang diukur | Komputer ini | Prosesor diperlambat 4x, 100.000 pesanan |
|---|---|---|
| Ukuran unduhan Postgres | sekitar 5,5 MB | sama |
| Membuka Postgres (tanpa waktu unduh) | 1,2 sampai 1,4 detik | 5,3 detik |
| Membuat data | 0,8 detik | 2,3 detik |
| Memori Postgres | 200 MB | 200 MB |

Dua belas kali statistik tabel dihitung ulang, jumlah bloknya hanya bergeser paling banyak satu.

**Risiko terbesar: HP.** Unduhan dan pembukaannya terasa, dan memori 200 MB belum dicoba di iPhone atau HP murah. Rencananya:

- Pembuka langsung bisa dimainkan memakai rekaman hasil sungguhan, sementara Postgres disiapkan di belakang.
- Langkah pertama pengerjaan adalah halaman uji kecil untuk dicoba di HP Ravelino. Kalau berat, datanya dikecilkan sebelum layar dibuat.
- Kalau Postgres gagal dibuka, pemain melihat penjelasan dan rekaman kelima pasien, bukan layar kosong.

## Pembuktian

- **Tiap pasien adil,** diuji otomatis di Postgres yang sama: keadaan awal gagal, resep yang benar lulus, dan resep yang menggoda gagal.
- **Tidak bisa curang:** query dengan hasil berbeda dan perintah selain indeks ditolak.
- **Kotak yang menyala** jumlahnya sama dengan laporan Postgres.
- **Teks lengkap** dalam dua bahasa.
- **Kelima pasien bisa disembuhkan** di browser, ukuran komputer dan HP, termasuk dengan papan tombol saja.

## Tidak termasuk

Kursus SQL dasar, unggah data sendiri, akun, papan peringkat, database selain PostgreSQL, serta topik kunci (lock), replikasi, dan pengaturan server.

## Diserahkan ke pembuat

Isi kolom tabel, angka target yang tepat, bentuk rak di layar kecil, dan isi teks penjelasan.
