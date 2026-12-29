import { expect, test } from 'vitest'
import { susun, tata } from './film.ts'

test('semua kotak muat di film pada semua ukuran yang dipakai', () => {
  for (const jumlah of [1, 13, 1539, 1545, 6009]) for (const [l, t] of [[110, 150], [140, 150], [320, 150], [480, 210], [920, 340]]) {
    const { kolom, sisi } = susun(jumlah, l, t)
    expect(kolom * sisi).toBeLessThanOrEqual(l)
    expect(Math.ceil(jumlah / kolom) * sisi).toBeLessThanOrEqual(t)
  }
})

test('film pembuka lebih besar daripada film pasien', () => {
  expect(tata(1539, 920, 340).sisi).toBeGreaterThan(tata(1539, 440, 210).sisi)
})
