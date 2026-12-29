import type { PGlite } from '@electric-sql/pglite'

/** Toko contoh. Isinya dihitung dari nomor baris, jadi selalu sama di semua perangkat. */
export async function isiData(db: PGlite, pesanan: number): Promise<void> {
  await db.exec(`
    create table pesanan (
      id int primary key, pelanggan_id int not null, status text not null,
      total int not null, dibuat timestamp not null, catatan text
    );
    insert into pesanan
    select i, 1 + (i::bigint * 7919) % 20000,
      case when i % 200 = 0 then 'menunggu' when i % 50 = 0 then 'batal' else 'selesai' end,
      10000 + (i::bigint * 104729) % 990000,
      timestamp '2026-01-01' + i * interval '2 minutes',
      repeat('x', 60)
    from generate_series(1, ${Math.trunc(pesanan)}) i;
  `)
  // VACUUM tidak boleh digabung dengan perintah lain.
  await db.query('vacuum analyze pesanan')
}
