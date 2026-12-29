import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { berobat } from '../../db/berobat.ts'
import { isiData, pasangIndeks, PESANAN } from '../../db/data.ts'
import { nilai } from '../nilai.ts'
import { REKAMAN, type Foto } from '../rekaman.ts'
import { PASIEN, permintaan, type IdPasien, type Resep } from '../pasien.ts'

/** Dipanggil dari satu file per pasien, supaya kelimanya diuji bersamaan. */
export function ujiPasien(id: IdPasien) {
  const p = PASIEN.find((x) => x.id === id)!
  let db: PGlite
  beforeAll(async () => {
    db = await PGlite.create()
    await isiData(db, PESANAN)
    await pasangIndeks(db, p.indeksAwal)
  })
  afterAll(() => db.close())
  const coba = async (r: Resep) => {
    const j = await berobat(db, permintaan(p, r))
    return { j, n: j.ok ? nilai(p, r, j) : null }
  }
  const semua: Resep[] = [{ indeks: [] }, ...p.sembuh, ...p.menggoda]

  test('datang dalam keadaan sakit', async () => {
    expect((await coba({ indeks: [] })).n).toMatchObject({ sembuh: false, utama: false })
  })
  test('setiap resep yang benar menyembuhkan, dan ada yang paling ringan', async () => {
    const hasil = []
    for (const r of p.sembuh) hasil.push(await coba(r)) // satu sambungan, jadi satu per satu
    for (const [i, h] of hasil.entries()) expect(h.n?.sembuh, JSON.stringify([p.sembuh[i], h.j])).toBe(true)
    expect(hasil.some((h) => h.n?.ringan)).toBe(true)
  })
  test('setiap resep yang menggoda gagal', async () => {
    for (const r of p.menggoda) {
      const { j, n } = await coba(r)
      expect(n?.sembuh ?? false, JSON.stringify([r, j])).toBe(false)
    }
  })
  test('target berjarak aman dari angka yang menang dan yang kalah', async () => {
    const jarak = p.tulis ? 1.03 : 2
    for (const r of semua) {
      const { j } = await coba(r)
      if (!j.ok) continue
      const banding = j.utama.blok / p.target
      expect(Math.max(banding, 1 / banding), JSON.stringify([r, j.utama.blok])).toBeGreaterThan(jarak)
      for (const q of j.jaga) expect(Math.max(q.blok / p.targetJaga, p.targetJaga / q.blok)).toBeGreaterThan(2)
    }
  })
  test('putusannya tetap sama setelah statistik dihitung ulang sepuluh kali', async () => {
    const putusan = async () => {
      const h = []
      for (const r of semua) h.push((await coba(r)).n?.sembuh ?? null)
      return h
    }
    const awal = await putusan()
    for (let i = 0; i < 10; i++) {
      await db.query('analyze pesanan')
      expect(await putusan()).toEqual(awal)
    }
  })
  test('rekaman untuk pembuka dan rapor sama dengan Postgres', async () => {
    for (const [r, rekam] of [[{ indeks: [] }, REKAMAN[p.id].sebelum], [p.sembuh[0], REKAMAN[p.id].sesudah]] satisfies [Resep, Foto][]) {
      const { j } = await coba(r)
      if (!j.ok) throw new Error(j.tolak.pesan)
      expect(j.utama.letak).toEqual(rekam.letak)
      // Blok indeks bisa bergeser satu setelah statistik dihitung ulang.
      expect(Math.abs(j.utama.blok - rekam.blok)).toBeLessThanOrEqual(p.tulis ? rekam.blok * 0.01 : 1)
    }
  })
  test('resep benar dan resep menggoda bisa disusun dari pilihan yang tersedia', () => {
    const sql = new Set(p.pilihan.map((x) => x.sql))
    const bisa = (r: Resep) => r.indeks.every((i) => sql.has(i)) && (!r.query || sql.has(r.query))
    expect(p.sembuh.some(bisa)).toBe(true)
    expect(p.menggoda.some(bisa)).toBe(true)
  })
  if (p.tulis) test('membuang semua indeks membuat kasir ringan, tetapi query lain kembali membaca seluruh tabel', async () => {
    const { n } = await coba({ indeks: p.pilihan.map((x) => x.sql) })
    expect(n).toMatchObject({ sembuh: false, utama: true, jaga: [false, false, false] })
  })
}
