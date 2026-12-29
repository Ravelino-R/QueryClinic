# Rencana Kerja Query Clinic

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Game browser tempat pemain menyembuhkan lima query lambat di PostgreSQL sungguhan, dinilai dari jumlah blok yang dibaca.

**Architecture:** PGlite berjalan di Web Worker. `Klinik` adalah satu-satunya pintu dari layar ke worker. Pengukuran, pemeriksaan resep, dan pasien adalah modul tanpa React yang menerima `PGlite`, jadi modul yang sama diuji di Node.

**Tech Stack:** React 19, TypeScript 7, Vite 8, Vitest 5, Playwright, PGlite 0.6.4 (dikunci persis, karena jumlah blok bergantung pada versi Postgres).

**Spec:** `docs/rancangan.md`

## Global Constraints

- Akar repo adalah `QueryClinic/`. `base` Vite: `/QueryClinic/`. Email commit memakai noreply GitHub.
- Node: awali perintah dengan `fnm exec --using=default`, dan pakai `npm.cmd` atau `npx.cmd`.
- Nama fungsi, file, dan tes berbahasa Indonesia. Semua teks layar ada dalam bahasa Indonesia dan Inggris.
- Lulus dan gagal hanya memakai jumlah blok, tidak pernah milidetik. Batas target berjarak paling sedikit dua kali dari angka yang menang dan yang keliru, kecuali pasien 5.
- Tidak ada permintaan ke layanan luar. Berkas Postgres diterbitkan bersama game.
- Bekerja mulai lebar 360 px, bisa dengan papan tombol, dan menghormati `prefers-reduced-motion`.
- Membuat repo GitHub, menerbitkan, dan mengubah portofolio dilakukan setelah Ravelino setuju.

## Review Focus

1. Query pemain tidak pernah selesai (misalnya `generate_series` raksasa): dihentikan, data dibuat ulang, dan pemain bisa mencoba lagi (Tugas 2).
2. SQL dengan beberapa perintah, komentar, atau CTE yang menulis (`with x as (delete ...) select`): ditolak tanpa mengubah data (Tugas 2).
3. Unduhan Postgres putus di tengah jalan: ada pesan dan tombol coba lagi (Tugas 1).
4. "Beri resep" ditekan dua kali cepat: hanya satu pengukuran (Tugas 5).
5. Simpanan rusak atau dari versi lama: mulai dari awal tanpa layar kosong (Tugas 4).

---

### Tugas 1: Postgres di browser dan halaman uji HP

**Files:** Create konfigurasi proyek, `src/db/{muat,data,pekerja}.ts`, `alat/kemas.mjs`, `alat/uji-hp.mjs`, `uji-hp.html`, `src/uji-hp.ts`.

**Produces:** `muat(kabar: (persen: number) => void): Promise<PGlite>`; `isiData(db: PGlite, pesanan: number): Promise<void>`.

- [x] Unduhan dikemas gzip sendiri dan dibuka di browser, supaya ukurannya tidak bergantung pada pengaturan server.
- [x] Halaman uji mengukur unduhan, pembukaan, pembuatan data, kelima kasus, dan memori. Tiap tahap dilaporkan ke komputer, jadi terlihat di mana HP berhenti kalau tab-nya mati.
- [x] Ravelino mencobanya di HP (Android, Chrome): 200.000 pesanan siap dalam 9 detik dan jumlah bloknya sama dengan di komputer. **Keputusan: 100.000 pesanan,** supaya HP yang lebih lemah aman dan kotaknya cukup besar di layar kecil. iPhone belum dicoba.

### Tugas 2: Pengukuran dan penjagaan

**Files:** Create `src/db/{berobat,klinik,pekerja}.ts`, ubah `src/db/data.ts`. Test `src/db/berobat.test.ts`.

**Produces:**

```ts
type Permintaan = { resep: string[]; asli: string; query: string; berurutan: boolean; tulis: boolean; jaga: string[] }
type Rontgen = { blok: number; ms: number; pindai: { jenis: string; indeks: string | null }[]; letak: number[] | null }
type Jawaban = { ok: true; utama: Rontgen; jaga: Rontgen[] } | { ok: false; tolak: { jenis: 'resep' | 'sql' | 'beda'; pesan: string } }
berobat(db: PGlite, p: Permintaan): Promise<Jawaban>   // satu transaksi, selalu dibatalkan
class Klinik { siap(indeksAwal, kabar): Promise<void>; berobat(p): Promise<Jawaban | { ok: false; tolak: { jenis: 'lama' } }> }
```

