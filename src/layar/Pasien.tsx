import { useCallback, useEffect, useRef, useState } from 'react'
import type { Jawaban } from '../db/berobat.ts'
import type { JawabanKlinik, Klinik } from '../db/klinik.ts'
import { nilai, type Nilai } from '../pasien/nilai.ts'
import { PASIEN, permintaan, type Pasien as DataPasien, type Pilihan, type Resep } from '../pasien/pasien.ts'
import { REKAMAN } from '../pasien/rekaman.ts'
import { angka, isi, teks, type Bahasa } from '../teks/bahasa.ts'
import type { Keadaan } from './App.tsx'
import { KotakLampu } from './KotakLampu.tsx'
import { Rontgen } from './Rontgen.tsx'
import { tenang } from './tenang.ts'

const TABEL = REKAMAN.riwayat.sebelum.blok
const JENIS = ['tambah', 'buang', 'tulis'] as const
const baris = (s: string) => s.split(/[;\n]/).map((x) => x.trim()).filter(Boolean)

type Foto = Extract<Jawaban, { ok: true }>
type Tolak = Extract<JawabanKlinik, { ok: false }>['tolak']
type Hasil = { foto: Foto; nilai: Nilai } | { tolak: Tolak }

function Denyut({ keadaan }: { keadaan: 'sakit' | 'sehat' | 'tunggu' }) {
  const satu = keadaan === 'sehat' ? 'h22l4-6 4 6h6l3 4 5-24 5 30 4-10h8l5-7 5 7h29' : 'h34l3-3 3 3h12l3 5 4-14 4 13 3-4h34'
  return <svg className={`denyut ${keadaan}`} viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d={`M0 24${satu.repeat(3)}`} /></svg>
}

type Props = {
  pasien: DataPasien
  bahasa: Bahasa
  klinik: Klinik
  /** Keterangan selama Postgres disiapkan, dan kemajuan unduhannya 0..1. */
  status: string
  kemajuan: number
  kabar: (keadaan: Keadaan) => void
  sembuh: (ringan: boolean) => void
  lanjut: { teks: string; kerja: () => void }
}

