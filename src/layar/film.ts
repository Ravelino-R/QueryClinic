export type Susunan = { kolom: number; sisi: number }

/** Kotak terbesar yang masih memuat `jumlah` kotak di bidang selebar `l` dan setinggi `t`. */
export function susun(jumlah: number, l: number, t: number): Susunan {
  // Kelipatan setengah piksel, supaya ribuan kotak tetap terbaca di layar HP yang rapat.
  let sisi = Math.max(1, Math.floor(2 * Math.sqrt((l * t) / Math.max(1, jumlah))) / 2)
  while (sisi > 1 && Math.floor(l / sisi) * Math.floor(t / sisi) < jumlah) sisi -= 0.5
  sisi = Math.min(sisi, 16)
  return { kolom: Math.max(1, Math.floor(l / sisi)), sisi }
}

/** Susunan kotak di film selebar `l`, dengan tinggi paling banyak `tinggi`. */
export const tata = (jumlah: number, l: number, tinggi: number): Susunan =>
  susun(jumlah, l, Math.min(tinggi, Math.max(150, l * 0.5)))

const LAMA = 1000
const WARNA = { mati: '#1c2a2b', nyala: '#f4ffff' }
const rapat = () => Math.min(devicePixelRatio || 1, 2)
const isiKotak = (sisi: number) => sisi > 3 ? sisi - 1 : sisi - 0.5

/**
 * Menyinari film dari kiri ke kanan. Kotak yang sudah tergambar tidak digambar ulang, dan
 * animasinya berhenti sendiri, jadi bebannya kecil walaupun kotaknya ribuan.
 */
export function sinari(kanvas: HTMLCanvasElement, jumlah: number, tinggi: number, nyala: ReadonlySet<number>, diam: boolean, langkah: (bagian: number) => void): () => void {
  const l = kanvas.clientWidth
  const { kolom, sisi } = tata(jumlah, l, tinggi)
  const t = Math.ceil(Math.ceil(jumlah / kolom) * sisi)
  kanvas.style.height = `${t}px`
  kanvas.width = Math.round(l * rapat())
  kanvas.height = Math.round(t * rapat())
  const k = kanvas.getContext('2d')!
  k.scale(rapat(), rapat())
  const kolomke = (i: number, menyala: boolean) => {
    k.fillStyle = menyala ? WARNA.nyala : WARNA.mati
    for (let n = i; n < jumlah; n += kolom) if (nyala.has(n) === menyala) k.fillRect(i * sisi, Math.floor(n / kolom) * sisi, isiKotak(sisi), isiKotak(sisi))
  }
  for (let i = 0; i < kolom; i++) kolomke(i, false)

  let sampai = 0, bingkai = 0, mulai = 0
  const sinar = kanvas.nextElementSibling as HTMLElement
  const buka = (batas: number) => { for (; sampai < batas; sampai++) kolomke(sampai, true) }
  if (diam) { buka(kolom); langkah(1); return () => {} }
  const maju = (kini: number) => {
    mulai ||= kini
    const p = Math.min(1, (kini - mulai) / LAMA)
    buka(Math.ceil(p * kolom))
    sinar.style.opacity = p < 1 ? '1' : '0'
    sinar.style.transform = `translateX(${p * kolom * sisi}px)`
    langkah(p)
    if (p < 1) bingkai = requestAnimationFrame(maju)
  }
  bingkai = requestAnimationFrame(maju)
  return () => { cancelAnimationFrame(bingkai); sinar.style.opacity = '0' }
}

const BESAR = 18

/** Menggambar kotak di sekitar kotak `pusat` di dalam lensa bundar. */
export function perbesar(lensa: HTMLCanvasElement, jumlah: number, kolom: number, pusat: number, nyala: ReadonlySet<number>): void {
  const l = lensa.clientWidth
  lensa.width = lensa.height = l * rapat()
  const k = lensa.getContext('2d')!
  k.scale(rapat(), rapat())
  const x0 = pusat % kolom, y0 = Math.floor(pusat / kolom), jauh = Math.ceil(l / BESAR / 2)
  for (let y = y0 - jauh; y <= y0 + jauh; y++) for (let x = x0 - jauh; x <= x0 + jauh; x++) {
    const n = y * kolom + x
    if (x < 0 || x >= kolom || n < 0 || n >= jumlah) continue
    const [kx, ky] = [l / 2 + (x - x0 - 0.5) * BESAR, l / 2 + (y - y0 - 0.5) * BESAR]
    k.fillStyle = nyala.has(n) ? WARNA.nyala : WARNA.mati
    k.fillRect(kx, ky, BESAR - 2, BESAR - 2)
    if (n === pusat) { k.strokeStyle = '#ffb03a'; k.lineWidth = 2; k.strokeRect(kx - 1, ky - 1, BESAR, BESAR) }
  }
}
