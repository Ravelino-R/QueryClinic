// Ruang percobaan untuk Tugas 3. Tugas 5 menggantinya dengan layar bergaya pilihan Ravelino.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Jawaban } from '../db/berobat.ts'
import { Klinik, type JawabanKlinik } from '../db/klinik.ts'
import { nilai, type Nilai } from '../pasien/nilai.ts'
import { PASIEN, permintaan, type Pilihan, type Resep } from '../pasien/pasien.ts'
import { berikutnya, catat, terbuka as diterima } from '../permainan/permainan.ts'
import { baca, simpan } from '../permainan/simpanan.ts'
import { angka, bahasaAwal, isi, simpanBahasa, teks, type Bahasa } from '../teks/bahasa.ts'
import { Rontgen } from './Rontgen.tsx'

const baris = (s: string) => s.split(/[;\n]/).map((x) => x.trim()).filter(Boolean)

type Foto = Extract<Jawaban, { ok: true }>
type Tolak = Extract<JawabanKlinik, { ok: false }>['tolak']
type Hasil = { foto: Foto; nilai: Nilai } | { tolak: Tolak }

function Denyut({ keadaan }: { keadaan: 'sakit' | 'sehat' | 'tunggu' }) {
  const satu = keadaan === 'sehat' ? 'h22l4-6 4 6h6l3 4 5-24 5 30 4-10h8l5-7 5 7h29' : 'h34l3-3 3 3h12l3 5 4-14 4 13 3-4h34'
  return <svg className={`denyut ${keadaan}`} viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d={`M0 24${satu.repeat(3)}`} /></svg>
}

