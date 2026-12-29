import { expect, test, type Page } from '@playwright/test'
import { PASIEN, type IdPasien } from '../src/pasien/pasien.ts'

const OBAT: Record<IdPasien, { benar: string[]; keliru: string }> = {
  riwayat: { benar: ['pelanggan_id'], keliru: 'status' },
  harian: { benar: ['Pakai rentang tanggal'], keliru: 'dibuat' },
  terbesar: { benar: ['status, total'], keliru: 'status' },
  halaman: { benar: ['Lanjut dari id terakhir'], keliru: 'id' },
  kasir: { benar: ['status', 'total', 'catatan', 'total_status', 'dibuat_total', 'pelanggan_dibuat', 'pelanggan_status'], keliru: 'catatan' },
}
const HP = { width: 360, height: 740 }
const obat = (p: Page, nama: string) => p.getByRole('button', { name: nama, exact: true })
const beri = (p: Page) => p.getByRole('button', { name: 'Foto ulang' })
const cap = (p: Page) => p.locator('.cap')
const lewatkan = (p: Page, sampai: IdPasien) => p.addInitScript((k) => { localStorage['queryclinic:kemajuan'] ??= k },
  JSON.stringify({ v: 1, sembuh: Object.fromEntries(PASIEN.slice(0, PASIEN.findIndex((x) => x.id === sampai)).map((x) => [x.id, 'biasa'])) }))