Penjagaan memakai Postgres sendiri: query pemain berjalan di transaksi yang hanya boleh membaca, dan satu perintah tiap kali. Hasilnya dibandingkan dengan query asli di data utama dan di tabel kembaran yang isinya berbeda, jadi jawaban yang ditulis langsung ketahuan.

- [x] Tes gagal dulu: jumlah blok sama dengan `EXPLAIN`; pengukuran `INSERT` tidak meninggalkan baris; urutan berbeda dianggap berbeda hanya kalau query aslinya berurutan; lima cara curang ditolak; data utuh sesudahnya.
- [x] Buat, lulus, commit.

### Tugas 3: Lima pasien dan ruang percobaan

**Files:** Create `src/pasien/{pasien,nilai}.ts`, `src/pasien/uji/` (satu tes per pasien, supaya berjalan bersamaan), `src/layar/{film,Rontgen,RuangPeriksa}`, `uji/pasien.spec.ts`.

**Produces:** `PASIEN: Pasien[]`; `permintaan(pasien, resep): Permintaan`; `nilai(pasien, resep, hasil): Nilai` (`sembuh`, `utama`, `jaga`, `ringan`); `<Rontgen judul hasil muat selesai />`.

- [x] Tes di Postgres yang sama: awal gagal; tiap resep di `sembuh` lulus; tiap resep di `menggoda` gagal; putusan tetap sama setelah `analyze` diulang sepuluh kali; pasien 5 gagal kalau semua indeks dibuang.
- [x] Setel target supaya berjarak paling sedikit dua kali dari semua angka yang menang dan kalah (pasien 5: 3%).
- [x] Atas permintaan Ravelino: ruang percobaan yang bisa dimainkan, dengan animasi kecil. Animasi hanya di layar, terpisah dari worker Postgres, dan berhenti sendiri. `Rontgen` dipakai lagi di Tugas 5; tampilan ruang percobaan diganti sesudah gaya dipilih.

### Tugas 4: Kemajuan dan teks

**Files:** Create `src/permainan/{permainan,simpanan}.ts`, `src/teks/{id,en,bahasa}.ts`, beserta tesnya. Pola mengikuti Flash Crowd. Dipasang di ruang percobaan.

**Produces:** `Kemajuan = { v: 1; sembuh: Partial<Record<IdPasien, 'biasa' | 'ringan'>> }`; `baru()`; `terbuka(k, id)`; `berikutnya(k)`; `catat(k, id, ringan)`; `baca()`; `simpan(k)`; `teks`, `isi`, `angka`, `bahasaAwal`, `simpanBahasa`.

- [x] Tes: sembuh membuka pasien berikutnya; simpanan rusak, versi lain, atau ditolak kembali ke awal; kunci teks kedua bahasa sama.
- [x] Teks pembuka, rapor, dan "Cara kerjanya" ditulis di Tugas 5 bersama layarnya.

### Tugas 5: Layar

**Gaya dipilih Ravelino 2026-12-29: kamar rontgen.** Ruangan gelap, film dijepit di kotak lampu, pilihan ditulis di selotip.

**Files:** `src/layar/{App,Pembuka,Pasien,Rapor,KotakLampu,Rontgen}.tsx`, `src/layar/{film,tenang}.ts`, `src/gaya.css`, `src/pasien/rekaman.ts` (dibuat `alat/rekam.mjs`), `uji/alur.spec.ts`.

- [x] Buat tiga contoh gaya. Ravelino memilih.
- [x] Tes Playwright: lima pasien sembuh di komputer dan HP; satu pasien sembuh dengan papan tombol; dua klik cepat; query tanpa akhir bisa dipulihkan; unduhan gagal bisa diulang; jumlah kotak menyala sama dengan laporan Postgres.
- [x] Buat pembuka dengan rekaman, layar pasien, rontgen berdampingan, rapor, dan "Cara kerjanya". Tinjau di browser, commit.

### Tugas 6: Siap terbit

- [x] README, alur GitHub Pages, gambar pratinjau, lisensi, hapus halaman uji HP, tinjauan akhir, commit.
- [x] Terbitkan, setelah Ravelino memberi izin (2026-12-29).
