// Dibuat oleh alat/rekam.mjs dari Postgres sungguhan. Jangan disunting dengan tangan.
import type { IdPasien } from './pasien.ts'

export type Foto = { blok: number; letak: number[] | null }
type Rekam = { blok: number; letak: [awal: number, akhir: number][] | null }

const REKAM: Record<IdPasien, { sebelum: Rekam; sesudah: Rekam }> = {
  riwayat: {"sebelum":{"blok":1539,"letak":[[0,1538]]},"sesudah":{"blok":7,"letak":[[255,255],[563,563],[871,871],[1179,1179],[1486,1486]]}},
  harian: {"sebelum":{"blok":1539,"letak":[[0,1538]]},"sesudah":{"blok":16,"letak":[[697,708]]}},
  terbesar: {"sebelum":{"blok":1539,"letak":[[0,1538]]},"sesudah":{"blok":13,"letak":[[58,58],[116,116],[332,332],[390,390],[664,664],[723,723],[938,938],[996,996],[1270,1270],[1329,1329]]}},
  halaman: {"sebelum":{"blok":1632,"letak":[[0,1384]]},"sesudah":{"blok":3,"letak":[[1384,1384]]}},
  kasir: {"sebelum":{"blok":6009,"letak":null},"sesudah":{"blok":2601,"letak":null}},
}

const buka = ({ blok, letak }: Rekam): Foto =>
  ({ blok, letak: letak && letak.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)) })

/** Hasil dengan resep acuan, untuk pembuka, rapor, dan saat Postgres tidak bisa dibuka. */
export const REKAMAN = Object.fromEntries(
  Object.entries(REKAM).map(([id, r]) => [id, { sebelum: buka(r.sebelum), sesudah: buka(r.sesudah) }]),
) as Record<IdPasien, { sebelum: Foto; sesudah: Foto }>
