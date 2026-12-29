import type { PGlite } from '@electric-sql/pglite'

export type Permintaan = {
  /** CREATE INDEX atau DROP INDEX, satu perintah per isi. */
  resep: string[]
  asli: string
  query: string
  /** Query asli berurutan, jadi urutan hasilnya ikut diperiksa. */
  berurutan: boolean
  /** Query asli mencatat data. Pemain tidak menulis ulang query seperti ini. */
  tulis: boolean
  /** Query lain yang ikut diukur setelah resep dipasang. */
  jaga: string[]
}
export type Pindai = { jenis: string; indeks: string | null }
/** `letak` berisi nomor blok tabel yang dibaca, atau null kalau tidak bisa ditentukan. */
export type Rontgen = { blok: number; ms: number; pindai: Pindai[]; letak: number[] | null }
export type Jawaban =
  /** `tabel`: jumlah blok tabelnya. `indeks`: selisih jumlah indeks tabel karena resep. */
  | { ok: true; utama: Rontgen; jaga: Rontgen[]; tabel: number; indeks: number }
  | { ok: false; tolak: { jenis: 'resep' | 'sql' | 'beda'; pesan: string } }

type Simpul = {
  'Node Type': string; 'Relation Name'?: string; Alias?: string; 'Index Name'?: string; 'Scan Direction'?: string
  'Index Cond'?: string; 'Recheck Cond'?: string; 'Actual Rows': number; 'Actual Loops': number
  'Rows Removed by Filter'?: number; 'Rows Removed by Index Recheck'?: number; 'Heap Fetches'?: number
  'Shared Hit Blocks': number; 'Shared Read Blocks': number; Plans?: Simpul[]
}

const RESEP = /^\s*(create\s+(unique\s+)?index(?!\s+concurrently\b)|drop\s+index(?!\s+concurrently\b))\b/i
const blokSimpul = (s: Simpul) => s['Shared Hit Blocks'] + s['Shared Read Blocks']
const semua = (s: Simpul): Simpul[] => [s, ...(s.Plans ?? []).flatMap(semua)]
const kutip = (nama: string) => `"${nama.replaceAll('"', '""')}"`

/** Semua yang dilakukan `kerja` dibatalkan, termasuk pengaturan yang diubah lewat set_config. */
async function sementara<T>(db: PGlite, kerja: () => Promise<T>): Promise<T> {
  await db.exec('savepoint s')
  try {
    return await kerja()
  } finally {
    await db.exec('rollback to savepoint s; release savepoint s')
  }
}

async function letakSimpul(db: PGlite, s: Simpul): Promise<number[] | null> {
  const jenis = s['Node Type']
  if (jenis === 'Bitmap Index Scan') return []
  if (s['Relation Name'] !== 'pesanan' || s['Actual Loops'] > 1) return null
  if (s['Actual Loops'] === 0) return []
  if (jenis === 'Seq Scan') return Array.from({ length: blokSimpul(s) }, (_, i) => i)
  if (jenis === 'Index Only Scan') return s['Heap Fetches'] === 0 ? [] : null
  if (jenis !== 'Index Scan' && jenis !== 'Bitmap Heap Scan') return null

  // Syarat yang ditulis Postgres dalam rencananya adalah SQL, jadi bisa dipakai lagi untuk mencari alamat barisnya.
  const syarat = s['Index Cond'] ?? s['Recheck Cond']
  let urut = ''
  if (jenis === 'Index Scan') {
    // Dengan LIMIT, pemindaian berhenti di tengah. Yang dilewati adalah baris-baris pertama menurut urutan indeks.
    const { rows } = await db.query<{ kolom: string }>(
      `select pg_get_indexdef(i.indexrelid, k, false) || case when (i.indoption[k - 1] & 1) = 1 then ' desc' else ' asc' end
         || case when (i.indoption[k - 1] & 2) = 2 then ' nulls first' else ' nulls last' end kolom
       from pg_index i, generate_series(1, i.indnkeyatts) k where i.indexrelid = $1::regclass order by k`,
      [`public.${kutip(s['Index Name']!)}`],
    )
    const balik: Record<string, string> = { asc: 'desc', desc: 'asc', first: 'last', last: 'first' }
    const mundur = s['Scan Direction'] === 'Backward'
    const kolom = rows.map((r) => mundur ? r.kolom.replace(/(asc|desc) nulls (first|last)$/, (_, a, b) => `${balik[a]} nulls ${balik[b]}`) : r.kolom)
    const dilewati = Math.round(s['Actual Rows'] + (s['Rows Removed by Filter'] ?? 0) + (s['Rows Removed by Index Recheck'] ?? 0))
    urut = `order by ${[...kolom, `ctid ${mundur ? 'desc' : 'asc'}`].join(', ')} limit ${dilewati}`
  }
  const { rows } = await db.query<{ b: number }>(
    `select distinct split_part(ltrim(c::text, '('), ',', 1)::int b
     from (select ctid c from public.pesanan ${kutip(s.Alias!)} ${syarat ? `where ${syarat}` : ''} ${urut}) x order by 1`,
  )
  return rows.map((r) => r.b)
}

