// Merekam rontgen kelima pasien dari Postgres sungguhan ke src/pasien/rekaman.ts.
import { writeFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { berobat } from '../src/db/berobat.ts'
import { isiData, pasangIndeks, PESANAN } from '../src/db/data.ts'
import { PASIEN, permintaan } from '../src/pasien/pasien.ts'

// Deretan nomor blok yang berurutan ditulis sebagai [awal, akhir].
const ringkas = (letak) => letak && letak.reduce((r, b) => {
  const akhir = r.at(-1)
  if (akhir && akhir[1] === b - 1) akhir[1] = b
  else r.push([b, b])
  return r
}, [])

const db = await PGlite.create()
await isiData(db, PESANAN)
const hasil = {}
for (const p of PASIEN) {
  await pasangIndeks(db, p.indeksAwal)
  const foto = async (r) => {
    const j = await berobat(db, permintaan(p, r))
    if (!j.ok) throw new Error(`${p.id}: ${j.tolak.pesan}`)
    return { blok: j.utama.blok, letak: ringkas(j.utama.letak) }
  }
  hasil[p.id] = { sebelum: await foto({ indeks: [] }), sesudah: await foto(p.sembuh[0]) }
}
await db.close()
writeFileSync(new URL('../src/pasien/rekaman.ts', import.meta.url), `// Dibuat oleh alat/rekam.mjs dari Postgres sungguhan. Jangan disunting dengan tangan.
import type { IdPasien } from './pasien.ts'

export type Foto = { blok: number; letak: number[] | null }
type Rekam = { blok: number; letak: [awal: number, akhir: number][] | null }

const REKAM: Record<IdPasien, { sebelum: Rekam; sesudah: Rekam }> = {
${Object.entries(hasil).map(([id, r]) => `  ${id}: ${JSON.stringify(r)},`).join('\n')}
}

const buka = ({ blok, letak }: Rekam): Foto =>
  ({ blok, letak: letak && letak.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)) })

/** Hasil dengan resep acuan, untuk pembuka, rapor, dan saat Postgres tidak bisa dibuka. */
export const REKAMAN = Object.fromEntries(
  Object.entries(REKAM).map(([id, r]) => [id, { sebelum: buka(r.sebelum), sesudah: buka(r.sesudah) }]),
) as Record<IdPasien, { sebelum: Foto; sesudah: Foto }>
`)
