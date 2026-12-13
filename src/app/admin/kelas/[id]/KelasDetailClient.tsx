'use client'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  ArrowLeft,
  CalendarPlus,
  Download,
  FileSpreadsheet,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'

export interface KelasDetail {
  id: number
  kode: string
  nama: string
  prodi: string | null
  programId: number | null
  programNama: string | null
  kiasProgramId: number | null
  kiasProgramNama: string | null
  tahunPsb: string | null
  waliId: number | null
  waliNama: string | null
  isActive: boolean
}

export interface RosterItem {
  rosterId: number
  sumber: 'santri' | 'kias'
  siswaId: number
  nama: string
  nis: string
}

export interface PegawaiOpsi {
  id: number
  nama: string
}

export interface ProgramOpsi {
  id: number
  nama: string
}

export interface SesiItem {
  id: number
  tanggal: string
  jamMulai: string
  jamSelesai: string
  materi: string
  status: string
}

interface Props {
  kelas: KelasDetail
  rosterAwal: RosterItem[]
  pegawai: PegawaiOpsi[]
  program: ProgramOpsi[]
  kiasProgram: ProgramOpsi[]
  sesi: SesiItem[]
  defaultDari: string
  defaultSampai: string
}

interface HasilCari {
  sumber: 'santri' | 'kias'
  id: number
  nama: string
  nis: string
  kelasId: number | null
  kelasNama: string | null
  sudahDiKelas: boolean
}

interface BarisGagal {
  baris: number
  nama: string
  nis: string
  alasan: string
}

const KARTU = 'rounded-xl border border-gray-200 bg-white p-4'
const INPUT =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-primary'
const TOMBOL =
  'inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50'
const TOMBOL_AWAL =
  'inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50'