export function RuangPeriksa() {
  const klinik = useRef<Klinik>(null!)
  const giliran = useRef(0)
  const film = useRef<HTMLElement>(null)
  const [kemajuan, setKemajuan] = useState(0)
  const [bahasa, setBahasa] = useState<Bahasa>(bahasaAwal)
  const [main, setMain] = useState(baca)
  // Lanjut di pasien pertama yang belum sembuh.
  const [no, setNo] = useState(() => Math.max(0, PASIEN.findIndex((p) => p.id === berikutnya(main))))
  const awalNo = useRef(no)
  const [awal, setAwal] = useState<Foto | null>(null)
  const [galat, setGalat] = useState(false)
  const [indeks, setIndeks] = useState('')
  const [query, setQuery] = useState(PASIEN[no].query)
  const [hasil, setHasil] = useState<Hasil | null>(null)
  const [terbuka, setTerbuka] = useState(false)
  const [sibuk, setSibuk] = useState(false)
  const pasien = PASIEN[no]
  const t = teks[bahasa], cerita = t.pasien[pasien.id]
  const n = (x: number) => angka(x, bahasa)
  const label = (p: Pilihan) => p.jenis === 'tulis' ? t.tulis[p.id as keyof typeof t.tulis] : p.jenis === 'buang' ? p.id : p.sql.replace(/^.*?\(|\)$/g, '')

  useEffect(() => { document.documentElement.lang = bahasa }, [bahasa])
  useEffect(() => simpan(main), [main])

  const datang = useCallback(async (ke: number) => {
    const p = PASIEN[ke], saya = ++giliran.current
    setNo(ke); setAwal(null); setGalat(false); setIndeks(''); setQuery(p.query); setHasil(null); setTerbuka(false); setSibuk(false)
    try {
      await klinik.current.siap(p.indeksAwal)
      if (saya !== giliran.current) return
      const j = await klinik.current.berobat(permintaan(p, { indeks: [] }))
      if (saya !== giliran.current) return
      if (j.ok) setAwal(j); else setGalat(true)
    } catch { if (saya === giliran.current) setGalat(true) }
  }, [])

  useEffect(() => {
    const k = (klinik.current = new Klinik(setKemajuan))
    void datang(awalNo.current)
    return () => { giliran.current++; k.tutup() }
  }, [datang])

  const beriResep = async () => {
    if (sibuk || !awal) return
    const saya = giliran.current
    const resep: Resep = { indeks: baris(indeks), query }
    setSibuk(true); setTerbuka(false); setHasil(null)
    // Di HP tombolnya jauh di bawah film, padahal di filmlah hasilnya muncul.
    if (film.current!.getBoundingClientRect().top < 0) film.current!.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    try {
      const j = await klinik.current.berobat(permintaan(pasien, resep))
      if (saya !== giliran.current) return
      setHasil(j.ok ? { foto: j, nilai: nilai(pasien, resep, j) } : { tolak: j.tolak })
    } catch { if (saya === giliran.current) setGalat(true) }
    if (saya === giliran.current) setSibuk(false)
  }
  const selesai = () => {
    if (!hasil || !('foto' in hasil)) return
    setTerbuka(true)
    if (hasil.nilai.sembuh) setMain((k) => catat(k, pasien.id, hasil.nilai.ringan))
  }

  const gantiBahasa = () => {
    const b = bahasa === 'id' ? 'en' : 'id'
    setBahasa(b)
    simpanBahasa(b)
  }

  const terpasang = baris(indeks)
  const dipakai = (p: Pilihan) => p.jenis === 'tulis' ? query === p.sql : terpasang.includes(p.sql)
  const pilih = (p: Pilihan) => {
    if (p.jenis === 'tulis') return setQuery(dipakai(p) ? pasien.query : p.sql)
    setIndeks((dipakai(p) ? terpasang.filter((x) => x !== p.sql) : [...terpasang, p.sql]).join('\n'))
  }
  const foto = hasil && 'foto' in hasil ? hasil : null
  const lulus = terbuka && !!foto?.nilai.sembuh
  const muat = awal ? (pasien.tulis ? Math.max(awal.utama.blok, foto?.foto.utama.blok ?? 0) : awal.tabel) : 1539
  const kelompok = ['tambah', 'buang', 'tulis'] as const

  return (
    <main>
      <header>
        <h1>Query Clinic</h1>
        <nav aria-label={t.umum.pasien}>
          {PASIEN.map((p, i) => {
            const cara = main.sembuh[p.id], boleh = diterima(main, p.id)
            return (
              <button key={p.id} aria-current={i === no || undefined} disabled={!boleh} onClick={() => void datang(i)}>
                {cara && <svg className="centang" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 5" /></svg>}
                {!boleh && <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 7.5h9v6h-9zM5.5 7.5V5a2.5 2.5 0 0 1 5 0v2.5" /></svg>}
                {t.pasien[p.id].nama}
                {(cara || !boleh) && <span className="baca"> ({!boleh ? t.umum.terkunci : cara === 'ringan' ? t.umum.ringan : t.umum.sembuh})</span>}
              </button>
            )
          })}
        </nav>
        <button className="bahasa" lang={bahasa === 'id' ? 'en' : 'id'} onClick={gantiBahasa}>{t.umum.bahasa}</button>
      </header>

      <section className="keluhan" key={pasien.id}>
        <h2>{cerita.keluhan}</h2>
        <Denyut keadaan={!awal || sibuk ? 'tunggu' : lulus ? 'sehat' : 'sakit'} />
      </section>

      {galat ? (
        <div className="kabar" role="alert"><p>{t.siap.gagal}</p><button className="utama" onClick={() => void datang(no)}>{t.umum.cobaLagi}</button></div>
      ) : (
        <>
          <section className="foto" aria-label={t.rontgen.judul} ref={film}>
            {awal ? <>
              <Rontgen key={`a${pasien.id}`} teks={t.rontgen} bahasa={bahasa} judul={t.rontgen.sebelum} hasil={awal.utama} muat={muat} />
              <Rontgen key={`b${pasien.id}`} teks={t.rontgen} bahasa={bahasa} judul={t.rontgen.sesudah} hasil={foto?.foto.utama ?? null} muat={muat} selesai={selesai} />
            </> : <p className="siap" role="status">{kemajuan < 1 ? isi(t.siap.unduh, { persen: Math.round(kemajuan * 100) }) : t.siap.data}<progress value={kemajuan < 1 ? kemajuan : undefined} /></p>}
          </section>
          <p className="target">{isi(pasien.jaga.length ? t.target.jaga : t.target.utama, { n: n(pasien.target), jaga: n(pasien.targetJaga) })}</p>

          <div className="hasil" aria-live="polite">
            {hasil && 'tolak' in hasil && <p className="cap tolak">{isi(t.tolak[hasil.tolak.jenis], { pesan: hasil.tolak.pesan })}</p>}
            {terbuka && foto && <>
              <p className={`cap ${lulus ? 'sembuh' : 'belum'}`}>
                <strong>{lulus ? t.hasil.sembuh : t.hasil.belum}</strong>
                <span>{lulus ? (foto.nilai.ringan ? t.hasil.ringan : t.hasil.berat)
                  : !foto.nilai.utama ? isi(t.hasil.masih, { n: n(foto.foto.utama.blok) }) : t.hasil.jagaLambat}</span>
              </p>
              {foto.foto.jaga.length > 0 && <ul className="jaga">{foto.foto.jaga.map((q, i) => <li key={i} data-baik={foto.nilai.jaga[i]}>{isi(t.hasil.jaga, { nama: t.pasien[PASIEN[i].id].nama, n: n(q.blok), keadaan: foto.nilai.jaga[i] ? t.hasil.cepat : t.hasil.lambat })}</li>)}</ul>}
              {lulus && <div className="pelajaran"><p>{cerita.pelajaran} <b>{isi(t.hasil.istilah, { istilah: cerita.istilah })}.</b></p>
                {no < PASIEN.length - 1 && <button type="button" className="utama" onClick={() => void datang(no + 1)}>{t.hasil.lanjut}</button>}</div>}
            </>}
          </div>

          <form className="resep" onSubmit={(e) => { e.preventDefault(); void beriResep() }}>
            {kelompok.map((jenis) => {
              const pilihan = pasien.pilihan.filter((p) => p.jenis === jenis)
              return pilihan.length > 0 && <fieldset key={jenis}><legend>{t.resep[jenis]}</legend>
                {pilihan.map((p) => <button type="button" className={`obat ${jenis}`} key={p.id} aria-pressed={dipakai(p)} onClick={() => pilih(p)}>{label(p)}</button>)}
              </fieldset>
            })}
            <p className="redup">{t.resep.tabel}</p>
            <label>{t.resep.indeks}
              <textarea value={indeks} onChange={(e) => setIndeks(e.target.value)} rows={Math.max(2, terpasang.length)} spellCheck={false} autoCapitalize="off" placeholder="create index on pesanan (…)" />
            </label>
            <label>{pasien.tulis ? t.resep.tetap : t.resep.query}
              <textarea value={query} onChange={(e) => setQuery(e.target.value)} readOnly={pasien.tulis} rows={query.split('\n').length} spellCheck={false} autoCapitalize="off" />
            </label>
            <button className="utama" disabled={!awal || sibuk}>{sibuk ? t.resep.sibuk : t.resep.beri}</button>
          </form>
        </>
      )}
    </main>
  )
}
