// Ruang percobaan untuk Tugas 3. Tugas 5 menggantinya dengan layar bergaya pilihan Ravelino dan teks dua bahasa.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Jawaban } from '../db/berobat.ts'
import { Klinik, type JawabanKlinik } from '../db/klinik.ts'
import { nilai, type Nilai } from '../pasien/nilai.ts'
import { PASIEN, permintaan, type IdPasien, type Pilihan, type Resep } from '../pasien/pasien.ts'
import { Rontgen } from './Rontgen.tsx'

const PASIENNYA: Record<IdPasien, { nama: string; keluhan: string }> = {
  riwayat: { nama: 'Riwayat pesanan', keluhan: 'Seorang pelanggan membuka riwayat pesanannya, lalu menunggu lama.' },
  harian: { nama: 'Penjualan harian', keluhan: 'Laporan satu hari terasa berat, padahal kolom tanggalnya sudah punya indeks.' },
  terbesar: { nama: 'Pesanan terbesar', keluhan: 'Admin hanya minta sepuluh pesanan terbesar yang masih menunggu.' },
  halaman: { nama: 'Halaman belakang', keluhan: 'Halaman pertama daftar pesanan cepat. Makin ke belakang, makin lambat.' },
  kasir: { nama: 'Kasir', keluhan: 'Mencatat 200 pesanan baru terasa berat. Tabelnya punya sepuluh indeks.' },
}
const TULIS: Record<string, string> = {
  teks: 'Bandingkan sebagai teks', antara: 'Pakai BETWEEN', rentang: 'Pakai rentang tanggal',
  balik: 'Hitung dari belakang', lanjut: 'Lanjut dari id terakhir',
}
const JAGA = ['Riwayat pesanan', 'Penjualan harian', 'Pesanan terbesar']
const label = (p: Pilihan) => p.jenis === 'tulis' ? TULIS[p.id] : p.jenis === 'buang' ? p.id : p.sql.replace(/^.*?\(|\)$/g, '')
const angka = (n: number) => n.toLocaleString('id-ID')
const baris = (s: string) => s.split(/[;\n]/).map((x) => x.trim()).filter(Boolean)

type Foto = Extract<Jawaban, { ok: true }>
type Hasil = { foto: Foto; nilai: Nilai } | { tolak: string }

const pesanTolak = (j: Extract<JawabanKlinik, { ok: false }>) => ({
  resep: 'Resep hanya boleh berisi CREATE INDEX atau DROP INDEX, satu per baris.',
  beda: 'Hasilnya berbeda dari query asli. Query boleh ditulis ulang, asalkan hasilnya tetap sama.',
  lama: 'Query ini terlalu lama, jadi dihentikan. Database sedang disiapkan lagi; Anda bisa langsung mencoba resep lain.',
  sql: `Postgres menolak: ${j.tolak.pesan}`,
})[j.tolak.jenis]

function Denyut({ keadaan }: { keadaan: 'sakit' | 'sehat' | 'tunggu' }) {
  const satu = keadaan === 'sehat' ? 'h22l4-6 4 6h6l3 4 5-24 5 30 4-10h8l5-7 5 7h29' : 'h34l3-3 3 3h12l3 5 4-14 4 13 3-4h34'
  return <svg className={`denyut ${keadaan}`} viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true"><path d={`M0 24${satu.repeat(3)}`} /></svg>
}

