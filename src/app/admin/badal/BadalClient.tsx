'use client'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Save, Trash2, UserCheck } from 'lucide-react'
import { tanggalStringWib } from '@/lib/wib'

interface PegawaiItem {
  id: number
  nama: string
  jabatan: string | null
  kelompokId: number | null
}

interface KelompokItem {
  id: number
  kode: string
  nama: string
}

interface SesiItem {
  id: number
  tanggal: string
  materi: string
  jam: string
}

interface SlotItem {
  id: number
  nama: string
  jamMulai: string
  jamSelesai: string
  tipe: string
  kelompokId: number | null
  isActive: boolean
}

interface BadalItem {
  id: number
  tanggal: string
  slotId: number
  slotNama: string
  jam: string
  sesiId: number | null
  sesiMateri: string | null
  pengajarAsliId: number
  pengajarAsliNama: string
  pengajarPenggantiId: number
  pengajarPenggantiNama: string
  alasan: string
  status: string
  catatan: string | null
}

interface KetersediaanItem {
  id: number
  pegawaiId: number
  pegawaiNama: string
  jabatan: string | null
  tanggal: string
  slotId: number
  slotNama: string
  jam: string
  status: string
  catatan: string | null
}

interface Props {
  pegawai: PegawaiItem[]
  sesi: SesiItem[]
  slot: SlotItem[]
  kelompok: KelompokItem[]
  badalAwal: BadalItem[]
}

const KARTU = 'rounded-xl border border-gray-200 bg-white p-4'
const INPUT =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-primary'
const TOMBOL =
  'inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50'

