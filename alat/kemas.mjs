// Mengemas berkas Postgres dengan gzip ke public/postgres. Akhirannya .bin supaya server tidak membukanya lebih dulu.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const asal = new URL('../node_modules/@electric-sql/pglite/dist/', import.meta.url)
const tujuan = new URL('../public/postgres/', import.meta.url)
mkdirSync(tujuan, { recursive: true })
for (const nama of ['pglite.wasm', 'initdb.wasm', 'pglite.data']) {
  const isi = gzipSync(readFileSync(new URL(nama, asal)), { level: 9 })
  writeFileSync(new URL(`${nama}.bin`, tujuan), isi)
  console.log(`${nama}.bin ${(isi.length / 1e6).toFixed(2)} MB`)
}
