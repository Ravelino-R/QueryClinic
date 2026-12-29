import { useEffect, useRef, useState } from 'react'
import { Klinik } from '../db/klinik.ts'
import { PASIEN, type IdPasien } from '../pasien/pasien.ts'
import { berikutnya, catat, terbuka } from '../permainan/permainan.ts'
import { baca, simpan } from '../permainan/simpanan.ts'
import { bahasaAwal, isi, simpanBahasa, teks, type Bahasa } from '../teks/bahasa.ts'
import { Pasien } from './Pasien.tsx'
import { Pembuka } from './Pembuka.tsx'
import { Rapor } from './Rapor.tsx'

export type Keadaan = 'tunggu' | 'siap' | 'gagal'
type Layar = 'pembuka' | 'rapor' | IdPasien

export function App() {
  const [bahasa, setBahasa] = useState<Bahasa>(bahasaAwal)
  const [main, setMain] = useState(baca)
  const [layar, setLayar] = useState<Layar>('pembuka')
  const [kemajuan, setKemajuan] = useState(0)
  const [keadaan, setKeadaan] = useState<Keadaan>('tunggu')
  const [klinik, setKlinik] = useState<Klinik | null>(null)
  const cara = useRef<HTMLDialogElement>(null)
  const deret = useRef<HTMLElement>(null)
  const giliran = useRef(berikutnya(main) ?? PASIEN[0].id)
  const t = teks[bahasa]

  useEffect(() => { document.documentElement.lang = bahasa; document.title = t.umum.judul }, [bahasa, t])
  useEffect(() => simpan(main), [main])
  useEffect(() => {
    // Di HP deretnya bisa digeser, jadi pasien yang sedang dibuka dibawa ke tengah.
    const n = deret.current!, b = n.querySelector<HTMLElement>('[aria-current]')
    if (b) n.scrollLeft = b.offsetLeft - (n.clientWidth - b.clientWidth) / 2
  }, [layar])
  useEffect(() => {
    // Disiapkan di belakang selama pembuka dibaca. Kalau gagal, layar pasien mencoba lagi dan memberi tahu.
    const k = new Klinik(setKemajuan)
    setKlinik(k)
    let ada = true
    k.siap(PASIEN.find((p) => p.id === giliran.current)!.indeksAwal).then(() => setKeadaan('siap'), () => { if (ada) setKeadaan('gagal') })
    return () => { ada = false; k.tutup() }
  }, [])

  const gantiBahasa = () => {
    const b = bahasa === 'id' ? 'en' : 'id'
    setBahasa(b)
    simpanBahasa(b)
  }
  const bukaCara = () => {
    cara.current!.showModal()
    cara.current!.querySelector('h2')!.focus() // bukan tombol Tutup, yang letaknya di paling bawah
  }
  const berikut = berikutnya(main)
  const no = PASIEN.findIndex((p) => p.id === layar)
  const status = keadaan === 'gagal' ? t.siap.gagal : keadaan === 'siap' && layar === 'pembuka' ? t.siap.siap : kemajuan < 1 ? isi(t.siap.unduh, { persen: Math.round(kemajuan * 100) }) : t.siap.data
  const sesudah = no < PASIEN.length - 1
    ? { teks: t.hasil.lanjut, kerja: () => setLayar(PASIEN[no + 1].id) }
    : { teks: t.pembuka.rapor, kerja: () => setLayar('rapor') }

  return (
    <>
      <header>
        <button type="button" className="merek" aria-current={layar === 'pembuka' ? 'page' : undefined} onClick={() => setLayar('pembuka')}>Query Clinic</button>
        <nav aria-label={t.umum.pasien} ref={deret}>
          {PASIEN.map((p) => {
            const hasil = main.sembuh[p.id], boleh = keadaan === 'gagal' || terbuka(main, p.id)
            return (
              <button type="button" key={p.id} aria-current={p.id === layar ? 'page' : undefined} disabled={!boleh} data-lampu={hasil ? 'hijau' : boleh ? 'merah' : 'mati'} onClick={() => setLayar(p.id)}>
                {t.pasien[p.id].nama}
                {(hasil || !boleh) && <span className="baca"> ({!boleh ? t.umum.terkunci : hasil === 'ringan' ? t.umum.ringan : t.umum.sembuh})</span>}
              </button>
            )
          })}
          {!berikut && <button type="button" data-lampu="hijau" aria-current={layar === 'rapor' ? 'page' : undefined} onClick={() => setLayar('rapor')}>{t.umum.rapor}</button>}
        </nav>
        <div className="alat">
          <button type="button" className="tautan" onClick={bukaCara}>{t.umum.cara}</button>
          <button type="button" className="tautan" lang={bahasa === 'id' ? 'en' : 'id'} onClick={gantiBahasa}>{t.umum.bahasa}</button>
        </div>
      </header>

      {layar === 'pembuka' ? <Pembuka bahasa={bahasa} status={status} tombol={!berikut ? t.pembuka.rapor : berikut === PASIEN[0].id ? t.pembuka.mulai : t.pembuka.lanjut} mulai={() => setLayar(berikut ?? 'rapor')} />
        : layar === 'rapor' ? <Rapor bahasa={bahasa} main={main} buka={setLayar} />
        : klinik && <Pasien key={layar} pasien={PASIEN[no]} bahasa={bahasa} klinik={klinik} status={status} kemajuan={kemajuan} kabar={setKeadaan}
            sembuh={(ringan) => setMain((k) => catat(k, layar, ringan))} lanjut={sesudah} />}

      <dialog ref={cara} aria-labelledby="cara" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        <div>
          <h2 id="cara" tabIndex={-1}>{t.cara.judul}</h2>
          {Object.values(t.cara.bagian).map((b, i) => <section key={i}><h3>{b.judul}</h3><p>{b.isi}</p></section>)}
          <a href={`${import.meta.env.BASE_URL}lisensi.txt`}>{t.cara.lisensi}</a>
          <button type="button" className="utama" onClick={() => cara.current!.close()}>{t.umum.tutup}</button>
        </div>
      </dialog>
    </>
  )
}
