import { PASIEN, type IdPasien } from '../pasien/pasien.ts'

/** Pasien yang sudah sembuh. `ringan` berarti pernah sembuh dengan resep paling ringan. */
export type Kemajuan = { v: 1; sembuh: Partial<Record<IdPasien, 'biasa' | 'ringan'>> }

export const baru = (): Kemajuan => ({ v: 1, sembuh: {} })

/** Pasien diterima kalau semua pasien sebelumnya sudah sembuh. */
export const terbuka = (k: Kemajuan, id: IdPasien): boolean =>
  PASIEN.slice(0, PASIEN.findIndex((p) => p.id === id)).every((p) => k.sembuh[p.id])

/** Pasien pertama yang belum sembuh, atau null kalau semuanya sudah sembuh. */
export const berikutnya = (k: Kemajuan): IdPasien | null => PASIEN.find((p) => !k.sembuh[p.id])?.id ?? null

export function catat(k: Kemajuan, id: IdPasien, ringan: boolean): Kemajuan {
  if (!terbuka(k, id)) return k
  return { ...k, sembuh: { ...k.sembuh, [id]: ringan || k.sembuh[id] === 'ringan' ? 'ringan' : 'biasa' } }
}
