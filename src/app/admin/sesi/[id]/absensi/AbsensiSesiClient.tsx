'use client'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, CheckCircle2, Lock, Save, Users } from 'lucide-react'

export interface SesiAbsensi {
  sesiId: number
  tanggal: string
  jamMulai: string
  jamSelesai: string
  materi: string
  statusSesi: string
  kelasId: number | null
  kelasNama: string | null
  pengajarNama: string | null
  libur: boolean
  catatan: string | null
}

export interface SiswaAbsensi {
  rosterId: number
  sumber: 'santri' | 'kias'
  siswaId: number
  nama: string
  nis: string
  status: string
  metode: string | null
  keterangan: string | null
  jamMasuk: string | null
  dicatatOleh: string | null
}

interface Props {
  sesi: SesiAbsensi
  siswaAwal: SiswaAbsensi[]
}

const STATUS: Array<{ nilai: string; label: string; kelas: string }> = [
  { nilai: 'hadir', label: 'Hadir', kelas: 'bg-green-100 text-green-700 border-green-300' },
  { nilai: 'izin', label: 'Izin', kelas: 'bg-blue-100 text-blue-700 border-blue-300' },
  { nilai: 'sakit', label: 'Sakit', kelas: 'bg-amber-100 text-amber-700 border-amber-300' },
  { nilai: 'alpa', label: 'Alpa', kelas: 'bg-red-100 text-red-700 border-red-300' },
]

const KARTU = 'rounded-xl border border-gray-200 bg-white p-4'
const INPUT =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-primary'
const TOMBOL =
  'inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50'
const TOMBOL_AWAL =
  'inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50'

