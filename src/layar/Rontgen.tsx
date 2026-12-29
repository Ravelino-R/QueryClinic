import { useEffect, useMemo, useRef } from 'react'
import type { Rontgen as Hasil } from '../db/berobat.ts'
import { angka, isi, type Bahasa, type Teks } from '../teks/bahasa.ts'
import { sinari } from './film.ts'

const tenang = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** `hasil` null berarti belum difoto. `muat` adalah jumlah kotak di film. */
export function Rontgen({ teks: t, bahasa, judul, hasil, muat, selesai }: { teks: Teks['rontgen']; bahasa: Bahasa; judul: string; hasil: Hasil | null; muat: number; selesai?: () => void }) {
  const kanvas = useRef<HTMLCanvasElement>(null)
  const hitung = useRef<HTMLElement>(null)
  const bagian = useRef(0)
  const beres = useRef(selesai)
  beres.current = selesai
  const tulis = useRef(() => {})
  tulis.current = () => { if (hasil) hitung.current!.textContent = angka(Math.round(hasil.blok * bagian.current), bahasa) }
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
        bagian.current = p
        tulis.current()
        if (p === 1) beres.current?.()
      })
    })
    amati.observe(kanvas.current!)
    return () => { amati.disconnect(); batal() }
  }, [hasil, muat, nyala])

  useEffect(() => tulis.current(), [bahasa])

  const lain = hasil?.letak ? hasil.blok - hasil.letak.length : 0
  return (
    <figure className="film" data-foto={hasil ? 'ada' : 'kosong'}>
      <div className="lembar"><canvas ref={kanvas} aria-hidden="true" /><i className="sinar" /></div>
      <figcaption>
        <span>{judul}</span>
        {hasil ? <span className="blok"><b ref={hitung} aria-hidden="true" /><b className="baca">{angka(hasil.blok, bahasa)}</b> {t.blok}</span> : <span className="blok">{t.belum}</span>}
        {hasil && <small>{hasil.letak ? isi(lain > 0 ? t.kotakLain : t.kotak, { n: angka(hasil.letak.length, bahasa), lain: angka(lain, bahasa) }) : t.tanpaLetak}</small>}
      </figcaption>
    </figure>
  )
}