async function rontgen(db: PGlite, sql: string): Promise<Rontgen> {
  const { rows } = await db.query<{ 'QUERY PLAN': [{ Plan: Simpul; 'Execution Time': number }] }>(`explain (analyze, buffers, format json) ${sql}`)
  const { Plan, 'Execution Time': ms } = rows[0]['QUERY PLAN'][0]
  const pindai = semua(Plan).filter((s) => s['Node Type'].endsWith('Scan'))
  let letak: number[] | null = null
  try {
    letak = await sementara(db, async () => {
      const blok = new Set<number>()
      for (const s of pindai) {
        const l = await letakSimpul(db, s)
        if (!l) return null
        for (const b of l) blok.add(b)
      }
      return [...blok].sort((a, b) => a - b)
    })
  } catch {
    // Syaratnya merujuk ke tabel lain (misalnya di dalam join): letaknya memang tidak bisa ditentukan.
  }
  return { blok: blokSimpul(Plan), ms, pindai: pindai.map((s) => ({ jenis: s['Node Type'], indeks: s['Index Name'] ?? null })), letak }
}

/** Sidik jari hasil query. Tiap baris dibaca sebagai teks, jadi nama kolom tidak ikut dibandingkan. */
async function sidik(db: PGlite, sql: string, berurutan: boolean): Promise<string> {
  const { rows } = await db.query<{ s: string }>(
    `select count(*) || ':' || coalesce(md5(string_agg(t, E'\\n' ${berurutan ? '' : 'order by t'})), '') s
     from (select baris_hasil::text t from (${sql}\n) baris_hasil) x`,
  )
  return rows[0].s
}

const jumlahIndeks = async (db: PGlite) =>
  (await db.query<{ n: number }>("select count(*)::int n from pg_index where indrelid = 'public.pesanan'::regclass")).rows[0].n

/** Mengukur satu percobaan di dalam transaksi yang selalu dibatalkan, jadi database kembali seperti semula. */
export async function berobat(db: PGlite, p: Permintaan): Promise<Jawaban> {
  if (p.resep.some((r) => !RESEP.test(r))) return { ok: false, tolak: { jenis: 'resep', pesan: '' } }
  const query = p.query.replace(/;\s*$/, '')
  await db.exec('begin; set local synchronize_seqscans = off')
  try {
    // db.query hanya menerima satu perintah, jadi perintah kedua sesudah titik koma ditolak Postgres.
    const semula = await jumlahIndeks(db)
    for (const r of p.resep) await db.query(r)
    const indeks = (await jumlahIndeks(db)) - semula
    const tabel = (await db.query<{ n: number }>("select (pg_relation_size('public.pesanan') / 8192)::int n")).rows[0].n
    const jaga: Rontgen[] = []
    for (const j of p.jaga) jaga.push(await rontgen(db, j))
    if (p.tulis) return { ok: true, utama: await rontgen(db, p.asli), jaga, tabel, indeks }

    // Mulai dari sini hanya boleh membaca, dan Postgres tidak mengizinkannya dibuka lagi di transaksi yang sama.
    await db.exec('set transaction read only')
    const utama = await sementara(db, () => rontgen(db, query))
    if (query !== p.asli) {
      for (const toko of ['public', 'kembaran']) {
        await db.exec(`set local search_path = ${toko}`)
        const asli = await sementara(db, () => sidik(db, p.asli, p.berurutan))
        if (asli !== (await sementara(db, () => sidik(db, query, p.berurutan)))) return { ok: false, tolak: { jenis: 'beda', pesan: '' } }
      }
    }
    return { ok: true, utama, jaga, tabel, indeks }
  } catch (e) {
    return { ok: false, tolak: { jenis: 'sql', pesan: e instanceof Error ? e.message : String(e) } }
  } finally {
    await db.exec('rollback')
    // Baris yang dibatalkan tetap memakan tempat sampai dibersihkan.
    if (p.tulis) await db.query('vacuum pesanan')
  }
}
