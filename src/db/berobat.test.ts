import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { isiData } from './data.ts'
import { berobat, type Permintaan } from './berobat.ts'

let db: PGlite
beforeAll(async () => {
  db = await PGlite.create()
  await isiData(db, 20_000)
})
afterAll(() => db.close())

const riwayat = 'select * from pesanan where pelanggan_id = 4242'
const harian = "select sum(total) from pesanan where dibuat::date = '2026-01-10'"
const catat = "insert into pesanan select 9000000 + i, i, 'menunggu', 1000 + i, timestamp '2027-01-01', 'x' from generate_series(1, 200) i"
const minta = (p: Partial<Permintaan>): Permintaan => ({ resep: [], asli: riwayat, query: p.asli ?? riwayat, berurutan: false, tulis: false, jaga: [], ...p })
const sembuh = async (p: Partial<Permintaan>) => {
  const j = await berobat(db, minta(p))
  if (!j.ok) throw new Error(`ditolak: ${JSON.stringify(j.tolak)}`)
  return j
}
const tolak = async (p: Partial<Permintaan>) => {
  const j = await berobat(db, minta(p))
  return j.ok ? null : j.tolak.jenis
}
const potret = async () => (await db.query(`select count(*) n, sum(total) t, (select string_agg(indexname, ',' order by indexname) from pg_indexes where tablename = 'pesanan') i, (select count(*) from pg_class where relnamespace = 'public'::regnamespace) k from pesanan`)).rows[0]
const halaman = async () => (await db.query<{ n: number }>("select (pg_relation_size('public.pesanan') / 8192)::int n")).rows[0].n

test('yang dihitung adalah indeksnya, bukan jumlah perintahnya', async () => {
  expect((await sembuh({ resep: ['create index a on pesanan (total)', 'create index b on pesanan (status)', 'drop index a, b'] })).indeks).toBe(0)
  expect((await sembuh({ resep: ['drop index if exists tidak_ada', 'create index a on pesanan (total)'] })).indeks).toBe(1)
})

describe('rontgen', () => {
  test('tanpa indeks, seluruh tabel terbaca dan semua kotak menyala', async () => {
    const { utama } = await sembuh({})
    expect(utama.blok).toBe(await halaman())
    expect(utama.letak).toEqual(Array.from({ length: utama.blok }, (_, i) => i))
    expect(utama.pindai).toEqual([{ jenis: 'Seq Scan', indeks: null }])
  })

  test('dengan indeks, yang menyala hanya blok tempat barisnya berada', async () => {
    const { utama } = await sembuh({ resep: ['create index i on pesanan (pelanggan_id)'] })
    const { rows } = await db.query<{ b: number }>(`select distinct split_part(trim('()' from ctid::text), ',', 1)::int b from pesanan where pelanggan_id = 4242 order by 1`)
    expect(utama.letak).toEqual(rows.map((r) => r.b))
    expect(utama.blok).toBeLessThan(10)
    expect(utama.pindai.some((p) => p.indeks === 'i')).toBe(true)
  })

  test('LIMIT di atas indeks hanya menyalakan baris yang benar-benar dilewati', async () => {
    const q = "select * from pesanan where status = 'menunggu' order by total desc limit 10"
    const { utama } = await sembuh({ asli: q, berurutan: true, resep: ['create index i on pesanan (status, total)'] })
    const { rows } = await db.query<{ b: number }>(`select distinct split_part(trim('()' from c::text), ',', 1)::int b from (select ctid c from pesanan where status = 'menunggu' order by total desc limit 10) x order by 1`)
    expect(utama.letak).toEqual(rows.map((r) => r.b))
  })

  test('mengukur INSERT tidak meninggalkan apa pun, dan hasilnya sama kalau diulang', async () => {
    const awal = await potret()
    const blok = new Set<number>(), baca = new Set<number>()
    for (let i = 0; i < 6; i++) {
      const j = await sembuh({ asli: catat, tulis: true, jaga: [riwayat] })
      if (i) { blok.add(j.utama.blok); baca.add(j.jaga[0].blok) } // yang pertama menambah halaman kosong
    }
    expect(await potret()).toEqual(awal)
    // Halaman tempat baris baru ditaruh bisa sedikit bergeser; selisihnya jauh di bawah beda antarresep.
    expect(Math.max(...blok) / Math.min(...blok)).toBeLessThan(1.01)
    expect(baca.size).toBe(1)
  })
})

