import { expect, test } from 'vitest'
import { PASIEN } from '../pasien/pasien.ts'
import { baru, berikutnya, catat, terbuka } from './permainan.ts'

test('pemain baru hanya bisa menerima pasien pertama', () => {
  expect(PASIEN.map((p) => terbuka(baru(), p.id))).toEqual([true, false, false, false, false])
})
test('pasien yang sembuh membuka pasien berikutnya, sampai yang terakhir', () => {
  let k = baru()
  PASIEN.forEach((p, i) => {
    expect(berikutnya(k)).toBe(p.id)
    k = catat(k, p.id, false)
    expect(PASIEN.filter((x) => terbuka(k, x.id))).toHaveLength(Math.min(i + 2, 5))
  })
  expect(berikutnya(k)).toBeNull()
})
test('pasien yang masih terkunci tidak bisa dicatat', () => {
  expect(catat(baru(), 'kasir', true)).toEqual(baru())
})
test('lencana resep paling ringan tidak hilang oleh resep yang lebih berat', () => {
  let k = catat(baru(), 'riwayat', false)
  expect(k.sembuh).toEqual({ riwayat: 'biasa' })
  k = catat(catat(k, 'riwayat', true), 'riwayat', false)
  expect(k.sembuh).toEqual({ riwayat: 'ringan' })
})
test('mencatat tidak mengubah kemajuan yang lama', () => {
  const k = baru()
  catat(k, 'riwayat', true)
  expect(k).toEqual(baru())
})
