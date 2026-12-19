'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Loader2, Plus, Save, Trash2 } from 'lucide-react'
import { NAMA_HARI } from '@/lib/hari'
import {
  bulanDariTanggal,
  formatBulan,
  labelRentangPekan,
  peekBerjalan,
  rentangPekan,
} from '@/lib/minggu'
import { tanggalHariIniWib } from '@/lib/wib'

interface PegawaiOpsi {
  id: number
  nama: string
  jabatan: string | null
}

interface KelasOpsi {
  id: number
  kode: string
  nama: string
}

interface Pola {
  id: number
  pekan: number
  hari: number
  jamMulai: string
  jamSelesai: string
  materi: string
  pengajarId: number | null
  pengajar: { id: number; nama: string; jabatan: string | null } | null
  prodi: string | null
  kelas: string | null
  daring: boolean
  catatan: string | null
  tampil: boolean
}

const KARTU = 'rounded-xl border border-gray-200 bg-white p-4'
const INPUT =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-primary'
const TOMBOL =
  'inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-sm font-medium text-white transition hover:opacity-90'
const TOMBOL_ABU =
  'inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50'

const PEKAN = [1, 2, 3, 4]

async function ambilPola(): Promise<Pola[]> {
  const res = await fetch('/api/admin/jadwal-materi')
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !json.success) {
    throw new Error(json.message ?? 'Gagal memuat pola jadwal')
  }
  return json.data.jadwal ?? []
}

/**
 * Tab "Pola Jadwal": pola jadwal mingguan per pekan (1-4).
 *
 * Satu baris = satu sesi (hari + jam + materi + pengajar). Pola berlaku
 * berulang tiap bulan, jadi admin cukup isi sekali untuk tiap pekan.
 */
