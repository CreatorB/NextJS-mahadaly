'use client'
import { useState } from 'react'
import { toast } from 'sonner'
import { Download, FileSpreadsheet, FileText, RefreshCw, Save } from 'lucide-react'

export interface KelasOpsi {
  id: number
  kode: string
  nama: string
  jumlahSiswa: number
}

export interface RekapSesi {
  sesiId: number
  tanggal: string
  jamMulai: string
  jamSelesai: string
  materi: string
  pengajarNama: string | null
  kelasId: number | null
  kelasNama: string | null
  statusSesi: string
  libur: boolean
  labelSesi: string
  total: number
  hadir: number
  izin: number
  sakit: number
  alpa: number
  belum: number
}

export interface RekapSiswa {
  sumber: 'santri' | 'kias'
  siswaId: number
  nama: string
  nis: string
  kelasId: number | null
  kelasNama: string | null
  total: number
  hadir: number
  izin: number
  sakit: number
  alpa: number
  belum: number
  persenHadir: number
}

export interface Ringkasan {
  total: number
  hadir: number
  izin: number
  sakit: number
  alpa: number
  belum: number
  persenHadir: number
}

export interface RekapAwal {
  dari: string
  sampai: string
  sesi: RekapSesi[]
  siswa: RekapSiswa[]
  ringkasan: Ringkasan
}

export interface SesiSiapAlpa {
  sesiId: number
  tanggal: string
  jamMulai: string
  jamSelesai: string
  materi: string
  kelasId: number | null
  kelasNama: string | null
  total: number
  belum: number
}

interface Props {
  kelasAwal: KelasOpsi[]
  rekapAwal: RekapAwal
  siapAlpaAwal: SesiSiapAlpa[]
  pengaturanAwal: { batasAlpaHari: number; autoSimpanAlpa: boolean }
}

const KARTU = 'rounded-xl border border-gray-200 bg-white p-4'
const INPUT =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-primary'
const TOMBOL_AWAL =
  'inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50'

function bulanDariRentang(dari: string): string {
  return dari.slice(0, 7)
}

