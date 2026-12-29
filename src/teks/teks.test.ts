import { expect, test } from 'vitest'
import { PASIEN } from '../pasien/pasien.ts'
import { angka, isi, pilihBahasa, teks } from './bahasa.ts'

const daun = (o: object, awal = ''): [string, string][] =>
  Object.entries(o).flatMap(([k, v]) => typeof v === 'object' ? daun(v, `${awal}${k}.`) : [[awal + k, String(v)] as [string, string]])
const kunciIsi = (v: string) => (v.match(/\{\w+\}/g) ?? []).sort()

test('kedua bahasa punya kunci dan isian yang sama, dan tidak ada yang kosong', () => {
  const id = daun(teks.id), en = new Map(daun(teks.en))
  expect([...en.keys()].sort()).toEqual(id.map(([k]) => k).sort())
  for (const [k, v] of id) {
    expect(v.trim(), k).not.toBe('')
    expect(en.get(k)!.trim(), k).not.toBe('')
    expect(kunciIsi(en.get(k)!), k).toEqual(kunciIsi(v))
  }
})
test('tiap pasien dan tiap cara menulis ulang punya teks', () => {
  expect(Object.keys(teks.id.pasien).sort()).toEqual(PASIEN.map((p) => p.id).sort())
  expect(Object.keys(teks.id.tulis).sort()).toEqual(PASIEN.flatMap((p) => p.pilihan.filter((x) => x.jenis === 'tulis').map((x) => x.id)).sort())
})
test('keluhan tidak membocorkan obatnya', () => {
  for (const b of ['id', 'en'] as const) for (const p of PASIEN) {
    const { nama, keluhan } = teks[b].pasien[p.id]
    for (const s of p.pilihan.filter((x) => x.jenis === 'tulis')) expect(`${nama} ${keluhan}`.toLowerCase()).not.toContain(teks[b].tulis[s.id as keyof typeof teks.id.tulis].toLowerCase())
    expect(keluhan).not.toMatch(/_|keyset|create index|composite|gabungan/i)
  }
})
test('bahasa: alamat, lalu simpanan, lalu browser', () => {
  expect(pilihBahasa('?lang=en', 'id', 'id-ID')).toBe('en')
  expect(pilihBahasa('?lang=fr', 'en', 'id-ID')).toBe('en')
  expect(pilihBahasa('', 'xx', 'id-ID')).toBe('id')
  expect(pilihBahasa('', null, 'fr-FR')).toBe('en')
})
test('angka dan isian mengikuti bahasa', () => {
  expect(angka(1539, 'id')).toBe('1.539')
  expect(angka(1539, 'en')).toBe('1,539')
  expect(isi('{a} dari {b}', { a: 1, b: 5 })).toBe('1 dari 5')
})
