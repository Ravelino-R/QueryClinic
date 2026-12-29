// Sementara: mengukur Postgres di HP. Dihapus sebelum terbit.
import { isiData } from './db/data.ts'
import { muat } from './db/muat.ts'

export type Kabar = { tahap: string; ms?: number; hasil?: string; persen?: number; selesai?: boolean; galat?: string }

const lapor = (k: Kabar) => postMessage(k)

onmessage = async ({ data: pesanan }: MessageEvent<number>) => {
  let tahap = 'Mengunduh dan membuka Postgres'
  const ukur = async <T>(nama: string, kerja: () => Promise<T>, hasil: (t: T) => string = () => '') => {
    tahap = nama
    lapor({ tahap })
    const mulai = performance.now()
    const t = await kerja()
    lapor({ tahap, ms: Math.round(performance.now() - mulai), hasil: hasil(t) })
    return t
  }
  try {
    let unduh = 0
    const mulai = performance.now()
    const db = await ukur(tahap, () => muat((k) => {
      if (k === 1) unduh ||= Math.round(performance.now() - mulai)
      lapor({ tahap, persen: Math.round(k * 100) })
    }), () => `unduhan ${unduh} ms`)
    await ukur(`Membuat ${pesanan} pesanan`, () => isiData(db, pesanan))

    type Rencana = { 'QUERY PLAN': [{ 'Execution Time': number; Plan: Record<string, number> }] }
    const blok = async (sql: string) => {
      await db.exec('begin')
      const p = (await db.query<Rencana>(`explain (analyze, buffers, format json) ${sql}`)).rows[0]['QUERY PLAN'][0]
      await db.exec('rollback')
      return `${p.Plan['Shared Hit Blocks'] + p.Plan['Shared Read Blocks']} blok, ${p['Execution Time'].toFixed(1)} ms`
    }
    const banding = (nama: string, sebelum: string, obat: string, sesudah = sebelum) =>
      ukur(nama, async () => {
        const a = await blok(sebelum)
        if (obat) await db.exec(obat)
        return `${a} → ${await blok(sesudah)}`
      }, (h) => h)
    await banding('Pasien 1', 'select * from pesanan where pelanggan_id = 4242', 'create index i1 on pesanan (pelanggan_id)')
    await banding('Pasien 2', "select sum(total) from pesanan where dibuat::date = '2026-03-05'", 'create index i2 on pesanan (dibuat)', "select sum(total) from pesanan where dibuat >= '2026-03-05' and dibuat < '2026-03-06'")
    await banding('Pasien 3', "select * from pesanan where status = 'menunggu' order by total desc limit 10", 'create index i3 on pesanan (status, total)')
    const lompat = Math.trunc(pesanan * 0.9)
    await banding('Pasien 4', `select * from pesanan order by id limit 20 offset ${lompat}`, '', `select * from pesanan where id > ${lompat} order by id limit 20`)
    await db.exec('create index a on pesanan (status); create index b on pesanan (total); create index c on pesanan (catatan); create index d on pesanan (dibuat, total); create index e on pesanan (total, status); create index f on pesanan (pelanggan_id, status, total)')
    await banding('Pasien 5', "insert into pesanan select 9000000 + i, i, 'menunggu', 1000 + i, now(), 'x' from generate_series(1, 200) i", 'drop index a, b, c, d, e, f')
    const memori = (db as unknown as { Module?: { HEAPU8?: Uint8Array } }).Module?.HEAPU8?.length ?? 0
    lapor({ tahap: 'Memori Postgres', hasil: `${Math.round(memori / 1e6)} MB` })
    lapor({ tahap: 'Selesai', selesai: true })
  } catch (e) {
    lapor({ tahap, galat: e instanceof Error ? e.message : String(e) })
  }
}