describe('resep', () => {
  test('hanya indeks yang boleh dibuat atau dibuang', async () => {
    for (const r of ['delete from pesanan', 'drop table pesanan', 'create table x (a int)', 'set enable_seqscan = off', '/* create index */ truncate pesanan', 'create index concurrently i on pesanan (total)', '']) expect(await tolak({ resep: [r] }), r).toBe('resep')
  })
  test('beberapa perintah dalam satu resep ditolak', async () => {
    expect(await tolak({ resep: ['create index i on pesanan (total); delete from pesanan'] })).not.toBeNull()
  })
  test('kunci utama tidak bisa dibuang', async () => {
    expect(await tolak({ resep: ['drop index pesanan_pkey cascade'] })).toBe('sql')
  })
  test('salah ketik memberi pesan dari Postgres', async () => {
    const j = await berobat(db, minta({ resep: ['create index i on pesanan (totall)'] }))
    expect(j).toMatchObject({ ok: false, tolak: { jenis: 'sql', pesan: expect.stringContaining('totall') } })
  })
})

describe('query yang ditulis ulang', () => {
  test('diterima kalau hasilnya sama', async () => {
    await sembuh({ asli: harian, query: "-- rentang\nselect sum(total) from pesanan where dibuat >= '2026-01-10' and dibuat < '2026-01-11'; " })
  })
  test('ditolak kalau hasilnya berbeda, termasuk selisih satu baris di tengah malam', async () => {
    expect(await tolak({ asli: harian, query: "select sum(total) from pesanan where dibuat between '2026-01-10' and '2026-01-11'" })).toBe('beda')
    expect(await tolak({ query: `${riwayat} limit 1` })).toBe('beda')
    expect(await tolak({ query: 'select id from pesanan where pelanggan_id = 4242' })).toBe('beda')
  })
  test('jawaban yang ditulis langsung ditolak, walaupun angkanya benar', async () => {
    const benar = Object.values((await db.query<Record<string, unknown>>(harian)).rows[0])[0]
    expect(await tolak({ asli: harian, query: `select ${benar}::bigint` })).toBe('beda')
  })
  test('urutan hanya diperiksa kalau aslinya berurutan', async () => {
    const asli = 'select id from pesanan where id <= 5 order by id', query = 'select id from pesanan where id <= 5 order by id desc'
    expect(await tolak({ asli, query, berurutan: true })).toBe('beda')
    expect(await tolak({ asli, query, berurutan: false })).toBeNull()
  })
  test('tidak bisa mengubah data atau pengaturan', async () => {
    const awal = await potret()
    for (const query of [
      'delete from pesanan returning *',
      'with x as (delete from pesanan returning *) select * from x',
      'select * into curian from pesanan where pelanggan_id = 4242',
      `${riwayat}; delete from pesanan`,
      `${riwayat}; commit; delete from pesanan`,
      `${riwayat}) x; delete from pesanan; select * from (select 1`,
      'commit',
      '',
      '-- kosong',
    ]) expect(await tolak({ query }), query).not.toBeNull()
    await berobat(db, minta({ query: "select p.* from pesanan p, set_config('enable_seqscan', 'off', false) where pelanggan_id = 4242" }))
    expect(await potret()).toEqual(awal)
    expect((await db.query('show enable_seqscan')).rows[0]).toEqual({ enable_seqscan: 'on' })
    expect((await sembuh({})).utama.pindai[0].jenis).toBe('Seq Scan')
  })
})

test('resep tidak terbawa ke percobaan berikutnya', async () => {
  const awal = await potret()
  await sembuh({ resep: ['create index i on pesanan (pelanggan_id)'] })
  expect(await potret()).toEqual(awal)
})
