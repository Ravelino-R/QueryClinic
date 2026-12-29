import { expect, test, type Page } from '@playwright/test'

const OBAT: [pasien: string, pilihan: string[], keliru: string][] = [
  ['Riwayat pesanan', ['pelanggan_id'], 'status'],
  ['Penjualan harian', ['Pakai rentang tanggal'], 'dibuat'],
  ['Pesanan terbesar', ['status, total'], 'status'],
  ['Halaman belakang', ['Lanjut dari id terakhir'], 'id'],
  ['Kasir', ['status', 'total', 'catatan', 'total_status', 'dibuat_total', 'pelanggan_dibuat', 'pelanggan_status'], 'catatan'],
]
const obat = (p: Page, nama: string) => p.getByRole('button', { name: nama, exact: true })
const beri = (p: Page) => p.getByRole('button', { name: 'Beri resep' })

for (const [nama, ukuran] of [['komputer', { width: 1280, height: 900 }], ['HP', { width: 360, height: 740 }]] as const) {
  test(`kelima pasien bisa disembuhkan di ${nama}, dan resep yang menggoda tidak`, async ({ page }) => {
    const galat: string[] = []
    page.on('pageerror', (e) => galat.push(e.message))
    await page.setViewportSize(ukuran)
    await page.goto('./')
    for (const [pasien, pilihan, keliru] of OBAT) {
      await page.getByRole('navigation').getByRole('button', { name: pasien }).click()
      await expect(beri(page)).toBeEnabled({ timeout: 30_000 })
      await obat(page, keliru).click()
      await beri(page).click()
      await expect(page.locator('.cap')).toContainText('Belum sembuh')
      await obat(page, keliru).click()
      for (const o of pilihan) await obat(page, o).click()
      await beri(page).click()
      await expect(page.locator('.cap')).toContainText('Dengan resep paling ringan')
      await expect(page.locator('.film').last()).toBeInViewport({ ratio: 0.9 })
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    expect(galat).toEqual([])
  })
}

test('hasil berbeda, perintah terlarang, dan ganti pasien di tengah jalan', async ({ page }) => {
  await page.goto('./')
  await expect(beri(page)).toBeEnabled({ timeout: 30_000 })
  await page.getByLabel('Resep indeks').fill('delete from pesanan')
  await beri(page).click()
  await expect(page.locator('.cap')).toContainText('CREATE INDEX')
  await page.getByLabel('Resep indeks').fill('')
  await page.getByRole('textbox', { name: 'Query', exact: true }).fill('select 1')
  await beri(page).click()
  await expect(page.locator('.cap')).toContainText('Hasilnya berbeda')
  await beri(page).click()
  await page.getByRole('button', { name: 'Kasir' }).click()
  await page.getByRole('button', { name: 'Halaman belakang' }).click()
  await expect(beri(page)).toBeEnabled({ timeout: 30_000 })
  await expect(page.locator('.cap')).toHaveCount(0)
  await expect(page.locator('.film').first()).toContainText('1.632')
})

test('tanpa gerakan, hasilnya langsung tampil', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  await expect(beri(page)).toBeEnabled({ timeout: 30_000 })
  await obat(page, 'pelanggan_id').click()
  await beri(page).click()
  await expect(page.locator('.cap')).toContainText('Sembuh')
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})
