import { PGlite } from '@electric-sql/pglite'

const VERSI = '0.6.4'

/** Mengunduh berkas Postgres, membukanya, lalu menyalakan database kosong. `kabar` menerima kemajuan unduhan 0..1. */
export async function muat(kabar: (kemajuan: number) => void = () => {}): Promise<PGlite> {
  const nama = ['pglite.wasm', 'initdb.wasm', 'pglite.data']
  const jawaban = await Promise.all(nama.map((n) => fetch(`${import.meta.env.BASE_URL}postgres/${n}.bin?v=${VERSI}`)))
  for (const j of jawaban) if (!j.ok || !j.body) throw new Error(`Unduhan gagal: ${j.status}`)
  const ukuran = jawaban.reduce((n, j) => n + Number(j.headers.get('content-length')), 0)
  let tiba = 0
  const [mesin, awal, isi] = jawaban.map((j) =>
    new Response(
      j.body!
        .pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
          transform(potongan, keluar) {
            tiba += potongan.length
            if (ukuran) kabar(Math.min(1, tiba / ukuran))
            keluar.enqueue(potongan)
          },
        }))
        .pipeThrough(new DecompressionStream('gzip')),
    ),
  )
  const [pgliteWasmModule, initdbWasmModule, fsBundle] = await Promise.all([
    mesin.arrayBuffer().then((b) => WebAssembly.compile(b)),
    awal.arrayBuffer().then((b) => WebAssembly.compile(b)),
    isi.blob(),
  ])
  return PGlite.create({ pgliteWasmModule, initdbWasmModule, fsBundle })
}
