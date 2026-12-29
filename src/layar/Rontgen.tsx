import { useEffect, useMemo, useRef } from 'react'
import type { Rontgen as Hasil } from '../db/berobat.ts'
import { sinari } from './film.ts'

const angka = (n: number) => Math.round(n).toLocaleString('id-ID')
const tenang = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** `hasil` null berarti belum difoto. `muat` adalah jumlah kotak di film. */
export function Rontgen({ judul, hasil, muat, selesai }: { judul: string; hasil: Hasil | null; muat: number; selesai?: () => void }) {
  const kanvas = useRef<HTMLCanvasElement>(null)
  const teks = useRef<HTMLElement>(null)
  const beres = useRef(selesai)
  beres.current = selesai
  const nyala = useMemo(() => new Set(hasil ? hasil.letak ?? Array.from({ length: hasil.blok }, (_, i) => i) : []), [hasil])

  useEffect(() => {
    let lebar = 0, batal = () => {}
    // Hanya foto pertama yang dianimasikan; perubahan ukuran layar cukup digambar ulang.
    const amati = new ResizeObserver(([e]) => {
      if (Math.round(e.contentRect.width) === lebar) return
      const pertama = !lebar
      lebar = Math.round(e.contentRect.width)
      batal()
      batal = sinari(kanvas.current!, muat, nyala, !hasil || !pertama || tenang(), (p) => {
        if (!hasil) return
        teks.current!.textContent = angka(hasil.blok * p)
        if (p === 1) beres.current?.()
      })
    })
    amati.observe(kanvas.current!)
    return () => { amati.disconnect(); batal() }
  }, [hasil, muat, nyala])

  const lain = hasil?.letak ? hasil.blok - hasil.letak.length : 0
  return (
    <figure className="film" data-foto={hasil ? 'ada' : 'kosong'}>
      <div className="lembar"><canvas ref={kanvas} aria-hidden="true" /><i className="sinar" /></div>
      <figcaption>
        <span>{judul}</span>
        {hasil ? <span className="blok"><b ref={teks} aria-hidden="true">0</b><b className="baca">{angka(hasil.blok)}</b> blok dibaca</span> : <span className="blok">Belum difoto</span>}
        {hasil && <small>{hasil.letak ? `${angka(hasil.letak.length)} kotak tabel${lain > 0 ? `, ditambah ${angka(lain)} kali membaca indeks atau kotak yang sama` : ''}` : 'Tiap kotak adalah satu kali baca, bukan letaknya di tabel'}</small>}
      </figcaption>
    </figure>
  )
}
