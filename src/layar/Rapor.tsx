import { useEffect, useRef } from 'react'
import { PASIEN, type IdPasien } from '../pasien/pasien.ts'
import { REKAMAN } from '../pasien/rekaman.ts'
import type { Kemajuan } from '../permainan/permainan.ts'
import { angka, isi, teks, type Bahasa } from '../teks/bahasa.ts'
import { KotakLampu } from './KotakLampu.tsx'
import { Rontgen } from './Rontgen.tsx'

const TABEL = REKAMAN.riwayat.sebelum.blok

export function Rapor({ bahasa, main, buka }: { bahasa: Bahasa; main: Kemajuan; buka: (id: IdPasien) => void }) {
  const t = teks[bahasa], judul = useRef<HTMLHeadingElement>(null)
  useEffect(() => { judul.current!.focus({ preventScroll: true }); scrollTo({ top: 0, behavior: 'instant' }) }, [])
  return (
    <main className="rapor">
      <h1 ref={judul} tabIndex={-1}>{t.rapor.judul}</h1>
      <p className="isi">{t.rapor.isi}</p>
      <KotakLampu label={t.umum.rapor}>
        {PASIEN.map(({ id }) => {
          const { sebelum, sesudah } = REKAMAN[id], c = t.pasien[id]
          return (
            <article key={id}>
              <Rontgen teks={t.rontgen} bahasa={bahasa} judul={t.rontgen.sesudah.toLowerCase()} hasil={sesudah} muat={sebelum.letak ? TABEL : sebelum.blok} tinggi={150} />
              <div>
                <h2>{c.nama}</h2>
                <p>{isi(t.rapor.blok, { a: angka(sebelum.blok, bahasa), b: angka(sesudah.blok, bahasa) })}. {isi(t.hasil.istilah, { istilah: c.istilah })}.</p>
                <p className="lencana" data-ringan={main.sembuh[id] === 'ringan'}>{main.sembuh[id] === 'ringan' ? t.rapor.ringan : t.rapor.biasa}</p>
                <button type="button" className="tautan" onClick={() => buka(id)}>{isi(t.rapor.ulang, { nama: c.nama })}</button>
              </div>
            </article>
          )
        })}
      </KotakLampu>
    </main>
  )
}
