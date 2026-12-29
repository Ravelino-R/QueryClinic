import { defineConfig } from '@playwright/test'

const PORT = 4177

export default defineConfig({
  testDir: 'uji',
  timeout: 90_000,
  // Mesin CI lebih lambat memasang indeks dan mengukur.
  expect: { timeout: process.env.CI ? 20_000 : 5_000 },
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  webServer: {
    command: `npm run kemas && npx vite build --logLevel error && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/QueryClinic/`,
    reuseExistingServer: false,
  },
  use: {
    baseURL: `http://localhost:${PORT}/QueryClinic/`,
    locale: 'id-ID',
    // Di komputer dipakai Chrome yang sudah terpasang; CI memakai Chromium.
    channel: process.env.CI ? undefined : 'chrome',
    // Tanpa rekaman layar: halamannya selalu bergerak, jadi rekamannya memperlambat semua tes.
    trace: { mode: 'retain-on-failure', screenshots: false },
  },
})
