import type { PGlite } from '@electric-sql/pglite'

/** Dipilih dari uji HP: cukup besar supaya bedanya terasa, cukup kecil untuk HP yang lemah. */
export const PESANAN = 100_000

const TABEL = `(
  id int primary key, pelanggan_id int not null, status text not null,
  total int not null, dibuat timestamp not null, catatan text
)`

/** Toko contoh. Isinya dihitung dari nomor baris, jadi selalu sama di semua perangkat. */
export async function isiData(db: PGlite, pesanan: number): Promise<void> {
  await db.exec(`
    create table pesanan ${TABEL};
    insert into pesanan
    select i, 1 + (i::bigint * 7919) % 20000,
      case when i % 200 = 0 then 'menunggu' when i % 50 = 0 then 'batal' else 'selesai' end,
      10000 + (i::bigint * 104729) % 990000,
      timestamp '2026-01-01' + i * interval '2 minutes',
      repeat('x', 60)
    from generate_series(1, ${Math.trunc(pesanan)}) i;

    -- Toko kembaran: bentuknya sama, isinya lain. Query yang ditulis ulang juga dibandingkan di sini,
    -- supaya jawaban yang ditulis langsung atau kebetulan cocok ketahuan.
    create schema kembaran;
    create table kembaran.pesanan ${TABEL};
    insert into kembaran.pesanan
    select i, case when i % 50 = 0 then 4242 else 1 + (i * 31) % 5000 end,
      case when i % 7 = 0 then 'menunggu' when i % 5 = 0 then 'batal' else 'selesai' end,
      10000 + (i::bigint * 7001) % 880000,
      timestamp '2026-01-01' + i * interval '40 minutes',
      'y' || i
    from generate_series(1, 5000) i;
  `)
  // VACUUM tidak boleh digabung dengan perintah lain.
  await db.query('vacuum analyze pesanan')
  await db.query('vacuum analyze kembaran.pesanan')
}

/** Mengganti semua indeks tambahan dengan indeks bawaan seorang pasien. */
export async function pasangIndeks(db: PGlite, indeks: string[]): Promise<void> {
  const { rows } = await db.query<{ nama: string }>(`
    select format('%I', c.relname) nama from pg_index x join pg_class c on c.oid = x.indexrelid
    where x.indrelid = 'public.pesanan'::regclass and not x.indisprimary`)
  for (const { nama } of rows) await db.query(`drop index ${nama}`)
  for (const sql of indeks) await db.query(sql)
}