export function AbsensiSesiClient({ sesi, siswaAwal }: Props) {
  const [siswa, setSiswa] = useState<SiswaAbsensi[]>(siswaAwal)
  const [status, setStatus] = useState<Record<string, string>>(() =>
    Object.fromEntries(siswaAwal.map((s) => [`${s.sumber}:${s.siswaId}`, s.status])),
  )
  const [keterangan, setKeterangan] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      siswaAwal.filter((s) => s.keterangan).map((s) => [`${s.sumber}:${s.siswaId}`, s.keterangan ?? '']),
    ),
  )
  const [loading, setLoading] = useState(false)

  const kunci = (s: SiswaAbsensi) => `${s.sumber}:${s.siswaId}`

  const hitung = useMemo(() => {
    const c = { hadir: 0, izin: 0, sakit: 0, alpa: 0, belum: 0 }
    for (const s of siswa) {
      const v = status[kunci(s)] ?? 'belum'
      if (v in c) c[v as keyof typeof c] += 1
    }
    return c
  }, [siswa, status])

  const tandaiSemuaHadir = () => {
    const baru: Record<string, string> = {}
    for (const s of siswa) baru[kunci(s)] = 'hadir'
    setStatus(baru)
  }

  const setStatusSatu = (s: SiswaAbsensi, nilai: string) => {
    setStatus((st) => ({ ...st, [kunci(s)]: nilai }))
  }

  const simpan = async () => {
    const catatan = siswa
      .map((s) => ({
        sumber: s.sumber,
        siswaId: s.siswaId,
        status: status[kunci(s)] ?? 'belum',
        keterangan: keterangan[kunci(s)] ?? null,
      }))
      .filter((c) => c.status !== 'belum')

    if (!catatan.length) {
      toast.error('Belum ada status absensi yang diubah.')
      return
    }

    const kurangAlasan = catatan.filter(
      (c) => (c.status === 'izin' || c.status === 'sakit') && !String(c.keterangan ?? '').trim(),
    )
    if (kurangAlasan.length) {
      toast.error('Alasan izin atau sakit wajib diisi.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`/api/admin/sesi/${sesi.sesiId}/absensi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ catatan }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menyimpan absensi')
        return
      }
      toast.success(data.message ?? 'Absensi tersimpan')
      if (data.data.gagal?.length) {
        toast.error(`${data.data.gagal.length} baris gagal disimpan.`)
      }
      const ulang = await fetch(`/api/admin/sesi/${sesi.sesiId}/absensi`)
      const dataUlang = await ulang.json()
      if (dataUlang.success) {
        setSiswa(dataUlang.data.sesi.siswa)
        setStatus(
          Object.fromEntries(
            dataUlang.data.sesi.siswa.map((s: SiswaAbsensi) => [
              `${s.sumber}:${s.siswaId}`,
              s.status,
            ]),
          ),
        )
        setKeterangan(
          Object.fromEntries(
            dataUlang.data.sesi.siswa
              .filter((s: SiswaAbsensi) => s.keterangan)
              .map((s: SiswaAbsensi) => [`${s.sumber}:${s.siswaId}`, s.keterangan ?? '']),
          ),
        )
      }
    } finally {
      setLoading(false)
    }
  }

  const tutupSesi = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/sesi/${sesi.sesiId}/tutup`, { method: 'POST' })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menutup sesi')
        return
      }
      toast.success(data.message ?? 'Sesi ditutup')
      const ulang = await fetch(`/api/admin/sesi/${sesi.sesiId}/absensi`)
      const dataUlang = await ulang.json()
      if (dataUlang.success) {
        setSiswa(dataUlang.data.sesi.siswa)
        setStatus(
          Object.fromEntries(
            dataUlang.data.sesi.siswa.map((s: SiswaAbsensi) => [
              `${s.sumber}:${s.siswaId}`,
              s.status,
            ]),
          ),
        )
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <Link
        href={sesi.kelasId ? `/admin/kelas/${sesi.kelasId}` : '/admin/kelas'}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali
      </Link>

      <div className={KARTU}>
        <h1 className="text-xl font-bold text-brand-primary">{sesi.materi}</h1>
        <p className="text-sm text-gray-600">
          {sesi.tanggal} · {sesi.jamMulai}-{sesi.jamSelesai}
        </p>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-gray-100 px-2 py-1 text-gray-700">
            {sesi.kelasNama ?? 'Tanpa kelas'}
          </span>
          {sesi.pengajarNama && (
            <span className="rounded-full bg-gray-100 px-2 py-1 text-gray-700">
              Pengajar: {sesi.pengajarNama}
            </span>
          )}
          <span className="rounded-full bg-gray-100 px-2 py-1 text-gray-700">
            Status sesi: {sesi.statusSesi}
          </span>
          {sesi.libur && (
            <span className="rounded-full bg-amber-100 px-2 py-1 font-semibold text-amber-700">
              Kelas tidak dilaksanakan
            </span>
          )}
        </div>
      </div>

      <div className={KARTU}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold text-gray-800">
            <Users className="h-4 w-4" />
            Roster ({siswa.length})
          </h2>
          <button type="button" className={TOMBOL_AWAL} onClick={tandaiSemuaHadir} disabled={!siswa.length}>
            <CheckCircle2 className="h-4 w-4" />
            Tandai semua hadir
          </button>
        </div>

        <div className="mb-3 grid grid-cols-3 gap-2 text-center text-xs sm:grid-cols-5">
          {[
            ['Hadir', hitung.hadir, 'text-green-700'],
            ['Izin', hitung.izin, 'text-blue-700'],
            ['Sakit', hitung.sakit, 'text-amber-700'],
            ['Alpa', hitung.alpa, 'text-red-700'],
            ['Belum', hitung.belum, 'text-gray-600'],
          ].map(([label, nilai, warna]) => (
            <div key={String(label)} className="rounded-lg bg-brand-surface p-2">
              <p className={`font-bold ${warna}`}>{String(nilai)}</p>
              <p className="text-gray-600">{String(label)}</p>
            </div>
          ))}
        </div>

        {siswa.length === 0 ? (
          <p className="text-sm text-gray-600">
            Roster kosong. Sesi ini belum punya kelas, atau kelasnya belum diisi Santri.
          </p>
        ) : (
          <ul className="space-y-3">
            {siswa.map((s) => {
              const k = kunci(s)
              const nilai = status[k] ?? 'belum'
              return (
                <li key={s.rosterId} className="rounded-lg border border-gray-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-900">{s.nama}</p>
                      <p className="truncate text-xs text-gray-600">
                        {s.nis || '-'} · {s.sumber === 'kias' ? 'KIAS' : 'Ma&apos;had Aly'}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        nilai === 'hadir'
                          ? 'bg-green-100 text-green-700'
                          : nilai === 'izin'
                            ? 'bg-blue-100 text-blue-700'
                            : nilai === 'sakit'
                              ? 'bg-amber-100 text-amber-700'
                              : nilai === 'alpa'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {nilai}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {STATUS.map((st) => (
                      <button
                        key={st.nilai}
                        type="button"
                        onClick={() => setStatusSatu(s, st.nilai)}
                        className={`min-h-[44px] rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                          nilai === st.nilai ? st.kelas : 'border-gray-200 bg-white text-gray-600'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                  {(nilai === 'izin' || nilai === 'sakit') && (
                    <input
                      className={`${INPUT} mt-2`}
                      value={keterangan[k] ?? ''}
                      onChange={(e) => setKeterangan((kk) => ({ ...kk, [k]: e.target.value }))}
                      placeholder="Alasan izin / sakit (wajib)"
                      aria-label={`Alasan ${s.nama}`}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="sticky bottom-0 flex flex-wrap gap-2 bg-brand-surface p-3">
        <button type="button" className={TOMBOL} onClick={simpan} disabled={loading}>
          <Save className="h-4 w-4" />
          {loading ? 'Menyimpan…' : 'Simpan Absensi'}
        </button>
        <button type="button" className={TOMBOL_AWAL} onClick={tutupSesi} disabled={loading}>
          <Lock className="h-4 w-4" />
          Tutup Sesi
        </button>
      </div>
    </div>
  )
}
