import type { Rontgen } from '../db/berobat.ts'
import type { Pasien, Resep } from './pasien.ts'

export type Nilai = {
  sembuh: boolean
  /** Query utama memenuhi target. */
  utama: boolean
  /** Tiap query lain masih cepat. */
  jaga: boolean[]
  /** Sembuh dengan indeks sesedikit mungkin. */
  ringan: boolean
}

export function nilai(p: Pasien, r: Resep, hasil: { utama: Rontgen; jaga: Rontgen[] }): Nilai {
  const utama = hasil.utama.blok <= p.target
  const jaga = hasil.jaga.map((q) => q.blok <= p.targetJaga)
  const sembuh = utama && jaga.every(Boolean)
  const selisih = r.indeks.reduce((n, sql) => n + (/^\s*drop\b/i.test(sql) ? -1 : 1), 0)
  return { sembuh, utama, jaga, ringan: sembuh && selisih <= p.ringan }
}