export function PolaJadwalPanel({
  pegawai,
  kelasOpsi,
}: {
  pegawai: PegawaiOpsi[]
  kelasOpsi: KelasOpsi[]
}) {
  const [pola, setPola] = useState<Pola[]>([])
  const [memuat, setMemuat] = useState(true)
  const [menyimpan, setMenyimpan] = useState(false)
  const hariIni = useMemo(() => tanggalHariIniWib(), [])
  const bulan = useMemo(() => bulanDariTanggal(hariIni), [hariIni])
  const peekAktif = useMemo(() => peekBerjalan(hariIni), [hariIni])
  const daftarPekan = useMemo(() => rentangPekan(bulan), [bulan])
  const [form, setForm] = useState({
    id: 0,
    pekan: peekAktif ?? 1,
    hari: 5,
    jamMulai: '07:30',
    jamSelesai: '08:45',
    materi: '',
    pengajarId: '',
    prodi: '',
    kelas: '',
    daring: false,
    catatan: '',
    tampil: true,
  })

  const muat = async () => {
    try {
      setPola(await ambilPola())
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal memuat pola jadwal')
    }
  }

  useEffect(() => {
    let batal = false
    const jalankan = async () => {
      try {
        const data = await ambilPola()
        if (batal) return
        setPola(data)
      } catch (e) {
        if (batal) return
        toast.error(e instanceof Error ? e.message : 'Gagal memuat pola jadwal')
      } finally {
        if (!batal) setMemuat(false)
      }
    }
    void jalankan()
    return () => {
      batal = true
    }
  }, [])

  const simpan = async () => {
    if (!form.materi.trim()) {
      toast.error('Isi materi dulu.')
      return
    }
    setMenyimpan(true)
    try {
      const body = {
        id: form.id || undefined,
        pekan: form.pekan,
        hari: form.hari,
        jamMulai: form.jamMulai,
        jamSelesai: form.jamSelesai,
        materi: form.materi.trim(),
        pengajarId: form.pengajarId ? Number(form.pengajarId) : null,
        prodi: form.prodi.trim() || null,
        kelas: form.kelas.trim() || null,
        daring: form.daring,
        catatan: form.catatan.trim() || null,
        tampil: form.tampil,
      }
      const res = await fetch(
        form.id ? `/api/admin/jadwal-materi/${form.id}` : '/api/admin/jadwal-materi',
        {
          method: form.id ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      )
      const json = await res.json()
      if (!res.ok || !json.success) {
        toast.error(json.message ?? 'Gagal menyimpan')
        return
      }
      toast.success(json.message ?? 'Tersimpan')
      setForm((f) => ({ ...f, id: 0, materi: '', catatan: '', pengajarId: '' }))
      await muat()
    } catch {
      toast.error('Terjadi kesalahan jaringan')
    } finally {
      setMenyimpan(false)
    }
  }

  const hapus = async (id: number, materi: string) => {
    if (!window.confirm(`Hapus pola jadwal "${materi}"?`)) return
    const res = await fetch(`/api/admin/jadwal-materi/${id}`, { method: 'DELETE' })
    const json = await res.json()
    if (!res.ok || !json.success) {
      toast.error(json.message ?? 'Gagal menghapus')
      return
    }
    toast.success(json.message ?? 'Dihapus')
    await muat()
  }

  const isiUlang = (p: Pola) => {
    setForm({
      id: p.id,
      pekan: p.pekan,
      hari: p.hari,
      jamMulai: p.jamMulai,
      jamSelesai: p.jamSelesai,
      materi: p.materi,
      pengajarId: p.pengajarId ? String(p.pengajarId) : '',
      prodi: p.prodi ?? '',
      kelas: p.kelas ?? '',
      daring: p.daring,
      catatan: p.catatan ?? '',
      tampil: p.tampil,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="space-y-4">
      <div className={KARTU}>
        <h2 className="mb-3 font-semibold text-gray-800">
          {form.id ? 'Ubah pola jadwal' : 'Tambah pola jadwal per pekan'}
        </h2>
        <p className="mb-4 text-sm text-gray-500">
          Pola berlaku berulang tiap bulan: pekan 1-4 mengikuti putaran kalender (minggu ke-5 masuk
          pekan 1). Jadwal halaman publik dihitung dari pola ini.
        </p>

        <div className="mb-4 rounded-lg bg-brand-surface p-3 text-xs text-gray-700">
          <p className="mb-1 font-semibold">Pemetaan pekan bulan {formatBulan(bulan)}</p>
          <ul className="space-y-0.5">
            {daftarPekan.map((r) => (
              <li key={r.pekan} className={r.pekan === peekAktif ? 'font-semibold text-brand-primary' : ''}>
                Pekan {r.pekan}: {labelRentangPekan(r.pekan, bulan, true)}
                {r.pekan === peekAktif ? ' (minggu berjalan)' : ''}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Pekan</span>
            <select
              value={form.pekan}
              onChange={(e) => setForm((f) => ({ ...f, pekan: Number(e.target.value) }))}
              className={INPUT}
            >
              {PEKAN.map((p) => (
                <option key={p} value={p}>
                  Pekan {p} ({labelRentangPekan(p, bulan, false, true)})
                  {p === peekAktif ? ' - minggu berjalan' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Hari</span>
            <select
              value={form.hari}
              onChange={(e) => setForm((f) => ({ ...f, hari: Number(e.target.value) }))}
              className={INPUT}
            >
              {NAMA_HARI.map((h, i) => (
                <option key={h} value={i}>
                  {h}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Materi</span>
            <input
              value={form.materi}
              onChange={(e) => setForm((f) => ({ ...f, materi: e.target.value }))}
              className={INPUT}
              placeholder="mis. Ushul Fikih"
            />
          </label>

          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Jam mulai</span>
            <input
              value={form.jamMulai}
              onChange={(e) => setForm((f) => ({ ...f, jamMulai: e.target.value }))}
              className={INPUT}
              placeholder="07:30"
            />
          </label>

          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Jam selesai</span>
            <input
              value={form.jamSelesai}
              onChange={(e) => setForm((f) => ({ ...f, jamSelesai: e.target.value }))}
              className={INPUT}
              placeholder="08:45"
            />
          </label>

          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Pengajar</span>
            <select
              value={form.pengajarId}
              onChange={(e) => setForm((f) => ({ ...f, pengajarId: e.target.value }))}
              className={INPUT}
            >
              <option value="">- belum ditentukan -</option>
              {pegawai.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Prodi</span>
            <input
              value={form.prodi}
              onChange={(e) => setForm((f) => ({ ...f, prodi: e.target.value }))}
              className={INPUT}
              placeholder="HKI"
            />
          </label>

          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Kelas</span>
            <select
              value={form.kelas}
              onChange={(e) => setForm((f) => ({ ...f, kelas: e.target.value }))}
              className={INPUT}
            >
              <option value="">Umum - semua kelas</option>
              {form.kelas &&
                !kelasOpsi.some((k) => k.kode === form.kelas) && (
                  <option value={form.kelas}>{form.kelas}</option>
                )}
              {kelasOpsi.map((k) => (
                <option key={k.id} value={k.kode}>
                  {k.kode} - {k.nama}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">
              Catatan (tampil di halaman publik)
            </span>
            <input
              value={form.catatan}
              onChange={(e) => setForm((f) => ({ ...f, catatan: e.target.value }))}
              className={INPUT}
              placeholder="mis. Online Zoom - waktunya diinfokan dosen"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.daring}
              onChange={(e) => setForm((f) => ({ ...f, daring: e.target.checked }))}
            />
            Online (daring)
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.tampil}
              onChange={(e) => setForm((f) => ({ ...f, tampil: e.target.checked }))}
            />
            Tampilkan di halaman publik
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={TOMBOL} onClick={() => void simpan()} disabled={menyimpan}>
            {menyimpan ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {form.id ? 'Simpan perubahan' : 'Simpan pola'}
          </button>
          {form.id > 0 && (
            <button
              type="button"
              className={TOMBOL_ABU}
              onClick={() =>
                setForm({
                  id: 0,
                  pekan: peekAktif ?? 1,
                  hari: 5,
                  jamMulai: '07:30',
                  jamSelesai: '08:45',
                  materi: '',
                  pengajarId: '',
                  prodi: '',
                  kelas: '',
                  daring: false,
                  catatan: '',
                  tampil: true,
                })
              }
            >
              <Plus className="h-4 w-4" /> Batal ubah
            </button>
          )}
        </div>
      </div>

      <div className={KARTU}>
        <h2 className="mb-3 font-semibold text-gray-800">
          Pola jadwal per pekan {memuat ? '(memuat...)' : `(${pola.length} sesi)`}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2">Pekan</th>
                <th className="px-3 py-2">Hari</th>
                <th className="px-3 py-2">Jam</th>
                <th className="px-3 py-2">Materi</th>
                <th className="px-3 py-2">Pengajar</th>
                <th className="px-3 py-2">Mode</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {pola.map((p) => (
                <tr
                  key={p.id}
                  className={`border-b border-gray-100 ${p.pekan === peekAktif ? 'bg-brand-surface/50' : ''}`}
                >
                  <td className="px-3 py-2">
                    <span className="font-medium">Pekan {p.pekan}</span>
                    <span className="block text-xs text-gray-500">
                      {labelRentangPekan(p.pekan, bulan)}
                    </span>
                    {p.pekan === peekAktif && (
                      <span className="mt-1 inline-block rounded-full bg-brand-surface px-2 py-0.5 text-xs font-medium text-brand-primary">
                        minggu berjalan
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">{NAMA_HARI[p.hari]}</td>
                  <td className="px-3 py-2">
                    {p.jamMulai}-{p.jamSelesai}
                  </td>
                  <td className="px-3 py-2">
                    {p.materi}
                    {p.catatan && <span className="block text-xs text-gray-500">{p.catatan}</span>}
                    {!p.tampil && <span className="block text-xs text-amber-600">disembunyikan</span>}
                  </td>
                  <td className="px-3 py-2">{p.pengajar?.nama ?? '-'}</td>
                  <td className="px-3 py-2">{p.daring ? 'Online' : 'Offline'}</td>
                  <td className="px-3 py-2">
                    <div className="flex gap-2">
                      <button type="button" className={TOMBOL_ABU} onClick={() => isiUlang(p)}>
                        Ubah
                      </button>
                      <button
                        type="button"
                        className={TOMBOL_ABU}
                        onClick={() => void hapus(p.id, p.materi)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!pola.length && !memuat && (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-gray-500">
                    Belum ada pola jadwal. Tambahkan lewat form di atas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
