export type Susunan = { kolom: number; sisi: number }

/** Kotak terbesar yang masih memuat `jumlah` kotak di bidang selebar `l` dan setinggi `t`. */
export function susun(jumlah: number, l: number, t: number): Susunan {
  // Kelipatan setengah piksel, supaya ribuan kotak tetap terbaca di layar HP yang rapat.
  let sisi = Math.max(1, Math.floor(2 * Math.sqrt((l * t) / Math.max(1, jumlah))) / 2)
  while (sisi > 1 && Math.floor(l / sisi) * Math.floor(t / sisi) < jumlah) sisi -= 0.5
  sisi = Math.min(sisi, 14)
  return { kolom: Math.max(1, Math.floor(l / sisi)), sisi }
}

const LAMA = 900
const WARNA = { mati: '#1b3a57', nyala: '#c9efff' }

/**
 * Menyinari film dari kiri ke kanan. Kotak yang sudah tergambar tidak digambar ulang, dan
 * animasinya berhenti sendiri, jadi bebannya kecil walaupun kotaknya ribuan.
 */
export function sinari(kanvas: HTMLCanvasElement, jumlah: number, nyala: ReadonlySet<number>, diam: boolean, langkah: (bagian: number) => void): () => void {
  const skala = Math.min(devicePixelRatio || 1, 2)
  const l = kanvas.clientWidth
  const { kolom, sisi } = susun(jumlah, l, Math.min(210, Math.max(150, l * 0.5)))
  const t = Math.ceil(Math.ceil(jumlah / kolom) * sisi)
  kanvas.style.height = `${t}px`
  kanvas.width = Math.round(l * skala)
  kanvas.height = Math.round(t * skala)
  const k = kanvas.getContext('2d')!
  const isi = sisi > 3 ? sisi - 1 : sisi - 0.5
  k.scale(skala, skala)
  const kolomke = (i: number, menyala: boolean) => {
    k.fillStyle = menyala ? WARNA.nyala : WARNA.mati
    for (let n = i; n < jumlah; n += kolom) if (nyala.has(n) === menyala) k.fillRect(i * sisi, Math.floor(n / kolom) * sisi, isi, isi)
  }
  for (let i = 0; i < kolom; i++) kolomke(i, false)

  let sampai = 0, bingkai = 0, mulai = 0
  const sinar = kanvas.nextElementSibling as HTMLElement | null
  const buka = (batas: number) => { for (; sampai < batas; sampai++) kolomke(sampai, true) }
  if (diam) { buka(kolom); langkah(1); return () => {} }
  const maju = (kini: number) => {
    mulai ||= kini
    const p = Math.min(1, (kini - mulai) / LAMA)
    buka(Math.ceil(p * kolom))
    if (sinar) { sinar.style.opacity = p < 1 ? '1' : '0'; sinar.style.transform = `translateX(${p * kolom * sisi}px)` }
    langkah(p)
    if (p < 1) bingkai = requestAnimationFrame(maju)
  }
  bingkai = requestAnimationFrame(maju)
  return () => cancelAnimationFrame(bingkai)
}
