// Sementara: halaman uji Postgres di HP. Dihapus sebelum terbit.
import type { Kabar } from './uji-hp-pekerja.ts'

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!
const tombol = [...document.querySelectorAll<HTMLButtonElement>('button')]

// Tiap tahap dikirim ke komputer, supaya terlihat di mana HP berhenti kalau halamannya mati.
let antrean: Promise<unknown> = Promise.resolve()
const kirim = (isi: object) => { antrean = antrean.then(() => fetch('/lapor', { method: 'POST', body: JSON.stringify(isi), keepalive: true })).catch(() => {}) }

function mulai(pesanan: number) {
  for (const t of tombol) t.disabled = true
  $('ol').replaceChildren()
  $('#status').textContent = 'Sedang menguji. Biarkan halaman ini terbuka.'
  const sesi = Date.now().toString(36), awal = performance.now()
  kirim({ sesi, tahap: 'Mulai', pesanan, perangkat: navigator.userAgent, inti: navigator.hardwareConcurrency, layar: `${innerWidth}x${innerHeight}` })
  const pekerja = new Worker(new URL('./uji-hp-pekerja.ts', import.meta.url), { type: 'module' })
  let kini: HTMLLIElement | null = null, nama = ''
  const tutup = (pesan: string) => {
    $('#status').textContent = pesan
    for (const t of tombol) t.disabled = false
    pekerja.terminate()
  }
  const terima = (k: Kabar) => {
    if (k.persen === undefined) kirim({ sesi, ...k })
    if (k.selesai) return tutup(`Selesai dalam ${((performance.now() - awal) / 1000).toFixed(1)} detik. Hasilnya sudah terkirim ke komputer.`)
    if (k.tahap !== nama) { nama = k.tahap; kini = document.createElement('li'); $('ol').append(kini) }
    const rinci = k.galat ? `GAGAL: ${k.galat}` : k.persen !== undefined ? `${k.persen}%` : [k.ms !== undefined && `${(k.ms / 1000).toFixed(1)} dtk`, k.hasil].filter(Boolean).join(' · ') || '…'
    kini!.replaceChildren(Object.assign(document.createElement('strong'), { textContent: k.tahap }), document.createElement('br'), rinci)
    if (k.galat) tutup('Uji berhenti karena galat. Rinciannya sudah terkirim ke komputer.')
  }
  pekerja.onmessage = (e: MessageEvent<Kabar>) => terima(e.data)
  pekerja.onerror = (e) => terima({ tahap: nama || 'Menyalakan worker', galat: e.message || 'worker tidak bisa dibuka' })
  pekerja.postMessage(pesanan)
}
for (const t of tombol) t.onclick = () => mulai(Number(t.value))
