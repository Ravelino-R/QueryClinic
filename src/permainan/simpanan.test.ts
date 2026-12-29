import { afterEach, expect, test, vi } from 'vitest'
import { baru, catat } from './permainan.ts'
import { baca, simpan } from './simpanan.ts'

function pasang(isi: string | null) {
  const data = new Map(isi === null ? [] : [['queryclinic:kemajuan', isi]])
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  })
}
afterEach(() => vi.unstubAllGlobals())
const sedang = catat(catat(baru(), 'riwayat', true), 'harian', false)

test('yang disimpan bisa dibaca lagi', () => {
  pasang(null)
  expect(baca()).toEqual(baru())
  simpan(sedang)
  expect(baca()).toEqual(sedang)
})
test.each([
  '{', 'null', '[]', '7', '{}', '{"v":1}',
  '{"v":2,"sembuh":{}}',
  '{"v":1,"sembuh":null}',
  '{"v":1,"sembuh":[]}',
  '{"v":1,"sembuh":"ringan"}',
  '{"v":1,"sembuh":{"lain":"biasa"}}',
  '{"v":1,"sembuh":{"harian":"biasa"}}', // melompati pasien pertama
  '{"v":1,"sembuh":{"riwayat":true}}',
  '{"v":1,"sembuh":{"riwayat":"hebat"}}',
])('simpanan rusak memulai dari awal: %s', (isi) => {
  pasang(isi)
  expect(baca()).toEqual(baru())
})
test('browser yang menolak penyimpanan tidak menghentikan permainan', () => {
  const tolak = () => { throw new Error('ditolak') }
  vi.stubGlobal('localStorage', { getItem: tolak, setItem: tolak })
  expect(baca()).toEqual(baru())
  expect(() => simpan(sedang)).not.toThrow()
})
