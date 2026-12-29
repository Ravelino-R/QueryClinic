import type { Permintaan } from '../db/berobat.ts'

export type IdPasien = 'riwayat' | 'harian' | 'terbesar' | 'halaman' | 'kasir'
export type Resep = { indeks: string[]; query?: string }
export type Pilihan = { id: string; jenis: 'tambah' | 'buang' | 'tulis'; sql: string }
export type Pasien = {
  id: IdPasien
  query: string
  /** Urutan baris hasilnya penting. */
  berurutan: boolean
  /** Query-nya mencatat data, jadi tidak bisa ditulis ulang. */
  tulis: boolean
  indeksAwal: string[]
  pilihan: Pilihan[]
  /** Sembuh kalau query utama membaca paling banyak sekian blok. */
  target: number
  /** Query lain yang harus tetap cepat, dan batas bloknya. */
  jaga: string[]
  targetJaga: number
  /** Selisih jumlah indeks (tambah dikurangi buang) pada resep paling ringan. */
  ringan: number
  sembuh: Resep[]
  menggoda: Resep[]
}

const tambah = (id: string, kolom: string): Pilihan => ({ id, jenis: 'tambah', sql: `create index on pesanan (${kolom})` })
const buang = (nama: string): Pilihan => ({ id: nama, jenis: 'buang', sql: `drop index pesanan_${nama}` })
const tulis = (id: string, sql: string): Pilihan => ({ id, jenis: 'tulis', sql })
const pasang = (kolom: string) => `create index on pesanan (${kolom})`

const RIWAYAT = 'select * from pesanan\nwhere pelanggan_id = 4242'
const TERBESAR = "select * from pesanan\nwhere status = 'menunggu'\norder by total desc\nlimit 10"
const RENTANG = "select count(*), sum(total) from pesanan\nwhere dibuat >= '2026-03-05'\n  and dibuat < '2026-03-06'"
const ANTARA = "select count(*), sum(total) from pesanan\nwhere dibuat between '2026-03-05' and '2026-03-06'"
const TEKS = "select count(*), sum(total) from pesanan\nwhere to_char(dibuat, 'YYYY-MM-DD') = '2026-03-05'"
const LANJUT = 'select * from pesanan\nwhere id > 90000\norder by id\nlimit 20'
const BALIK = 'select * from pesanan\norder by id desc\nlimit 20 offset 9980'

const LEMARI = {
  pelanggan: 'pelanggan_id', dibuat: 'dibuat', status: 'status', total: 'total', catatan: 'catatan',
  status_total: 'status, total', total_status: 'total, status', dibuat_total: 'dibuat, total',
  pelanggan_dibuat: 'pelanggan_id, dibuat', pelanggan_status: 'pelanggan_id, status, total',
}
const sisakan = (...nama: string[]): Resep => ({ indeks: Object.keys(LEMARI).filter((n) => !nama.includes(n)).map((n) => buang(n).sql) })

const TARGET = 60

export const PASIEN: Pasien[] = [
  {
    id: 'riwayat', query: RIWAYAT, berurutan: false, tulis: false, indeksAwal: [], jaga: [], targetJaga: TARGET, target: TARGET, ringan: 1,
    pilihan: [tambah('status', 'status'), tambah('pelanggan', 'pelanggan_id'), tambah('dibuat', 'dibuat')],
    sembuh: [{ indeks: [pasang('pelanggan_id')] }, { indeks: [pasang('status, pelanggan_id')] }, { indeks: [pasang('pelanggan_id'), pasang('dibuat')] }],
    menggoda: [{ indeks: [pasang('status')] }, { indeks: [pasang('dibuat')] }],
  },
  {
    id: 'harian', query: "select count(*), sum(total) from pesanan\nwhere dibuat::date = '2026-03-05'", berurutan: false, tulis: false,
    indeksAwal: ['create index pesanan_dibuat on pesanan (dibuat)'], jaga: [], targetJaga: TARGET, target: TARGET, ringan: 0,
    pilihan: [tambah('dibuat', 'dibuat'), tambah('total', 'total'), tulis('teks', TEKS), tulis('antara', ANTARA), tulis('rentang', RENTANG)],
    sembuh: [{ indeks: [], query: RENTANG }, { indeks: [pasang('(dibuat::date)')] }],
    menggoda: [{ indeks: [pasang('dibuat')] }, { indeks: [pasang('total')] }, { indeks: [], query: TEKS }, { indeks: [], query: ANTARA }],
  },
  {
    id: 'terbesar', query: TERBESAR, berurutan: true, tulis: false, indeksAwal: [], jaga: [], targetJaga: TARGET, target: TARGET, ringan: 1,
    pilihan: [tambah('status', 'status'), tambah('total', 'total'), tambah('status_total', 'status, total'), tambah('dibuat', 'dibuat')],
    sembuh: [{ indeks: [pasang('status, total')] }, { indeks: [pasang('total, status')] }, { indeks: ["create index on pesanan (total) where status = 'menunggu'"] }],
    menggoda: [{ indeks: [pasang('status')] }, { indeks: [pasang('total')] }, { indeks: [pasang('status'), pasang('total')] }],
  },
  {
    id: 'halaman', query: 'select * from pesanan\norder by id\nlimit 20 offset 90000', berurutan: true, tulis: false,
    indeksAwal: [], jaga: [], targetJaga: TARGET, target: TARGET, ringan: 0,
    pilihan: [tambah('id', 'id'), tambah('dibuat', 'dibuat'), tulis('balik', BALIK), tulis('lanjut', LANJUT)],
    sembuh: [{ indeks: [], query: LANJUT }, { indeks: [], query: 'select * from pesanan where id between 90001 and 90020 order by id' }],
    menggoda: [{ indeks: [pasang('id')] }, { indeks: [pasang('dibuat')] }, { indeks: [], query: BALIK }],
  },
  {
    id: 'kasir', berurutan: false, tulis: true,
    query: "insert into pesanan\nselect 1000000 + i, 1 + i * 97, 'menunggu', 10000 + i * 4801,\n  timestamp '2026-06-01' + i * interval '1 minute', 'kasir'\nfrom generate_series(1, 200) i",
    indeksAwal: Object.entries(LEMARI).map(([nama, kolom]) => `create index pesanan_${nama} on pesanan (${kolom})`),
    jaga: [RIWAYAT, RENTANG, TERBESAR], targetJaga: TARGET, target: 3100, ringan: -7,
    pilihan: Object.keys(LEMARI).map(buang),
    sembuh: [sisakan('pelanggan', 'dibuat', 'status_total'), sisakan('pelanggan_dibuat', 'dibuat', 'status_total')],
    menggoda: [{ indeks: [buang('catatan').sql] }, sisakan(), sisakan('pelanggan', 'dibuat', 'status', 'total')],
  },
]

export const permintaan = (p: Pasien, r: Resep): Permintaan => ({
  resep: r.indeks, asli: p.query, query: r.query ?? p.query, berurutan: p.berurutan, tulis: p.tulis, jaga: p.jaga,
})
