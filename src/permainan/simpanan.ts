import { PASIEN, type IdPasien } from '../pasien/pasien.ts'
import { baru, terbuka, type Kemajuan } from './permainan.ts'

const KUNCI = 'queryclinic:kemajuan'

const sah = (k: Kemajuan): boolean =>
  k.v === 1 && typeof k.sembuh === 'object' && !Array.isArray(k.sembuh)
  && Object.entries(k.sembuh).every(([id, cara]) =>
    PASIEN.some((p) => p.id === id) && terbuka(k, id as IdPasien) && (cara === 'biasa' || cara === 'ringan'))

/** Kemajuan terakhir, atau dari awal kalau simpanannya kosong, rusak, atau ditolak browser. */
export function baca(): Kemajuan {
  try {
    const isi = localStorage.getItem(KUNCI)
    if (!isi) return baru()
    const k = JSON.parse(isi) as Kemajuan
    return sah(k) ? k : baru()
  } catch {
    return baru() // JSON rusak, bentuknya lain, atau penyimpanan ditolak
  }
}

export function simpan(k: Kemajuan): void {
  try {
    localStorage.setItem(KUNCI, JSON.stringify(k))
  } catch {
    // Permainan tetap berjalan selama halaman terbuka.
  }
}
