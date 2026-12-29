import type { Rontgen } from '../db/berobat.ts'
import type { Pasien } from './pasien.ts'

export type Nilai = {
  sembuh: boolean
  /** Query utama memenuhi target. */
  utama: boolean
  /** Tiap query lain masih cepat. */
  jaga: boolean[]
  /** Sembuh dengan indeks sesedikit mungkin. */
  ringan: boolean
}

export function nilai(p: Pasien, hasil: { utama: Rontgen; jaga: Rontgen[]; indeks: number }): Nilai {
  const utama = hasil.utama.blok <= p.target
  const jaga = hasil.jaga.map((q) => q.blok <= p.targetJaga)
  const sembuh = utama && jaga.every(Boolean)
  return { sembuh, utama, jaga, ringan: sembuh && hasil.indeks <= p.ringan }
}