async function masuk(p: Page) {
  await p.goto('./')
  await p.locator('.pembuka .utama').click()
  await expect(beri(p)).toBeEnabled({ timeout: 40_000 })
}
let galat: string[]
test.beforeEach(({ page }) => {
  galat = []
  page.on('pageerror', (e) => galat.push(e.message))
})
test.afterEach(async ({ page }) => {
  expect(galat).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

for (const [nama, ukuran] of [['komputer', { width: 1280, height: 900 }], ['HP', HP]] as const)
  for (const { id } of PASIEN) test(`pasien ${id} sembuh di ${nama}, dan resep yang menggoda gagal`, async ({ page }) => {
    await page.setViewportSize(ukuran)
    await lewatkan(page, id)
    await masuk(page)
    await obat(page, OBAT[id].keliru).click()
    await beri(page).click()
    await expect(cap(page)).toContainText('Belum sembuh')
    await obat(page, OBAT[id].keliru).click()
    for (const o of OBAT[id].benar) await obat(page, o).click()
    await beri(page).click()
    await expect(cap(page)).toContainText('Dengan resep paling ringan')
    await expect(page.locator('.film').last()).toBeInViewport({ ratio: 0.9 })
    const lanjut = page.getByRole('button', { name: id === 'kasir' ? 'Lihat rapor' : 'Pasien berikutnya' })
    await lanjut.click()
    if (id !== 'kasir') return expect(cap(page)).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kelima pasien sudah pulang.')
    await expect(page.locator('.lencana[data-ringan=true]')).toHaveCount(1)
    await page.getByRole('button', { name: 'Periksa lagi: Penjualan harian' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Laporan satu hari')
  })

test('kotak yang menyala di film sama dengan jumlah dari Postgres', async ({ page }) => {
  await masuk(page)
  await obat(page, 'pelanggan_id').click()
  await beri(page).click()
  await expect(cap(page)).toContainText('Sembuh')
  const hitung = () => page.locator('.film canvas').evaluateAll((semua) => (semua as HTMLCanvasElement[]).map((k) => {
    const { data } = k.getContext('2d')!.getImageData(0, 0, k.width, k.height)
    const terang = (i: number) => data[i * 4] > 200
    let n = 0 // pojok kiri atas tiap kotak: terang, dengan tetangga kiri dan atas yang gelap
    for (let i = 0; i < k.width * k.height; i++) if (terang(i) && !(i % k.width && terang(i - 1)) && !(i >= k.width && terang(i - k.width))) n++
    return n
  }))
  await expect.poll(hitung).toEqual([1539, 5])
  await expect(page.locator('.film').last()).toContainText('5 kotak tabel')
  await page.locator('.film canvas').first().hover({ position: { x: 40, y: 40 } })
  await expect(page.locator('.lensa')).toContainText('dibaca')
})

test('satu pasien selesai hanya dengan papan tombol', async ({ page }) => {
  await page.goto('./')
  const tuju = async (nama: string) => {
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab')
      if (await page.evaluate((n) => document.activeElement?.textContent === n, nama)) return page.keyboard.press('Enter')
    }
    throw new Error(`tidak terjangkau: ${nama}`)
  }
  await tuju('Terima pasien pertama')
  await expect(beri(page)).toBeEnabled({ timeout: 40_000 })
  await tuju('pelanggan_id')
  await tuju('Foto ulang')
  await expect(cap(page)).toContainText('Sembuh')
  await expect(beri(page)).toBeFocused()
})

test('dua klik cepat hanya membuat satu pengukuran', async ({ page }) => {
  await page.addInitScript(() => {
    const asli = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (this: Worker, ...a: unknown[]) {
      if ((a[0] as object) && 'berobat' in (a[0] as object)) document.documentElement.dataset.ukur = String(Number(document.documentElement.dataset.ukur ?? 0) + 1)
      return (asli as (...x: unknown[]) => void).apply(this, a)
    } as typeof asli
  })
  await masuk(page)
  const awal = Number(await page.locator('html').getAttribute('data-ukur'))
  await beri(page).evaluate((b: HTMLButtonElement) => { b.click(); b.click() })
  await expect(cap(page)).toContainText('Belum sembuh')
  expect(Number(await page.locator('html').getAttribute('data-ukur'))).toBe(awal + 1)
})

test('query tanpa akhir dihentikan, lalu pasien tetap bisa disembuhkan', async ({ page }) => {
  await masuk(page)
  const query = page.getByRole('textbox', { name: 'Query', exact: true }), asli = await query.inputValue()
  await query.fill('select count(*) from generate_series(1, 100000000000)')
  await beri(page).click()
  await expect(page.locator('.tolak')).toContainText('terlalu lama', { timeout: 25_000 })
  await query.fill(asli)
  await obat(page, 'pelanggan_id').click()
  await beri(page).click()
  await expect(cap(page)).toContainText('Sembuh', { timeout: 30_000 })
})

test('perintah terlarang dan hasil yang berbeda ditolak dengan penjelasan', async ({ page }) => {
  await masuk(page)
  await page.getByLabel('Resep indeks').fill('delete from pesanan')
  await beri(page).click()
  await expect(page.locator('.tolak')).toContainText('CREATE INDEX')
  await page.getByLabel('Resep indeks').fill('')
  await page.getByRole('textbox', { name: 'Query', exact: true }).fill('select 1')
  await beri(page).click()
  await expect(page.locator('.tolak')).toContainText('Hasilnya berbeda')
})

test('ganti pasien di tengah pengukuran tidak mencampur hasil', async ({ page }) => {
  await lewatkan(page, 'kasir')
  await masuk(page)
  await beri(page).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Riwayat pesanan' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Halaman belakang' }).click()
  await expect(beri(page)).toBeEnabled({ timeout: 40_000 })
  await expect(page.locator('.film').first()).toContainText('1.632')
  await expect(cap(page)).toHaveCount(0)
})

test('pindah pasien saat query tanpa akhir masih berjalan tidak membuat pasien baru gagal', async ({ page }) => {
  await lewatkan(page, 'kasir')
  await masuk(page)
  const buka = (nama: string) => page.getByRole('navigation').getByRole('button', { name: nama }).click()
  await buka('Riwayat pesanan')
  await expect(beri(page)).toBeEnabled({ timeout: 40_000 })
  await page.getByRole('textbox', { name: 'Query', exact: true }).fill('select count(*) from generate_series(1, 100000000000)')
  await beri(page).click()
  await buka('Halaman belakang')
  await expect(beri(page).or(page.getByRole('alert'))).toBeEnabled({ timeout: 45_000 })
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.film').first()).toContainText('1.632')
})

test('kemajuan dan bahasa tetap ada setelah halaman dibuka lagi', async ({ page }) => {
  await masuk(page)
  await expect(page.getByRole('button', { name: 'Penjualan harian' })).toBeDisabled()
  await obat(page, 'pelanggan_id').click()
  await beri(page).click()
  await expect(cap(page)).toContainText('Sembuh')
  await page.getByRole('button', { name: 'English' }).click()
  await expect(cap(page)).toContainText('Cured')
  await expect(page.locator('.film .angka').first()).toHaveText('1,539')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.getByRole('button', { name: 'Continue your shift' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('single day')
  await expect(page.getByRole('button', { name: 'Order history' })).toContainText('lightest prescription')
  await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled()
})

test('Postgres gagal diunduh: pembuka tetap jalan, rekaman tampil, dan bisa dicoba lagi', async ({ page }) => {
  await page.addInitScript(() => { localStorage['queryclinic:kemajuan'] = '{"v":1,"sembuh":{"kasir":"ringan"}}' }) // rusak
  let putus = true
  await page.context().route('**/pglite.data.bin*', (r) => putus ? r.abort() : r.continue())
  await page.goto('./')
  await expect(page.locator('.status')).toContainText('tidak bisa disiapkan')
  await page.getByRole('button', { name: 'Pasang satu indeks' }).click()
  await expect(page.locator('.film .angka')).toHaveText('7')
  await page.getByRole('button', { name: 'Terima pasien pertama' }).click()
  await expect(page.getByRole('alert')).toContainText('tidak bisa disiapkan')
  await page.getByRole('navigation').getByRole('button', { name: 'Kasir' }).click()
  await expect(page.locator('.film .angka').last()).toHaveText('2.601')
  putus = false
  await page.getByRole('button', { name: 'Coba lagi' }).click()
  await expect(beri(page)).toBeEnabled({ timeout: 40_000 })
})

test('tanpa gerakan, hasilnya langsung tampil', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await masuk(page)
  await obat(page, 'pelanggan_id').click()
  await beri(page).click()
  await expect(cap(page)).toContainText('Sembuh')
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('Cara kerjanya terbuka dari atas, dan tidak ada permintaan ke luar', async ({ page }) => {
  const luar: string[] = []
  page.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) luar.push(r.url()) })
  await page.setViewportSize(HP)
  await page.goto('./')
  await page.getByRole('button', { name: 'Cara kerjanya' }).click()
  await expect(page.getByRole('heading', { name: 'Cara kerjanya' })).toBeInViewport()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.status')).toHaveText('Postgres siap', { timeout: 40_000 })
  expect(luar).toEqual([])
})
