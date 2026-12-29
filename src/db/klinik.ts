import type { Jawaban, Permintaan } from './berobat.ts'
import type { Balasan, Pesan } from './pekerja.ts'

type Isi = { siapkan: string[] } | { berobat: Permintaan }
type Tunggu = { isi: Isi; beres: (hasil: unknown) => void; gagal: (e: Error) => void }
export type JawabanKlinik = Jawaban | { ok: false; tolak: { jenis: 'lama'; pesan: string } }

/** Satu-satunya pintu dari layar ke Postgres, yang berjalan di Web Worker. */
export class Klinik {
  #pekerja: Worker | null = null
  #tunggu = new Map<number, Tunggu>()
  #nomor = 0
  #indeks: string[] = []
  #siap: Promise<void> | null = null
  #kabar: (kemajuan: number) => void
  #batas: number

  constructor(kabar: (kemajuan: number) => void = () => {}, batas = 15_000) {
    this.#kabar = kabar
    this.#batas = batas
  }

  /** Menyiapkan database dengan indeks bawaan pasien. Kalau gagal, boleh dipanggil lagi. */
  siap(indeks: string[]): Promise<void> {
    this.#indeks = indeks
    const siap = this.#kirim({ siapkan: indeks }).then(() => {})
    this.#siap = siap
    siap.catch(() => { if (this.#siap === siap) this.tutup() })
    return siap
  }

  async berobat(p: Permintaan): Promise<JawabanKlinik> {
    await (this.#siap ?? this.siap(this.#indeks))
    let jam: ReturnType<typeof setTimeout> | undefined
    const lama = new Promise<'lama'>((r) => { jam = setTimeout(() => r('lama'), this.#batas) })
    try {
      const hasil = await Promise.race([this.#kirim({ berobat: p }) as Promise<Jawaban>, lama])
      if (hasil !== 'lama') return hasil
      this.#ulangi()
      return { ok: false, tolak: { jenis: 'lama', pesan: '' } }
    } finally {
      clearTimeout(jam)
    }
  }

  tutup(alasan = 'Klinik ditutup'): void {
    this.#pekerja?.terminate()
    this.#pekerja = null
    this.#siap = null
    const tunggu = [...this.#tunggu.values()]
    this.#tunggu.clear()
    for (const t of tunggu) t.gagal(new Error(alasan))
  }

  /** Postgres di browser tidak bisa disela, jadi worker-nya dimatikan dan databasenya disiapkan lagi di belakang. */
  #ulangi(): void {
    // Kalau pemain sudah pindah pasien, permintaan siapkan-nya masih mengantre dan harus dilanjutkan, bukan digagalkan.
    const siapkan = [...this.#tunggu].filter(([, t]) => 'siapkan' in t.isi)
    this.#pekerja?.terminate()
    this.#pekerja = null
    this.#tunggu = new Map(siapkan)
    if (!siapkan.length) return void this.siap(this.#indeks).catch(() => {})
    const pekerja = (this.#pekerja = this.#nyalakan())
    for (const [id, { isi }] of siapkan) pekerja.postMessage({ id, ...isi } satisfies Pesan)
  }

  #kirim(isi: Isi): Promise<unknown> {
    const pekerja = (this.#pekerja ??= this.#nyalakan())
    const id = ++this.#nomor
    return new Promise((beres, gagal) => {
      this.#tunggu.set(id, { isi, beres, gagal })
      pekerja.postMessage({ id, ...isi } satisfies Pesan)
    })
  }

  #nyalakan(): Worker {
    const pekerja = new Worker(new URL('./pekerja.ts', import.meta.url), { type: 'module' })
    pekerja.onmessage = ({ data }: MessageEvent<Balasan>) => {
      if ('kemajuan' in data) return this.#kabar(data.kemajuan)
      const t = this.#tunggu.get(data.id)
      this.#tunggu.delete(data.id)
      if ('galat' in data) t?.gagal(new Error(data.galat))
      else t?.beres(data.hasil)
    }
    pekerja.onerror = (e) => { if (this.#pekerja === pekerja) this.tutup(e.message || 'Worker tidak bisa dibuka') }
    return pekerja
  }
}
