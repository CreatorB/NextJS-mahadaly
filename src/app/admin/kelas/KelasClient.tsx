'use client'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { Plus, Users, ChevronRight, Layers } from 'lucide-react'

export interface KelasRingkas {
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
  jumlahSiswa: number
  jumlahSesi: number
}

export interface PegawaiOpsi {
  id: number
  nama: string
}

export interface ProgramOpsi {
  id: number
  nama: string
}

interface Props {
  kelasAwal: KelasRingkas[]
  pegawai: PegawaiOpsi[]
  program: ProgramOpsi[]
  kiasProgram: ProgramOpsi[]
}

const KARTU = 'rounded-xl border border-gray-200 bg-white p-4'
const INPUT =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-primary'
const TOMBOL =
  'inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50'
const TOMBOL_AWAL =
  'inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50'

export function KelasClient({ kelasAwal, pegawai, program, kiasProgram }: Props) {
  const [kelas, setKelas] = useState<KelasRingkas[]>(kelasAwal)
  const [bukaForm, setBukaForm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    kode: '',
    nama: '',
    prodi: '',
    programId: '',
    kiasProgramId: '',
    tahunPsb: '',
    waliId: '',
  })

  const muatKelas = async () => {
    const res = await fetch('/api/admin/kelas')
    const data = await res.json()
    if (data.success) setKelas(data.data.kelas)
  }

  const simpanKelas = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/kelas', {
        method: 'POST',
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
      toast.success(data.message ?? 'Kelas tersimpan')
      setForm({ kode: '', nama: '', prodi: '', programId: '', kiasProgramId: '', tahunPsb: '', waliId: '' })
      setBukaForm(false)
      await muatKelas()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-brand-primary">Kelas & Roster</h1>
          <p className="text-sm text-gray-600">
            Buat kelas, isi roster Santri dari database, lalu catat absensi per sesi.
          </p>
        </div>
        <button type="button" className={TOMBOL} onClick={() => setBukaForm((v) => !v)}>
          <Plus className="h-4 w-4" />
          Kelas Baru
        </button>
      </div>

      {bukaForm && (
        <div className={KARTU}>
          <h2 className="mb-3 font-semibold text-gray-800">Buat kelas</h2>
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Kode</span>
                <input
                  className={INPUT}
                  value={form.kode}
                  onChange={(e) => setForm((f) => ({ ...f, kode: e.target.value }))}
                  placeholder="Contoh: HKI-A"
                />
              </label>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Nama kelas</span>
                <input
                  className={INPUT}
                  value={form.nama}
                  onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                  placeholder="Contoh: Hukum Keluarga Islam S1"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  placeholder="Contoh: 2026"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Program (Ma&apos;had Aly)</span>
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
            </div>
            <label className="block text-sm text-gray-700">
              <span className="mb-1 block text-xs font-semibold uppercase">Wali kelas</span>
              <select
                className={INPUT}
                value={form.waliId}
                onChange={(e) => setForm((f) => ({ ...f, waliId: e.target.value }))}
              >
                <option value="">-</option>
                {pegawai.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={TOMBOL} onClick={simpanKelas} disabled={loading}>
                {loading ? 'Menyimpan…' : 'Simpan Kelas'}
              </button>
              <button type="button" className={TOMBOL_AWAL} onClick={() => setBukaForm(false)}>
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {kelas.length === 0 ? (
        <div className={KARTU}>
          <p className="text-sm text-gray-600">
            Belum ada kelas. Tekan &ldquo;Kelas Baru&rdquo; untuk membuat kelas pertama.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {kelas.map((k) => (
            <li key={k.id}>
              <Link
                href={`/admin/kelas/${k.id}`}
                className="block rounded-xl border border-gray-200 bg-white p-4 transition hover:border-brand-primary"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block rounded-md bg-brand-primary px-2 py-0.5 text-xs font-bold text-white">
                      {k.kode}
                    </span>
                    <p className="mt-2 font-semibold text-gray-900">{k.nama}</p>
                    <p className="text-xs text-gray-600">
                      {[
                        k.prodi,
                        k.programNama ?? k.kiasProgramNama,
                        k.tahunPsb,
                        k.waliNama ? `Wali: ${k.waliNama}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-gray-400" />
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-1 text-gray-700">
                    <Users className="h-3.5 w-3.5" />
                    {k.jumlahSiswa} Santri
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-1 text-gray-700">
                    <Layers className="h-3.5 w-3.5" />
                    {k.jumlahSesi} sesi
                  </span>
                  {!k.isActive && (
                    <span className="rounded-full bg-amber-100 px-2 py-1 font-semibold text-amber-700">
                      Nonaktif
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
