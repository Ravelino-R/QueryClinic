import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { angka, isi, type Bahasa, type Teks } from '../teks/bahasa.ts'
import { perbesar, sinari, tata } from './film.ts'
import { tenang } from './tenang.ts'

type Foto = { blok: number; letak: number[] | null }
type Props = { teks: Teks['rontgen']; bahasa: Bahasa; judul: string; hasil: Foto | null; muat: number; tinggi?: number; selesai?: () => void }

/** Satu lembar film. `hasil` null berarti belum difoto. `muat` adalah jumlah kotak di film. */
export function Rontgen({ teks: t, bahasa, judul, hasil, muat, tinggi = 210, selesai }: Props) {
  const kanvas = useRef<HTMLCanvasElement>(null)
  const lensa = useRef<HTMLCanvasElement>(null)
  const hitung = useRef<HTMLElement>(null)
  const bagian = useRef(0)
  const beres = useRef(selesai)
  beres.current = selesai
  const [titik, setTitik] = useState<{ n: number; x: number; y: number } | null>(null)
  const tulis = useRef(() => {})
  tulis.current = () => { if (hasil) hitung.current!.textContent = angka(Math.round(hasil.blok * bagian.current), bahasa) }
  const nyala = useMemo(() => new Set(hasil ? hasil.letak ?? Array.from({ length: hasil.blok }, (_, i) => i) : []), [hasil])

  // Layout effect: pengamat harus berhenti sebelum kanvasnya dicopot, karena pencopotan juga mengubah ukuran.
  useLayoutEffect(() => {
    let lebar = 0, batal = () => {}
    // Hanya foto pertama yang dianimasikan; perubahan ukuran layar cukup digambar ulang.
    const amati = new ResizeObserver(([e]) => {
      if (Math.round(e.contentRect.width) === lebar) return
      const pertama = !lebar
      lebar = Math.round(e.contentRect.width)
      batal()
      batal = sinari(kanvas.current!, muat, tinggi, nyala, !hasil || !pertama || tenang(), (p) => {
        if (!hasil) return
        bagian.current = p
        tulis.current()
        if (p === 1) beres.current?.()
      })
    })
    amati.observe(kanvas.current!)
    return () => { amati.disconnect(); batal() }
  }, [hasil, muat, tinggi, nyala])

  useEffect(() => tulis.current(), [bahasa])

  const kolom = () => tata(muat, kanvas.current!.clientWidth, tinggi)
  const intip = (e: PointerEvent) => {
    if (!hasil?.letak) return
    const kotak = kanvas.current!.getBoundingClientRect(), { kolom: k, sisi } = kolom()
    const x = e.clientX - kotak.left, y = e.clientY - kotak.top
    const n = Math.floor(y / sisi) * k + Math.floor(x / sisi)
    setTitik(x >= 0 && y >= 0 && x < k * sisi && n < muat ? { n, x, y } : null)
  }
  useEffect(() => { if (titik) perbesar(lensa.current!, muat, kolom().kolom, titik.n, nyala) })

  const lain = hasil?.letak ? hasil.blok - hasil.letak.length : 0
  return (
    <figure className="film" data-foto={hasil ? 'ada' : 'kosong'}>
      <div className="lembar" onPointerMove={intip} onPointerDown={intip} onPointerLeave={() => setTitik(null)}>
        <canvas ref={kanvas} aria-hidden="true" /><i className="sinar" />
      </div>
      {titik && <div className="lensa" aria-hidden="true" style={{ left: titik.x, top: titik.y }}>
        <canvas ref={lensa} /><span>{isi(t.lensa, { n: angka(titik.n + 1, bahasa) })}, {nyala.has(titik.n) ? t.dibaca : t.tidak}</span>
      </div>}
      <figcaption>
        {hasil ? <><b className="angka" ref={hitung} aria-hidden="true" /><b className="baca">{angka(hasil.blok, bahasa)}</b> <span>{t.blok}, {judul}</span></> : <span className="belum">{t.belum}</span>}
        {hasil && <small>{hasil.letak ? isi(lain > 0 ? t.kotakLain : t.kotak, { n: angka(hasil.letak.length, bahasa), lain: angka(lain, bahasa) }) : t.tanpaLetak}</small>}
      </figcaption>
    </figure>
  )
}