export function RekapAbsensiClient({
  kelasAwal,
  rekapAwal,
  siapAlpaAwal,
  pengaturanAwal,
}: Props) {
  const [kelas, setKelas] = useState<KelasOpsi[]>(kelasAwal)
  const [kelasId, setKelasId] = useState('')
  const [bulan, setBulan] = useState(bulanDariRentang(rekapAwal.dari))
  const [rekap, setRekap] = useState<RekapAwal>(rekapAwal)
  const [loading, setLoading] = useState(false)

  const [siapAlpa, setSiapAlpa] = useState<SesiSiapAlpa[]>(siapAlpaAwal)
  const [terpilihAlpa, setTerpilihAlpa] = useState<Record<number, boolean>>({})
  const [batasAlpaHari, setBatasAlpaHari] = useState(String(pengaturanAwal.batasAlpaHari))
  const [autoSimpanAlpa, setAutoSimpanAlpa] = useState(pengaturanAwal.autoSimpanAlpa)
  const [memuatAlpa, setMemuatAlpa] = useState(false)

  const muatSiapAlpa = async (bulanPakai: string, kelasPakai: string) => {
    setMemuatAlpa(true)
    try {
      const params = new URLSearchParams({ bulan: bulanPakai })
      if (kelasPakai) params.set('kelasId', kelasPakai)
      const res = await fetch(`/api/admin/absensi-siswa/alpa?${params.toString()}`)
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal memuat sesi siap alpa')
        return
      }
      setSiapAlpa(data.data.sesi)
      setBatasAlpaHari(String(data.data.pengaturan.batasAlpaHari))
      setAutoSimpanAlpa(Boolean(data.data.pengaturan.autoSimpanAlpa))
      setTerpilihAlpa({})
    } finally {
      setMemuatAlpa(false)
    }
  }

  const simpanPengaturan = async () => {
    setMemuatAlpa(true)
    try {
      const res = await fetch('/api/admin/absensi-siswa/alpa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batasAlpaHari: Number(batasAlpaHari),
          autoSimpanAlpa,
        }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menyimpan pengaturan alpa')
        return
      }
      toast.success(data.message ?? 'Pengaturan alpa disimpan')
      await muatSiapAlpa(bulan, kelasId)
    } finally {
      setMemuatAlpa(false)
    }
  }

  const simpanAlpa = async () => {
    const sesiIds = Object.entries(terpilihAlpa)
      .filter(([, v]) => v)
      .map(([kunci]) => Number(kunci))
    if (!sesiIds.length) {
      toast.error('Pilih minimal satu sesi.')
      return
    }
    setMemuatAlpa(true)
    try {
      const res = await fetch('/api/admin/absensi-siswa/alpa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sesiIds }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menyimpan alpa')
        return
      }
      toast.success(data.message ?? 'Catatan alpa disimpan')
      await muatRekap()
    } finally {
      setMemuatAlpa(false)
    }
  }

  const muatRekap = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ bulan })
      if (kelasId) params.set('kelasId', kelasId)
      const res = await fetch(`/api/admin/absensi-siswa?${params.toString()}`)
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal memuat rekap')
        return
      }
      setRekap(data.data.rekap)
      setKelas(data.data.kelas)
      await muatSiapAlpa(bulan, kelasId)
    } finally {
      setLoading(false)
    }
  }

  const urlEkspor = (format: string) => {
    const params = new URLSearchParams({ format, bulan })
    if (kelasId) params.set('kelasId', kelasId)
    return `/api/admin/absensi-siswa/export?${params.toString()}`
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-brand-primary">Rekap Absensi Siswa</h1>
        <p className="text-sm text-gray-600">
          Kehadiran per sesi dan per Santri. Hari libur tidak dihitung sebagai alpa.
        </p>
      </div>

      <div className={KARTU}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Kelas</span>
            <select
              className={INPUT}
              value={kelasId}
              onChange={(e) => setKelasId(e.target.value)}
            >
              <option value="">Semua kelas</option>
              {kelas.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.kode} - {k.nama}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Bulan</span>
            <input
              type="month"
              className={INPUT}
              value={bulan}
              onChange={(e) => setBulan(e.target.value)}
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
            onClick={muatRekap}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4" />
            {loading ? 'Memuat…' : 'Tampilkan'}
          </button>
          <a href={urlEkspor('csv')} className={TOMBOL_AWAL} download>
            <FileText className="h-4 w-4" />
            Export CSV
          </a>
          <a href={urlEkspor('xls')} className={TOMBOL_AWAL} download>
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel
          </a>
        </div>
        <p className="mt-2 text-xs text-gray-600">
          Periode {rekap.dari} sampai {rekap.sampai}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['Hadir', rekap.ringkasan.hadir, 'text-green-700'],
          ['Izin', rekap.ringkasan.izin, 'text-blue-700'],
          ['Sakit', rekap.ringkasan.sakit, 'text-amber-700'],
          ['Alpa', rekap.ringkasan.alpa, 'text-red-700'],
          ['Belum', rekap.ringkasan.belum, 'text-gray-600'],
          ['Hadir (%)', `${rekap.ringkasan.persenHadir}%`, 'text-brand-primary'],
        ].map(([label, nilai, warna]) => (
          <div key={String(label)} className={`${KARTU} text-center`}>
            <p className={`text-lg font-bold ${warna}`}>{String(nilai)}</p>
            <p className="text-xs text-gray-600">{String(label)}</p>
          </div>
        ))}
      </div>

      <div className={KARTU}>
        <h2 className="mb-1 font-semibold text-gray-800">Belum Absen Jadi Alpa</h2>
        <p className="mb-3 text-xs text-gray-600">
          Sesi yang lewat batas H+{batasAlpaHari} hari dan masih ada siswa tanpa catatan bisa
          disimpan jadi alpa. Hari libur tidak pernah dihitung alpa.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Batas alpa (hari)</span>
            <input
              type="number"
              min={0}
              max={30}
              className={INPUT}
              value={batasAlpaHari}
              onChange={(e) => setBatasAlpaHari(e.target.value)}
            />
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm text-gray-700">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={autoSimpanAlpa}
              onChange={(e) => setAutoSimpanAlpa(e.target.checked)}
            />
            Simpan otomatis tanpa tombol
          </label>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className={TOMBOL_AWAL}
            onClick={simpanPengaturan}
            disabled={memuatAlpa}
          >
            <Save className="h-4 w-4" />
            Simpan Pengaturan
          </button>
          <button type="button" className={TOMBOL_AWAL} onClick={simpanAlpa} disabled={memuatAlpa}>
            <Save className="h-4 w-4" />
            Simpan Terpilih Jadi Alpa
          </button>
        </div>

        {siapAlpa.length === 0 ? (
          <p className="mt-3 text-sm text-gray-600">
            Tidak ada sesi yang melewati batas alpa pada periode ini.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-gray-200 rounded-lg border border-gray-200">
            {siapAlpa.map((s) => (
              <li key={s.sesiId} className="flex items-start gap-3 p-3">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 shrink-0"
                  checked={terpilihAlpa[s.sesiId] ?? false}
                  onChange={(e) =>
                    setTerpilihAlpa((t) => ({ ...t, [s.sesiId]: e.target.checked }))
                  }
                  aria-label={`Pilih sesi ${s.materi}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-900">{s.materi}</p>
                  <p className="truncate text-xs text-gray-600">
                    {s.tanggal} · {s.jamMulai}-{s.jamSelesai} · {s.kelasNama ?? '-'}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                  {s.belum} belum
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={KARTU}>
        <h2 className="mb-3 font-semibold text-gray-800">Rekap per sesi ({rekap.sesi.length})</h2>
        {rekap.sesi.length === 0 ? (
          <p className="text-sm text-gray-600">Belum ada sesi pada periode ini.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 bg-brand-surface">
                <tr>
                  {['Tanggal', 'Jam', 'Materi', 'Kelas', 'Hadir', 'Izin', 'Sakit', 'Alpa', 'Belum'].map(
                    (h) => (
                      <th key={h} className="px-3 py-2 text-left font-semibold text-gray-700">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {rekap.sesi.map((s) => (
                  <tr key={s.sesiId} className="border-b border-gray-100">
                    <td className="px-3 py-2 whitespace-nowrap">{s.tanggal}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {s.jamMulai}-{s.jamSelesai}
                    </td>
                    <td className="px-3 py-2">
                      {s.labelSesi}
                      {s.libur && (
                        <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                          libur
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">{s.kelasNama ?? '-'}</td>
                    <td className="px-3 py-2 font-semibold text-green-700">{s.hadir}</td>
                    <td className="px-3 py-2 text-blue-700">{s.izin}</td>
                    <td className="px-3 py-2 text-amber-700">{s.sakit}</td>
                    <td className="px-3 py-2 text-red-700">{s.alpa}</td>
                    <td className="px-3 py-2 text-gray-600">{s.belum}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={KARTU}>
        <h2 className="mb-3 font-semibold text-gray-800">Rekap per Santri ({rekap.siswa.length})</h2>
        {rekap.siswa.length === 0 ? (
          <p className="text-sm text-gray-600">Belum ada data Santri pada periode ini.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 bg-brand-surface">
                <tr>
                  {['Nama', 'NIS', 'Kelas', 'Hadir', 'Izin', 'Sakit', 'Alpa', 'Belum', 'Total', '%'].map(
                    (h) => (
                      <th key={h} className="px-3 py-2 text-left font-semibold text-gray-700">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {rekap.siswa.map((s) => (
                  <tr key={`${s.sumber}-${s.siswaId}`} className="border-b border-gray-100">
                    <td className="px-3 py-2">{s.nama}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{s.nis || '-'}</td>
                    <td className="px-3 py-2">{s.kelasNama ?? '-'}</td>
                    <td className="px-3 py-2 font-semibold text-green-700">{s.hadir}</td>
                    <td className="px-3 py-2 text-blue-700">{s.izin}</td>
                    <td className="px-3 py-2 text-amber-700">{s.sakit}</td>
                    <td className="px-3 py-2 text-red-700">{s.alpa}</td>
                    <td className="px-3 py-2 text-gray-600">{s.belum}</td>
                    <td className="px-3 py-2">{s.total}</td>
                    <td className="px-3 py-2 font-semibold text-brand-primary">{s.persenHadir}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="flex items-center gap-1.5 text-xs text-gray-500">
        <Download className="h-3.5 w-3.5" />
        Setiap export dicatat di jejak export absensi.
      </p>
    </div>
  )
}
