// Mengemas berkas Postgres dengan gzip ke public/postgres, dan mengumpulkan lisensi pihak lain ke public/lisensi.txt.
// Akhirannya .bin supaya server tidak membukanya lebih dulu.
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

const POSTGRES = `PostgreSQL Database Management System
(also known as Postgres, formerly known as Postgres95)

Portions Copyright (c) 1996-2026, PostgreSQL Global Development Group

Portions Copyright (c) 1994, The Regents of the University of California

Permission to use, copy, modify, and distribute this software and its
documentation for any purpose, without fee, and without a written agreement
is hereby granted, provided that the above copyright notice and this
paragraph and the following two paragraphs appear in all copies.

IN NO EVENT SHALL THE UNIVERSITY OF CALIFORNIA BE LIABLE TO ANY PARTY FOR
DIRECT, INDIRECT, SPECIAL, INCIDENTAL, OR CONSEQUENTIAL DAMAGES, INCLUDING
LOST PROFITS, ARISING OUT OF THE USE OF THIS SOFTWARE AND ITS
DOCUMENTATION, EVEN IF THE UNIVERSITY OF CALIFORNIA HAS BEEN ADVISED OF THE
POSSIBILITY OF SUCH DAMAGE.

THE UNIVERSITY OF CALIFORNIA SPECIFICALLY DISCLAIMS ANY WARRANTIES,
INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS FOR A PARTICULAR PURPOSE.  THE SOFTWARE PROVIDED HEREUNDER IS
ON AN "AS IS" BASIS, AND THE UNIVERSITY OF CALIFORNIA HAS NO OBLIGATIONS TO
PROVIDE MAINTENANCE, SUPPORT, UPDATES, ENHANCEMENTS, OR MODIFICATIONS.
`
const paket = ['@electric-sql/pglite', '@fontsource/saira-semi-condensed', '@fontsource/kalam', '@fontsource/sometype-mono', 'react', 'react-dom', 'scheduler']
const bagian = [['PostgreSQL', POSTGRES], ...paket.map((p) => [p, readFileSync(new URL(`../node_modules/${p}/LICENSE`, import.meta.url), 'utf8')])]
writeFileSync(new URL('../public/lisensi.txt', import.meta.url), bagian.map(([nama, isi]) => `===== ${nama} =====\n\n${isi.trim()}\n`).join('\n\n'))
