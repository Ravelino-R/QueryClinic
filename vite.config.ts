import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Berkas Postgres dimuat sendiri dari public/postgres (lihat src/db/muat.ts), jadi salinan bawaan PGlite tidak ikut terbit.
const tanpaSalinan: Plugin = {
  name: 'tanpa-salinan-postgres',
  generateBundle(_, berkas) {
    for (const nama of Object.keys(berkas)) if (/\.(wasm|data)$/.test(nama)) delete berkas[nama]
  },
}

export default defineConfig({
  base: '/QueryClinic/',
  plugins: [react(), tanpaSalinan],
  worker: { format: 'es', plugins: () => [tanpaSalinan] },
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  build: { rolldownOptions: { input: ['index.html', 'uji-hp.html'] } },
  // uji/ milik Playwright. Batas waktunya longgar karena mesin CI lebih lambat.
  test: { include: ['src/**/*.test.ts'], testTimeout: 60_000 },
})