export function RuangPeriksa() {
  const klinik = useRef<Klinik>(null!)
  const giliran = useRef(0)
  const film = useRef<HTMLElement>(null)
  const [kemajuan, setKemajuan] = useState(0)
  const [no, setNo] = useState(0)
  const [awal, setAwal] = useState<Foto | null>(null)
  const [galat, setGalat] = useState(false)
  const [indeks, setIndeks] = useState('')
  const [query, setQuery] = useState(PASIEN[0].query)
  const [hasil, setHasil] = useState<Hasil | null>(null)
  const [terbuka, setTerbuka] = useState(false)
  const [sibuk, setSibuk] = useState(false)
  const [sembuh, setSembuh] = useState<ReadonlySet<IdPasien>>(new Set())
  const pasien = PASIEN[no]

  const datang = useCallback(async (n: number) => {
    const p = PASIEN[n], saya = ++giliran.current
    setNo(n); setAwal(null); setGalat(false); setIndeks(''); setQuery(p.query); setHasil(null); setTerbuka(false); setSibuk(false)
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
    void datang(0)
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
      setHasil(j.ok ? { foto: j, nilai: nilai(pasien, resep, j) } : { tolak: pesanTolak(j) })
    } catch { if (saya === giliran.current) setGalat(true) }
    if (saya === giliran.current) setSibuk(false)
  }
  const selesai = () => {
    if (!hasil || !('foto' in hasil)) return
    setTerbuka(true)
    if (hasil.nilai.sembuh) setSembuh((s) => new Set(s).add(pasien.id))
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
  const kelompok = [['tambah', 'Tambah indeks'], ['buang', 'Buang indeks'], ['tulis', 'Tulis ulang query']] as const

  return (
    <main>
      <header>
        <h1>Query Clinic</h1>
        <nav aria-label="Pasien">
          {PASIEN.map((p, i) => (
            <button key={p.id} aria-current={i === no || undefined} data-sembuh={sembuh.has(p.id) || undefined} onClick={() => void datang(i)}>
              {sembuh.has(p.id) && <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 5" /></svg>}
              {PASIENNYA[p.id].nama}{sembuh.has(p.id) && <span className="baca"> (sembuh)</span>}
            </button>
          ))}
        </nav>
      </header>

      <section className="keluhan" key={pasien.id}>
        <h2>{PASIENNYA[pasien.id].keluhan}</h2>
        <Denyut keadaan={!awal || sibuk ? 'tunggu' : lulus ? 'sehat' : 'sakit'} />
      </section>

      {galat ? (
        <div className="kabar" role="alert"><p>Postgres tidak bisa disiapkan. Periksa sambungan internet, lalu coba lagi.</p><button className="utama" onClick={() => void datang(no)}>Coba lagi</button></div>
      ) : (
        <>
          <section className="foto" aria-label="Rontgen" ref={film}>
            {awal ? <>
              <Rontgen key={`a${pasien.id}`} judul="Sebelum" hasil={awal.utama} muat={muat} />
              <Rontgen key={`b${pasien.id}`} judul="Sesudah" hasil={foto?.foto.utama ?? null} muat={muat} selesai={selesai} />
            </> : <p className="siap" role="status">{kemajuan < 1 ? `Mengunduh Postgres, ${Math.round(kemajuan * 100)}%` : 'Menyiapkan 100.000 pesanan'}<progress value={kemajuan < 1 ? kemajuan : undefined} /></p>}
          </section>
          <p className="target">Sembuh kalau membaca paling banyak <b>{angka(pasien.target)} blok</b>{pasien.jaga.length > 0 && <>, dan tiga query lain tetap di bawah {angka(pasien.targetJaga)} blok</>}.</p>

          <div className="hasil" aria-live="polite">
            {hasil && 'tolak' in hasil && <p className="cap tolak">{hasil.tolak}</p>}
            {terbuka && foto && <>
              <p className={`cap ${lulus ? 'sembuh' : 'belum'}`}>
                <strong>{lulus ? 'Sembuh' : 'Belum sembuh'}</strong>
                <span>{lulus ? (foto.nilai.ringan ? 'Dengan resep paling ringan.' : 'Masih ada resep dengan indeks lebih sedikit.')
                  : !foto.nilai.utama ? `Masih membaca ${angka(foto.foto.utama.blok)} blok.` : 'Pencatatannya sudah ringan, tetapi query lain jadi lambat.'}</span>
              </p>
              {foto.foto.jaga.length > 0 && <ul className="jaga">{foto.foto.jaga.map((q, i) => <li key={i} data-baik={foto.nilai.jaga[i]}>{JAGA[i]}: {angka(q.blok)} blok, {foto.nilai.jaga[i] ? 'cepat' : 'lambat'}</li>)}</ul>}
            </>}
          </div>

          <form className="resep" onSubmit={(e) => { e.preventDefault(); void beriResep() }}>
            {kelompok.map(([jenis, judul]) => {
              const isi = pasien.pilihan.filter((p) => p.jenis === jenis)
              return isi.length > 0 && <fieldset key={jenis}><legend>{judul}</legend>
                {isi.map((p) => <button type="button" className={`obat ${jenis}`} key={p.id} aria-pressed={dipakai(p)} onClick={() => pilih(p)}>{label(p)}</button>)}
              </fieldset>
            })}
            <label>Resep indeks, satu per baris
              <textarea value={indeks} onChange={(e) => setIndeks(e.target.value)} rows={Math.max(2, terpasang.length)} spellCheck={false} autoCapitalize="off" placeholder="create index on pesanan (…)" />
            </label>
            <label>{pasien.tulis ? 'Query kasir (tidak bisa diubah)' : 'Query'}
              <textarea value={query} onChange={(e) => setQuery(e.target.value)} readOnly={pasien.tulis} rows={query.split('\n').length} spellCheck={false} autoCapitalize="off" />
            </label>
            <button className="utama" disabled={!awal || sibuk}>{sibuk ? 'Memotret ulang…' : 'Beri resep'}</button>
          </form>
        </>
      )}
    </main>
  )
}
