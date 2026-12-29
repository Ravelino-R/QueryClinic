import { useState } from 'react'
import { REKAMAN } from '../pasien/rekaman.ts'
import { teks, type Bahasa } from '../teks/bahasa.ts'
import { KotakLampu } from './KotakLampu.tsx'
import { Rontgen } from './Rontgen.tsx'

const TABEL = REKAMAN.riwayat.sebelum.blok

/** Bisa dimainkan sebelum Postgres siap, karena memakai rekaman. */
export function Pembuka({ bahasa, status, tombol, mulai }: { bahasa: Bahasa; status: string; tombol: string; mulai: () => void }) {
  const t = teks[bahasa]
  const [indeks, setIndeks] = useState(false)
  return (
    <main className="pembuka">
      <h1>{t.pembuka.judul}</h1>
      <p className="isi">{t.pembuka.isi} {t.rontgen.kaca}</p>
      <div className="aksi">
        <button type="button" className="selotip" aria-pressed={indeks} onClick={() => setIndeks(!indeks)}>{indeks ? t.pembuka.lepas : t.pembuka.pasang}</button>
        <button type="button" className="utama" onClick={mulai}>{tombol}</button>
      </div>
      <KotakLampu label={t.rontgen.judul}>
        <Rontgen key={String(indeks)} teks={t.rontgen} bahasa={bahasa} judul={(indeks ? t.rontgen.sesudah : t.rontgen.sebelum).toLowerCase()} hasil={indeks ? REKAMAN.riwayat.sesudah : REKAMAN.riwayat.sebelum} muat={TABEL} tinggi={270} />
      </KotakLampu>
      <p className="isi">{t.pembuka.janji} <span className="status" role="status">{status}</span></p>
    </main>
  )
}