/** Layar satu pasien. Dipasang ulang (lewat `key`) setiap ganti pasien, jadi keadaannya selalu baru. */
export function Pasien({ pasien, bahasa, klinik, status, kemajuan, kabar, sembuh, lanjut }: Props) {
  const t = teks[bahasa], cerita = t.pasien[pasien.id]
  const n = (x: number) => angka(x, bahasa)
  const film = useRef<HTMLElement>(null)
  const judul = useRef<HTMLHeadingElement>(null)
  const ada = useRef(true)
  const jalan = useRef(false)
  const [awal, setAwal] = useState<Foto | null>(null)
  const [galat, setGalat] = useState(false)
  const [indeks, setIndeks] = useState('')
  const [query, setQuery] = useState(pasien.query)
  const [hasil, setHasil] = useState<Hasil | null>(null)
  const [ke, setKe] = useState(0)
  const [terbuka, setTerbuka] = useState(false)
  const [sibuk, setSibuk] = useState(false)

  const macet = useCallback(() => { setGalat(true); kabar('gagal') }, [kabar])
  const siapkan = useCallback(async () => {
    setGalat(false)
    kabar('tunggu')
    try {
      await klinik.siap(pasien.indeksAwal)
      if (!ada.current) return
      const j = await klinik.berobat(permintaan(pasien, { indeks: [] }))
      if (!ada.current) return
      if (!j.ok) return macet()
      setAwal(j)
      kabar('siap')
    } catch { if (ada.current) macet() }
  }, [klinik, pasien, kabar, macet])

  useEffect(() => {
    ada.current = true
    judul.current!.focus({ preventScroll: true })
    scrollTo({ top: 0, behavior: 'instant' })
    void siapkan()
    return () => { ada.current = false }
  }, [siapkan])

  const beriResep = async () => {
    if (jalan.current || !awal) return
    jalan.current = true
    const resep: Resep = { indeks: baris(indeks), query }
    setSibuk(true); setTerbuka(false); setHasil(null)
    // Di HP tombolnya jauh di bawah film, padahal di filmlah hasilnya muncul.
    if (film.current!.getBoundingClientRect().top < 0) film.current!.scrollIntoView({ behavior: tenang() ? 'instant' : 'smooth' })
    try {
      const j = await klinik.berobat(permintaan(pasien, resep))
      if (!ada.current) return
      setKe((x) => x + 1)
      setHasil(j.ok ? { foto: j, nilai: nilai(pasien, j) } : { tolak: j.tolak })
    } catch { if (ada.current) macet() }
    jalan.current = false
    setSibuk(false)
  }
  const selesai = () => {
    if (!hasil || !('foto' in hasil)) return
    setTerbuka(true)
    if (hasil.nilai.sembuh) sembuh(hasil.nilai.ringan)
  }

  const terpasang = baris(indeks)
  const label = (p: Pilihan) => p.jenis === 'tulis' ? t.tulis[p.id as keyof typeof t.tulis] : p.jenis === 'buang' ? p.id : p.sql.replace(/^.*?\(|\)$/g, '')
  const dipakai = (p: Pilihan) => p.jenis === 'tulis' ? query === p.sql : terpasang.includes(p.sql)
  const pilih = (p: Pilihan) => {
    if (p.jenis === 'tulis') return setQuery(dipakai(p) ? pasien.query : p.sql)
    setIndeks((dipakai(p) ? terpasang.filter((x) => x !== p.sql) : [...terpasang, p.sql]).join('\n'))
  }
  const foto = hasil && 'foto' in hasil ? hasil : null
  const lulus = terbuka && !!foto?.nilai.sembuh
  const muat = (tabel: number, ...blok: number[]) => pasien.tulis ? Math.max(...blok) : tabel
  const [sebelum, sesudah] = [t.rontgen.sebelum.toLowerCase(), t.rontgen.sesudah.toLowerCase()]
  const { sebelum: r1, sesudah: r2 } = REKAMAN[pasien.id]

  return (
    <main>
      <h1 ref={judul} tabIndex={-1}>{cerita.keluhan}</h1>
      <Denyut keadaan={galat || !awal || sibuk ? 'tunggu' : lulus ? 'sehat' : 'sakit'} />

      {galat && <div className="kabar" role="alert"><p>{t.siap.gagal}</p><button type="button" className="utama" onClick={() => { setHasil(null); setAwal(null); void siapkan() }}>{t.umum.cobaLagi}</button><p>{t.siap.rekaman}</p></div>}

      <KotakLampu label={t.rontgen.judul} ref={film}>
        {galat ? <>
          <Rontgen key="r1" teks={t.rontgen} bahasa={bahasa} judul={sebelum} hasil={r1} muat={muat(TABEL, r1.blok)} />
          <Rontgen key="r2" teks={t.rontgen} bahasa={bahasa} judul={sesudah} hasil={r2} muat={muat(TABEL, r1.blok)} />
        </> : awal ? <>
          <Rontgen key="awal" teks={t.rontgen} bahasa={bahasa} judul={sebelum} hasil={awal.utama} muat={muat(awal.tabel, awal.utama.blok, foto?.foto.utama.blok ?? 0)} />
          <Rontgen key={ke} teks={t.rontgen} bahasa={bahasa} judul={sesudah} hasil={foto?.foto.utama ?? null} muat={muat(awal.tabel, awal.utama.blok, foto?.foto.utama.blok ?? 0)} selesai={selesai} />
        </> : <p className="siap" role="status">{status}<progress value={kemajuan < 1 ? kemajuan : undefined} aria-label={status} /></p>}
      </KotakLampu>

      {galat ? <p className="pelajaran">{cerita.pelajaran} <b>{isi(t.hasil.istilah, { istilah: cerita.istilah })}.</b></p> : <>
        <p className="target">{isi(pasien.jaga.length ? t.target.jaga : t.target.utama, { n: n(pasien.target), jaga: n(pasien.targetJaga) })}</p>

        <div className="hasil" aria-live="polite">
          {hasil && 'tolak' in hasil && <p className="tolak">{isi(t.tolak[hasil.tolak.jenis], { pesan: hasil.tolak.pesan })}</p>}
          {terbuka && foto && <>
            <p className={`cap ${lulus ? 'sembuh' : ''}`}>
              <strong>{lulus ? t.hasil.sembuh : t.hasil.belum}</strong>
              <span>{lulus ? (foto.nilai.ringan ? t.hasil.ringan : t.hasil.berat)
                : !foto.nilai.utama ? isi(t.hasil.masih, { n: n(foto.foto.utama.blok) }) : t.hasil.jagaLambat}</span>
            </p>
            {foto.foto.jaga.length > 0 && <ul className="jaga">{foto.foto.jaga.map((q, i) => <li key={i} data-baik={foto.nilai.jaga[i]}>{isi(t.hasil.jaga, { nama: t.pasien[PASIEN[i].id].nama, n: n(q.blok), keadaan: foto.nilai.jaga[i] ? t.hasil.cepat : t.hasil.lambat })}</li>)}</ul>}
            {lulus && <div className="pelajaran"><p>{cerita.pelajaran} <b>{isi(t.hasil.istilah, { istilah: cerita.istilah })}.</b></p>
              <button type="button" className="utama" onClick={lanjut.kerja}>{lanjut.teks}</button></div>}
          </>}
        </div>

        <form className="meja" onSubmit={(e) => { e.preventDefault(); void beriResep() }}>
          <div className="obat">
            {JENIS.map((jenis) => {
              const pilihan = pasien.pilihan.filter((p) => p.jenis === jenis)
              return pilihan.length > 0 && <fieldset key={jenis}><legend>{t.resep[jenis]}</legend>
                {pilihan.map((p) => <button type="button" className={`selotip ${jenis}`} key={p.id} aria-pressed={dipakai(p)} onClick={() => pilih(p)}>{label(p)}</button>)}
              </fieldset>
            })}
            <p className="redup">{t.resep.tabel}</p>
          </div>
          <div className="tulisan">
            <label>{t.resep.indeks}
              <textarea value={indeks} onChange={(e) => setIndeks(e.target.value)} rows={Math.max(2, terpasang.length)} spellCheck={false} autoCapitalize="off" placeholder="create index on pesanan (…)" />
            </label>
            <label>{pasien.tulis ? t.resep.tetap : t.resep.query}
              <textarea value={query} onChange={(e) => setQuery(e.target.value)} readOnly={pasien.tulis} rows={query.split('\n').length} spellCheck={false} autoCapitalize="off" />
            </label>
            <button className="utama" disabled={!awal} aria-disabled={sibuk}>{sibuk ? t.resep.sibuk : t.resep.beri}</button>
          </div>
        </form>
      </>}
    </main>
  )
}
