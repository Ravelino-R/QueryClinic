import type { PGlite } from '@electric-sql/pglite'
import { berobat, type Permintaan } from './berobat.ts'
import { isiData, pasangIndeks, PESANAN } from './data.ts'
import { muat } from './muat.ts'

export type Pesan = { id: number } & ({ siapkan: string[] } | { berobat: Permintaan })
export type Balasan = { kemajuan: number } | { id: number; hasil: unknown } | { id: number; galat: string }

const kirim = (b: Balasan) => postMessage(b)
let db: Promise<PGlite> | undefined
const buka = () => (db ??= muat((kemajuan) => kirim({ kemajuan })).then(async (d) => {
  await isiData(d, PESANAN)
  return d
}))

// Satu per satu: semua pesan memakai transaksi di sambungan yang sama.
let antre = Promise.resolve()
onmessage = ({ data }: MessageEvent<Pesan>) => {
  antre = antre.then(async () => {
    try {
      const d = await buka()
      kirim({ id: data.id, hasil: 'siapkan' in data ? await pasangIndeks(d, data.siapkan) : await berobat(d, data.berobat) })
    } catch (e) {
      kirim({ id: data.id, galat: e instanceof Error ? e.message : String(e) })
    }
  })
}