export function BadalClient({ pegawai, sesi, slot, kelompok, badalAwal }: Props) {
  const [badal, setBadal] = useState<BadalItem[]>(badalAwal)
  const [ketersediaan, setKetersediaan] = useState<KetersediaanItem[]>([])
  const [loading, setLoading] = useState(false)

  const [form, setForm] = useState({
    tanggal: tanggalStringWib(),
    slotId: '',
    sesiId: '',
    pengajarAsliId: '',
    pengajarPenggantiId: '',
    alasan: '',
    catatan: '',
    konfirmasiTersedia: false,
  })

  const [cekTanggal, setCekTanggal] = useState(tanggalStringWib())
  const [cekSlotId, setCekSlotId] = useState('')

  const muatBadal = async () => {
    const res = await fetch('/api/admin/badal')
    const data = await res.json()
    if (data.success) setBadal(data.data.badal)
  }

  const muatKetersediaan = async () => {
    if (!cekSlotId) {
      setKetersediaan([])
      return
    }
    const res = await fetch(`/api/admin/ketersediaan?tanggal=${cekTanggal}&slotId=${cekSlotId}`)
    const data = await res.json()
    if (data.success) setKetersediaan(data.data.ketersediaan)
  }

  useEffect(() => {
    let batal = false
    const jalankan = async () => {
      if (!cekSlotId) return
      const res = await fetch(`/api/admin/ketersediaan?tanggal=${cekTanggal}&slotId=${cekSlotId}`)
      const data = await res.json()
      if (!batal && data.success) setKetersediaan(data.data.ketersediaan)
    }
    void jalankan()
    return () => {
      batal = true
    }
  }, [cekTanggal, cekSlotId])

  const simpanBadal = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/badal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tanggal: form.tanggal,
          slotId: Number(form.slotId),
          sesiId: form.sesiId ? Number(form.sesiId) : null,
          pengajarAsliId: Number(form.pengajarAsliId),
          pengajarPenggantiId: Number(form.pengajarPenggantiId),
          alasan: form.alasan,
          catatan: form.catatan || null,
          konfirmasiTersedia: form.konfirmasiTersedia,
        }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menyimpan badal')
        return
      }
      toast.success(data.message ?? 'Badal tersimpan')
      setForm((f) => ({
        ...f,
        slotId: '',
        sesiId: '',
        pengajarAsliId: '',
        pengajarPenggantiId: '',
        alasan: '',
        catatan: '',
      }))
      await muatBadal()
      await muatKetersediaan()
    } finally {
      setLoading(false)
    }
  }

  const ubahStatus = async (id: number, status: string) => {
    const res = await fetch('/api/admin/badal', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    })
    const data = await res.json()
    if (!data.success) {
      toast.error(data.message ?? 'Gagal mengubah status')
      return
    }
    toast.success(data.message ?? 'Status diperbarui')
    await muatBadal()
  }

  const hapusBadal = async (id: number) => {
    const res = await fetch(`/api/admin/badal?id=${id}`, { method: 'DELETE' })
    const data = await res.json()
    if (!data.success) {
      toast.error(data.message ?? 'Gagal menghapus badal')
      return
    }
    toast.success(data.message ?? 'Badal dihapus')
    await muatBadal()
  }

  const simpanKetersediaan = async (pegawaiId: number, status: string) => {
    const res = await fetch('/api/admin/ketersediaan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pegawaiId,
        tanggal: cekTanggal,
        slotId: Number(cekSlotId),
        status,
      }),
    })
    const data = await res.json()
    if (!data.success) {
      toast.error(data.message ?? 'Gagal menyimpan ketersediaan')
      return
    }
    toast.success(data.message ?? 'Ketersediaan disimpan')
    await muatKetersediaan()
  }

  const sesiUntukTanggal = sesi.filter((s) => s.tanggal === form.tanggal)

  const kelompokBawaan = kelompok.find((k) => k.kode === 'pegawai') ?? kelompok[0] ?? null
  const pengajarAsli = pegawai.find((p) => String(p.id) === form.pengajarAsliId) ?? null
  const kelompokAsli = pengajarAsli ? (pengajarAsli.kelompokId ?? kelompokBawaan?.id ?? null) : null
  const slotPilihan = slot.filter((s) => {
    if (!pengajarAsli) return true
    if (s.tipe === 'zoom_jumat') return true
    return s.kelompokId === kelompokAsli
  })

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-brand-primary">Badal / Pengganti</h1>
        <p className="text-sm text-gray-600">
          Catat penggantian pengajar pada tanggal dan slot tertentu. Dosen pengganti harus ditandai
          tersedia, dan kehadirannya otomatis masuk ke rekap serta export absensi.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        <div className={KARTU}>
          <h2 className="mb-3 font-semibold text-gray-800">Tambah badal</h2>
          <div className="space-y-3">
            <label className="block text-sm text-gray-700">
              <span className="mb-1 block text-xs font-semibold uppercase">Tanggal</span>
              <input
                type="date"
                className={INPUT}
                value={form.tanggal}
                onChange={(e) => setForm((f) => ({ ...f, tanggal: e.target.value, sesiId: '' }))}
              />
            </label>
            <label className="block text-sm text-gray-700">
              <span className="mb-1 block text-xs font-semibold uppercase">Slot waktu</span>
              <select
                className={INPUT}
                value={form.slotId}
                onChange={(e) => setForm((f) => ({ ...f, slotId: e.target.value }))}
              >
                <option value="">-</option>
                {slotPilihan.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama} ({s.jamMulai}-{s.jamSelesai})
                    {s.tipe === 'zoom_jumat' ? ' - Zoom Jumat' : ''}
                  </option>
                ))}
              </select>
            </label>
            {sesiUntukTanggal.length > 0 && (
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Sesi kelas (opsional)</span>
                <select
                  className={INPUT}
                  value={form.sesiId}
                  onChange={(e) => setForm((f) => ({ ...f, sesiId: e.target.value }))}
                >
                  <option value="">-</option>
                  {sesiUntukTanggal.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.materi} ({s.jam})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="block text-sm text-gray-700">
              <span className="mb-1 block text-xs font-semibold uppercase">Pengajar yang berhalangan</span>
              <select
                className={INPUT}
                value={form.pengajarAsliId}
                onChange={(e) => setForm((f) => ({ ...f, pengajarAsliId: e.target.value }))}
              >
                <option value="">-</option>
                {pegawai.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama}
                    {p.jabatan ? ` - ${p.jabatan}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm text-gray-700">
              <span className="mb-1 block text-xs font-semibold uppercase">Dosen pengganti</span>
              <select
                className={INPUT}
                value={form.pengajarPenggantiId}
                onChange={(e) => setForm((f) => ({ ...f, pengajarPenggantiId: e.target.value }))}
              >
                <option value="">-</option>
                {pegawai
                  .filter((p) => String(p.id) !== form.pengajarAsliId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                      {p.jabatan ? ` - ${p.jabatan}` : ''}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block text-sm text-gray-700">
              <span className="mb-1 block text-xs font-semibold uppercase">Alasan</span>
              <input
                className={INPUT}
                value={form.alasan}
                onChange={(e) => setForm((f) => ({ ...f, alasan: e.target.value }))}
                placeholder="Sakit, izin, ada rapat"
              />
            </label>
            <label className="block text-sm text-gray-700">
              <span className="mb-1 block text-xs font-semibold uppercase">Catatan</span>
              <input
                className={INPUT}
                value={form.catatan}
                onChange={(e) => setForm((f) => ({ ...f, catatan: e.target.value }))}
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.konfirmasiTersedia}
                onChange={(e) => setForm((f) => ({ ...f, konfirmasiTersedia: e.target.checked }))}
              />
              Konfirmasi dosen pengganti tersedia pada tanggal dan slot ini
            </label>
            <button type="button" className={TOMBOL} onClick={simpanBadal} disabled={loading}>
              <Save className="h-4 w-4" /> Simpan badal
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <div className={KARTU}>
            <h2 className="mb-3 font-semibold text-gray-800">Daftar badal</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-gray-200 bg-brand-surface">
                  <tr>
                    {[
                      'Tanggal',
                      'Slot',
                      'Jam',
                      'Pengajar asli',
                      'Pengganti',
                      'Alasan',
                      'Status',
                      '',
                    ].map((h, i) => (
                      <th key={`${h}-${i}`} className="px-3 py-2 text-left font-semibold text-gray-700">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {badal.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-3 py-4 text-center text-gray-500">
                        Belum ada transaksi badal.
                      </td>
                    </tr>
                  )}
                  {badal.map((b) => (
                    <tr key={b.id}>
                      <td className="px-3 py-2">{b.tanggal}</td>
                      <td className="px-3 py-2">{b.slotNama}</td>
                      <td className="px-3 py-2">{b.jam}</td>
                      <td className="px-3 py-2">{b.pengajarAsliNama}</td>
                      <td className="px-3 py-2 font-medium">{b.pengajarPenggantiNama}</td>
                      <td className="px-3 py-2">{b.alasan}</td>
                      <td className="px-3 py-2">
                        <span
                          className={
                            b.status === 'disetujui'
                              ? 'rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700'
                              : b.status === 'ditolak'
                                ? 'rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700'
                                : 'rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700'
                          }
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex gap-2">
                          {b.status !== 'disetujui' && (
                            <button
                              type="button"
                              className="text-xs font-medium text-green-700"
                              onClick={() => ubahStatus(b.id, 'disetujui')}
                            >
                              Setujui
                            </button>
                          )}
                          {b.status !== 'ditolak' && (
                            <button
                              type="button"
                              className="text-xs font-medium text-red-600"
                              onClick={() => ubahStatus(b.id, 'ditolak')}
                            >
                              Batalkan
                            </button>
                          )}
                          <button
                            type="button"
                            className="text-xs font-medium text-red-600"
                            onClick={() => hapusBadal(b.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className={KARTU}>
            <h2 className="mb-3 font-semibold text-gray-800">Ketersediaan pengajar</h2>
            <div className="mb-3 flex flex-wrap items-end gap-2">
              <label className="text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Tanggal</span>
                <input
                  type="date"
                  className={INPUT}
                  value={cekTanggal}
                  onChange={(e) => setCekTanggal(e.target.value)}
                />
              </label>
              <label className="text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Slot</span>
                <select
                  className={INPUT}
                  value={cekSlotId}
                  onChange={(e) => setCekSlotId(e.target.value)}
                >
                  <option value="">-</option>
                  {slot.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama} ({s.jamMulai}-{s.jamSelesai})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {cekSlotId ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-gray-200 bg-brand-surface">
                    <tr>
                      {['Pegawai', 'Jabatan', 'Status', 'Aksi'].map((h, i) => (
                        <th key={`${h}-${i}`} className="px-3 py-2 text-left font-semibold text-gray-700">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {pegawai.map((p) => {
                      const saatIni = ketersediaan.find(
                        (k) => k.pegawaiId === p.id && k.slotId === Number(cekSlotId),
                      )
                      return (
                        <tr key={p.id}>
                          <td className="px-3 py-2">{p.nama}</td>
                          <td className="px-3 py-2">{p.jabatan ?? '-'}</td>
                          <td className="px-3 py-2">{saatIni?.status ?? 'belum diatur'}</td>
                          <td className="px-3 py-2">
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className="inline-flex items-center gap-1 text-xs font-medium text-green-700"
                                onClick={() => simpanKetersediaan(p.id, 'tersedia')}
                              >
                                <UserCheck className="h-3.5 w-3.5" /> Tersedia
                              </button>
                              <button
                                type="button"
                                className="text-xs font-medium text-red-600"
                                onClick={() => simpanKetersediaan(p.id, 'tidak_tersedia')}
                              >
                                Tidak tersedia
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-gray-500">Pilih slot untuk melihat dan mengubah ketersediaan.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
