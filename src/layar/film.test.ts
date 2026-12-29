import { expect, test } from 'vitest'
import { susun } from './film.ts'

test('semua kotak muat di film pada semua ukuran yang dipakai', () => {
  for (const jumlah of [1, 13, 1539, 1545, 6009]) for (const [l, t] of [[140, 150], [320, 150], [480, 190]]) {
    const { kolom, sisi } = susun(jumlah, l, t)
    expect(kolom * sisi).toBeLessThanOrEqual(l)
    expect(Math.ceil(jumlah / kolom) * sisi).toBeLessThanOrEqual(t)
  }
})