export function KelasDetailClient({
  kelas,
  rosterAwal,
  pegawai,
  program,
  kiasProgram,
  sesi,
  defaultDari,
  defaultSampai,
}: Props) {
  const router = useRouter()
  const [kelasData, setKelasData] = useState<KelasDetail>(kelas)
  const [roster, setRoster] = useState<RosterItem[]>(rosterAwal)
  const [bukaUbah, setBukaUbah] = useState(false)
  const [loading, setLoading] = useState(false)

  const [form, setForm] = useState({
    kode: kelas.kode,
    nama: kelas.nama,
    prodi: kelas.prodi ?? '',
    programId: kelas.programId ? String(kelas.programId) : '',
    kiasProgramId: kelas.kiasProgramId ? String(kelas.kiasProgramId) : '',
    tahunPsb: kelas.tahunPsb ?? '',
    waliId: kelas.waliId ? String(kelas.waliId) : '',
  })

  const [cari, setCari] = useState('')
  const [sumberCari, setSumberCari] = useState('')
  const [hasilCari, setHasilCari] = useState<HasilCari[]>([])
  const [terpilih, setTerpilih] = useState<Record<string, boolean>>({})
  const [mencari, setMencari] = useState(false)
  const [pesanCari, setPesanCari] = useState('')

  const [berkas, setBerkas] = useState<File | null>(null)
  const [laporanImpor, setLaporanImpor] = useState<{ berhasil: number; gagal: BarisGagal[] } | null>(null)

  const [rentang, setRentang] = useState({
    dari: defaultDari,
    sampai: defaultSampai,
  })
  const [pratinjau, setPratinjau] = useState<{
    akanDibuat: number
    sudahAda: number
    libur: string[]
    polaTidakCocok: number
    contoh: Array<{ tanggal: string; jamMulai: string; jamSelesai: string; materi: string }>
  } | null>(null)
  const [memuatPola, setMemuatPola] = useState(false)

  const jumlahTerpilih = useMemo(() => Object.values(terpilih).filter(Boolean).length, [terpilih])

  const pilihSemuaHasil = () => {
    const baru: Record<string, boolean> = {}
    for (const h of hasilCari) baru[`${h.sumber}:${h.id}`] = true
    return baru
  }

  const muatKelas = async () => {
    const res = await fetch(`/api/admin/kelas/${kelas.id}`)
    const data = await res.json()
    if (!data.success) return
    const k = data.data.kelas
    setKelasData(k)
    setForm({
      kode: k.kode,
      nama: k.nama,
      prodi: k.prodi ?? '',
      programId: k.programId ? String(k.programId) : '',
      kiasProgramId: k.kiasProgramId ? String(k.kiasProgramId) : '',
      tahunPsb: k.tahunPsb ?? '',
      waliId: k.waliId ? String(k.waliId) : '',
    })
  }

  const muatRoster = async () => {
    const res = await fetch(`/api/admin/kelas/${kelas.id}/roster`)
    const data = await res.json()
    if (data.success) setRoster(data.data.roster)
  }

  const simpanKelas = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/kelas/${kelas.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kode: form.kode,
          nama: form.nama,
          prodi: form.prodi || null,
          programId: form.programId ? Number(form.programId) : null,
          kiasProgramId: form.kiasProgramId ? Number(form.kiasProgramId) : null,
          tahunPsb: form.tahunPsb || null,
          waliId: form.waliId ? Number(form.waliId) : null,
        }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menyimpan kelas')
        return
      }
      toast.success(data.message ?? 'Kelas diperbarui')
      setBukaUbah(false)
      await muatKelas()
    } finally {
      setLoading(false)
    }
  }

  const gantiWali = async (waliId: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/kelas/${kelas.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ waliId: waliId ? Number(waliId) : null }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal mengganti wali kelas')
        return
      }
      toast.success(data.message ?? 'Wali kelas diperbarui')
      await muatKelas()
    } finally {
      setLoading(false)
    }
  }

  const jalankanCari = async () => {
    const q = cari.trim()
    if (q.length < 2) {
      setPesanCari('Masukkan minimal 2 huruf atau angka.')
      setHasilCari([])
      return
    }
    setMencari(true)
    setPesanCari('')
    try {
      const params = new URLSearchParams({ q })
      if (sumberCari) params.set('sumber', sumberCari)
      const res = await fetch(`/api/admin/santri/cari?${params.toString()}`)
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal mencari Santri')
        return
      }
      setHasilCari(data.data.hasil)
      setPesanCari(data.message ?? '')
      setTerpilih({})
    } finally {
      setMencari(false)
    }
  }

  const tambahTerpilih = async () => {
    const anggota = Object.entries(terpilih)
      .filter(([, v]) => v)
      .map(([kunci]) => {
        const [sumber, id] = kunci.split(':')
        return { sumber, id: Number(id) }
      })
    if (!anggota.length) {
      toast.error('Pilih minimal satu Santri.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/kelas/${kelas.id}/roster`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anggota }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menambah Santri')
        return
      }
      toast.success(data.message ?? 'Santri ditambahkan')
      if (data.data.gagal?.length) {
        toast.error(`${data.data.gagal.length} Santri gagal ditambahkan.`)
      }
      setTerpilih({})
      await muatRoster()
      await muatKelas()
    } finally {
      setLoading(false)
    }
  }

  const hapusAnggota = async (rosterId: number) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/kelas/${kelas.id}/roster?rosterId=${rosterId}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menghapus Santri')
        return
      }
      toast.success(data.message ?? 'Santri dihapus dari roster')
      await muatRoster()
      await muatKelas()
    } finally {
      setLoading(false)
    }
  }

  const imporExcel = async () => {
    if (!berkas) {
      toast.error('Pilih berkas Excel dulu.')
      return
    }
    setLoading(true)
    try {
      const formData = new FormData()
      formData.append('file', berkas)
      const res = await fetch(`/api/admin/kelas/${kelas.id}/impor`, {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal mengimpor berkas')
        setLaporanImpor(null)
        return
      }
      setLaporanImpor({ berhasil: data.data.berhasil.length, gagal: data.data.gagal })
      toast.success(data.message ?? 'Impor selesai')
      await muatRoster()
      await muatKelas()
    } finally {
      setLoading(false)
    }
  }

  const cekPola = async () => {
    setMemuatPola(true)
    try {
      const res = await fetch(`/api/admin/kelas/${kelas.id}/generate-sesi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...rentang, preview: true }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal membaca pola jadwal')
        return
      }
      setPratinjau(data.data)
    } finally {
      setMemuatPola(false)
    }
  }

  const buatSesi = async () => {
    setMemuatPola(true)
    try {
      const res = await fetch(`/api/admin/kelas/${kelas.id}/generate-sesi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rentang),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal membuat sesi dari pola')
        return
      }
      toast.success(data.message ?? 'Sesi dibuat dari pola mingguan')
      setPratinjau(null)
      router.refresh()
    } finally {
      setMemuatPola(false)
    }
  }

  return (
    <div className="space-y-4">
      <Link
        href="/admin/kelas"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Semua kelas
      </Link>

      <div className={KARTU}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-block rounded-md bg-brand-primary px-2 py-0.5 text-xs font-bold text-white">
              {kelasData.kode}
            </span>
            <h1 className="mt-2 text-xl font-bold text-gray-900">{kelasData.nama}</h1>
            <p className="text-sm text-gray-600">
              {[
                kelasData.prodi,
                kelasData.programNama ?? kelasData.kiasProgramNama,
                kelasData.tahunPsb,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <button type="button" className={TOMBOL_AWAL} onClick={() => setBukaUbah((v) => !v)}>
            Ubah Kelas
          </button>
        </div>

        <div className="mt-3">
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Wali kelas</span>
            <select
              className={INPUT}
              value={form.waliId}
              disabled={loading}
              onChange={(e) => {
                setForm((f) => ({ ...f, waliId: e.target.value }))
                void gantiWali(e.target.value)
              }}
            >
              <option value="">-</option>
              {pegawai.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                </option>
              ))}
            </select>
          </label>
        </div>

        {bukaUbah && (
          <div className="mt-4 space-y-3 border-t border-gray-200 pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Kode</span>
                <input
                  className={INPUT}
                  value={form.kode}
                  onChange={(e) => setForm((f) => ({ ...f, kode: e.target.value }))}
                />
              </label>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Nama kelas</span>
                <input
                  className={INPUT}
                  value={form.nama}
                  onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                />
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Prodi</span>
                <input
                  className={INPUT}
                  value={form.prodi}
                  onChange={(e) => setForm((f) => ({ ...f, prodi: e.target.value }))}
                />
              </label>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Tahun PSB</span>
                <input
                  className={INPUT}
                  value={form.tahunPsb}
                  onChange={(e) => setForm((f) => ({ ...f, tahunPsb: e.target.value }))}
                />
              </label>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Program (MA)</span>
                <select
                  className={INPUT}
                  value={form.programId}
                  onChange={(e) => setForm((f) => ({ ...f, programId: e.target.value }))}
                >
                  <option value="">-</option>
                  {program.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-sm text-gray-700">
              <span className="mb-1 block text-xs font-semibold uppercase">Program (KIAS)</span>
              <select
                className={INPUT}
                value={form.kiasProgramId}
                onChange={(e) => setForm((f) => ({ ...f, kiasProgramId: e.target.value }))}
              >
                <option value="">-</option>
                {kiasProgram.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={TOMBOL} onClick={simpanKelas} disabled={loading}>
                {loading ? 'Menyimpan…' : 'Simpan Perubahan'}
              </button>
              <button type="button" className={TOMBOL_AWAL} onClick={() => setBukaUbah(false)}>
                Batal
              </button>
            </div>
          </div>
        )}
      </div>

      <div className={KARTU}>
        <h2 className="mb-1 flex items-center gap-2 font-semibold text-gray-800">
          <UserPlus className="h-4 w-4" />
          Tambah Santri dari Database
        </h2>
        <p className="mb-3 text-xs text-gray-600">
          Cari berdasarkan nama atau NIS, centang beberapa Santri, lalu masukkan sekaligus.
        </p>

        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              className={INPUT}
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void jalankanCari()
              }}
              placeholder="Cari nama atau NIS…"
              aria-label="Cari Santri"
            />
            <select
              className="w-32 shrink-0 rounded-lg border border-gray-300 px-2 py-2 text-sm"
              value={sumberCari}
              onChange={(e) => setSumberCari(e.target.value)}
              aria-label="Jenis Santri"
            >
              <option value="">Semua</option>
              <option value="santri">Ma&apos;had Aly</option>
              <option value="kias">KIAS</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={TOMBOL} onClick={jalankanCari} disabled={mencari}>
              <Search className="h-4 w-4" />
              {mencari ? 'Mencari…' : 'Cari'}
            </button>
            {hasilCari.length > 0 && (
              <button type="button" className={TOMBOL} onClick={tambahTerpilih} disabled={loading}>
                <UserPlus className="h-4 w-4" />
                Masukkan {jumlahTerpilih} terpilih
              </button>
            )}
          </div>
          {pesanCari && <p className="text-xs text-gray-600">{pesanCari}</p>}
        </div>

        {hasilCari.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className={TOMBOL_AWAL} onClick={() => setTerpilih(pilihSemuaHasil())}>
              Pilih semua ({hasilCari.length})
            </button>
            <button type="button" className={TOMBOL_AWAL} onClick={() => setTerpilih({})}>
              Batalkan pilihan
            </button>
            <span className="text-xs text-gray-600">{jumlahTerpilih} Santri dipilih</span>
          </div>
        )}

        {hasilCari.length > 0 && (
          <ul className="mt-3 divide-y divide-gray-200 rounded-lg border border-gray-200">
            {hasilCari.map((h) => {
              const kunci = `${h.sumber}:${h.id}`
              return (
                <li key={kunci} className="flex items-start gap-3 p-3">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4"
                    checked={terpilih[kunci] ?? false}
                    onChange={(e) => setTerpilih((t) => ({ ...t, [kunci]: e.target.checked }))}
                    aria-label={`Pilih ${h.nama}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900">{h.nama}</p>
                    <p className="truncate text-xs text-gray-600">
                      {h.nis || '-'} · {h.sumber === 'kias' ? 'KIAS' : 'Ma&apos;had Aly'}
                      {h.kelasNama ? ` · kelas ${h.kelasNama}` : ''}
                    </p>
                  </div>
                  {h.sudahDiKelas && (
                    <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">
                      sudah ada
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className={KARTU}>
        <h2 className="mb-1 flex items-center gap-2 font-semibold text-gray-800">
          <FileSpreadsheet className="h-4 w-4" />
          Impor dari Excel
        </h2>
        <p className="mb-3 text-xs text-gray-600">
          Kolom yang dipakai: Nama, NIS, dan opsional Jenis (HKI atau KIAS). Baris pertama
         (header) wajib.
        </p>
        <div className="space-y-2">
          <input
            type="file"
            accept=".csv,.xls,.xlsx"
            onChange={(e) => setBerkas(e.target.files?.[0] ?? null)}
            className="block w-full text-sm"
            aria-label="Berkas Excel"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={TOMBOL} onClick={imporExcel} disabled={loading || !berkas}>
              {loading ? 'Mengimpor…' : 'Impor Berkas'}
            </button>
            <a href="/api/admin/kelas/template?format=xls" className={TOMBOL_AWAL} download>
              <Download className="h-4 w-4" />
              Unduh Template
            </a>
            <a href="/api/admin/kelas/template?format=csv" className={TOMBOL_AWAL} download>
              <Download className="h-4 w-4" />
              Template CSV
            </a>
          </div>
        </div>

        {laporanImpor && (
          <div className="mt-3 rounded-lg border border-gray-200 p-3">
            <p className="text-sm font-semibold text-gray-800">
              {laporanImpor.berhasil} baris berhasil, {laporanImpor.gagal.length} baris gagal.
            </p>
            {laporanImpor.gagal.length > 0 && (
              <ul className="mt-2 space-y-1">
                {laporanImpor.gagal.map((g, i) => (
                  <li key={`${g.baris}-${i}`} className="text-xs text-red-700">
                    Baris {g.baris} ({g.nama || g.nis || '-'}): {g.alasan}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className={KARTU}>
        <h2 className="mb-1 flex items-center gap-2 font-semibold text-gray-800">
          <CalendarPlus className="h-4 w-4" />
          Buat Sesi dari Pola Mingguan
        </h2>
        <p className="mb-3 text-xs text-gray-600">
          Sesi dibuat mengikuti pola jadwal per pekan. Hari libur dilewati, dan sesi yang sudah
          ada tidak dibuat ulang.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Dari tanggal</span>
            <input
              type="date"
              className={INPUT}
              value={rentang.dari}
              onChange={(e) => setRentang((r) => ({ ...r, dari: e.target.value }))}
            />
          </label>
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Sampai tanggal</span>
            <input
              type="date"
              className={INPUT}
              value={rentang.sampai}
              onChange={(e) => setRentang((r) => ({ ...r, sampai: e.target.value }))}
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={TOMBOL_AWAL} onClick={cekPola} disabled={memuatPola}>
            <Search className="h-4 w-4" />
            Cek Dulu
          </button>
          <button type="button" className={TOMBOL} onClick={buatSesi} disabled={memuatPola}>
            <CalendarPlus className="h-4 w-4" />
            {memuatPola ? 'Memproses…' : 'Buat Sesi'}
          </button>
        </div>

        {pratinjau && (
          <div className="mt-3 rounded-lg border border-gray-200 p-3 text-sm">
            <p className="font-semibold text-gray-800">{pratinjau.akanDibuat} sesi akan dibuat.</p>
            <ul className="mt-1 space-y-0.5 text-xs text-gray-600">
              <li>{pratinjau.sudahAda} sesi sudah ada dan dilewati.</li>
              <li>{pratinjau.libur.length} tanggal libur dilewati.</li>
              {pratinjau.polaTidakCocok > 0 && (
                <li>{pratinjau.polaTidakCocok} baris pola tidak cocok dengan kelas ini.</li>
              )}
            </ul>
            {pratinjau.contoh.length > 0 && (
              <ul className="mt-2 space-y-0.5 text-xs text-gray-700">
                {pratinjau.contoh.map((c) => (
                  <li key={`${c.tanggal}-${c.jamMulai}-${c.materi}`}>
                    {c.tanggal} · {c.jamMulai}-{c.jamSelesai} · {c.materi}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className={KARTU}>
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-gray-800">
          <Users className="h-4 w-4" />
          Roster Kelas ({roster.length} Santri)
        </h2>
        {roster.length === 0 ? (
          <p className="text-sm text-gray-600">Roster masih kosong. Tambahkan Santri di atas.</p>
        ) : (
          <ul className="divide-y divide-gray-200">
            {roster.map((r) => (
              <li key={r.rosterId} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-900">{r.nama}</p>
                  <p className="truncate text-xs text-gray-600">
                    {r.nis || '-'} · {r.sumber === 'kias' ? 'KIAS' : 'Ma&apos;had Aly'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => hapusAnggota(r.rosterId)}
                  disabled={loading}
                  className="shrink-0 rounded-lg p-2 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                  aria-label={`Hapus ${r.nama}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={KARTU}>
        <h2 className="mb-3 font-semibold text-gray-800">Sesi kelas ini ({sesi.length})</h2>
        {sesi.length === 0 ? (
          <p className="text-sm text-gray-600">
            Belum ada sesi. Buat sesi di menu Jadwal lalu pilih kelas master ini.
          </p>
        ) : (
          <ul className="divide-y divide-gray-200">
            {sesi.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-900">{s.materi}</p>
                  <p className="truncate text-xs text-gray-600">
                    {s.tanggal} · {s.jamMulai}-{s.jamSelesai} · {s.status}
                  </p>
                </div>
                <Link
                  href={`/admin/sesi/${s.id}/absensi`}
                  className="shrink-0 rounded-lg bg-brand-primary px-3 py-2 text-xs font-medium text-white"
                >
                  Catat Absensi
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
