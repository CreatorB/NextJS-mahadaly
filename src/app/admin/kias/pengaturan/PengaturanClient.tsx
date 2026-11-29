'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'

const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary'

interface Info {
  id?: number
  tahunAjaran: string
  statusPsb: string
  datetimeOpen: string
  datetimeClosed: string
  quotaIkhwan: string
  quotaAkhwat: string
  biayaPendaftaran: string
  biayaSaranaPrasarana: string
  biayaKuliahPerdana: string
  biayaSppBulanan: string
  linkGroup: string
  kontenPsb: string
  manualAktif: boolean
}

const EMPTY: Info = {
  tahunAjaran: '', statusPsb: 'Tutup', datetimeOpen: '', datetimeClosed: '', quotaIkhwan: '', quotaAkhwat: '',
  biayaPendaftaran: '150000', biayaSaranaPrasarana: '300000', biayaKuliahPerdana: '0', biayaSppBulanan: '250000',
  linkGroup: '', kontenPsb: '', manualAktif: false,
}

export function InfoPsbForm({ initial }: { initial: Info | null }) {
  const router = useRouter()
  const [v, setV] = useState<Info>(initial ?? EMPTY)
  const [manualPassword, setManualPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const set = (k: keyof Info) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setV({ ...v, [k]: e.target.value })
  const field = (k: keyof Info, label: string, type = 'text') => (
    <div>
      <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
      <input type={type} value={String(v[k])} onChange={set(k)} className={input} />
      {errors[k] && <p className="mt-1 text-xs text-red-600">{errors[k][0]}</p>}
    </div>
  )

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setErrors({})
        const body = {
          ...v,
          datetimeOpen: v.datetimeOpen ? new Date(v.datetimeOpen).toISOString() : null,
          datetimeClosed: v.datetimeClosed ? new Date(v.datetimeClosed).toISOString() : null,
          manualPassword: manualPassword || undefined,
        }
        try {
          const res = await fetch('/api/admin/kias/pengaturan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
          const json = await res.json()
          if (!res.ok || !json.success) {
            if (json.errors) setErrors(json.errors)
            toast.error(json.message ?? 'Gagal menyimpan')
            return
          }
          toast.success(json.message)
          setManualPassword('')
          router.push(`/admin/kias/pengaturan?id=${json.data.id}`)
          router.refresh()
        } catch {
          toast.error('Terjadi kesalahan jaringan')
        } finally {
          setBusy(false)
        }
      }}
      className="grid grid-cols-1 gap-4 rounded-xl border border-gray-100 bg-white p-6 shadow-sm sm:grid-cols-2"
    >
      {field('tahunAjaran', 'Tahun ajaran (contoh 2027-2028)')}
      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700">Status (dipakai bila tanggal kosong)</label>
        <select value={v.statusPsb} onChange={set('statusPsb')} className={input}>
          <option value="Buka">Buka</option>
          <option value="Tutup">Tutup</option>
        </select>
      </div>
      {field('datetimeOpen', 'Dibuka', 'datetime-local')}
      {field('datetimeClosed', 'Ditutup', 'datetime-local')}
      {field('quotaIkhwan', 'Kuota ikhwan (kosong = tanpa batas)', 'number')}
      {field('quotaAkhwat', 'Kuota akhwat (kosong = tanpa batas)', 'number')}
      {field('biayaPendaftaran', 'Biaya pendaftaran', 'number')}
      {field('biayaSaranaPrasarana', 'Biaya sarana & prasarana', 'number')}
      {field('biayaKuliahPerdana', 'Biaya kuliah perdana', 'number')}
      {field('biayaSppBulanan', 'SPP per bulan', 'number')}
      <div className="sm:col-span-2">{field('linkGroup', 'Link grup WhatsApp / spreadsheet (muncul di dashboard setelah transfer valid)')}</div>
      <div className="sm:col-span-2">
        <label className="mb-1 block text-sm font-medium text-gray-700">
          Password pendaftaran manual ({v.manualAktif ? 'aktif' : 'nonaktif'}) — isi untuk mengganti, isi “-” untuk menonaktifkan
        </label>
        <input type="password" autoComplete="new-password" value={manualPassword} onChange={(e) => setManualPassword(e.target.value)} className={input} />
        {errors.manualPassword && <p className="mt-1 text-xs text-red-600">{errors.manualPassword[0]}</p>}
        <p className="mt-1 text-xs text-gray-500">Halaman pendaftaran manual: /kias/daftar/manual (tidak dibatasi kuota).</p>
      </div>
      <div className="sm:col-span-2">
        <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan
        </button>
      </div>
    </form>
  )
}

export interface KelasJadwal {
  id: number
  namaProgram: string
  jenisProgram: string
  statusPsb: string
  hariBelajar: string
  waktuBelajar: string
  tempatBelajar: string
  durasiBelajar: string
  persyaratan: string
}

export function KelasJadwalForm({ kelas }: { kelas: KelasJadwal[] }) {
  const router = useRouter()
  const [form, setForm] = useState<KelasJadwal[]>(kelas)
  const [busy, setBusy] = useState<number | null>(null)

  const set = (id: number, key: keyof KelasJadwal, value: string) =>
    setForm((f) => f.map((k) => (k.id === id ? { ...k, [key]: value } : k)))

  const simpan = async (k: KelasJadwal) => {
    setBusy(k.id)
    try {
      const res = await fetch('/api/admin/kias/pengaturan', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          programId: k.id,
          statusPsb: k.statusPsb,
          hariBelajar: k.hariBelajar,
          waktuBelajar: k.waktuBelajar,
          tempatBelajar: k.tempatBelajar,
          durasiBelajar: k.durasiBelajar === '' ? null : Number(k.durasiBelajar),
          persyaratan: k.persyaratan,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) {
        toast.error(json.message ?? 'Gagal menyimpan jadwal kelas')
        return
      }
      toast.success(`Jadwal ${k.namaProgram} disimpan.`)
      router.refresh()
    } catch {
      toast.error('Terjadi kesalahan jaringan.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-4">
      {kelas.map((awal) => {
        const k = form.find((x) => x.id === awal.id) ?? awal
        return (
          <div key={k.id} className="rounded-lg border border-gray-100 bg-brand-surface p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium text-gray-900">{k.namaProgram}</p>
                <p className="text-xs text-gray-500">{k.jenisProgram}</p>
              </div>
              <select
                value={k.statusPsb}
                onChange={(e) => set(k.id, 'statusPsb', e.target.value)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium"
              >
                <option value="Buka">Buka</option>
                <option value="Tutup">Tutup</option>
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="text-xs text-gray-600">Hari belajar</label>
                <input
                  value={k.hariBelajar}
                  onChange={(e) => set(k.id, 'hariBelajar', e.target.value)}
                  placeholder="Sabtu"
                  className={input}
                />
              </div>
              <div>
                <label className="text-xs text-gray-600">Waktu belajar</label>
                <input
                  value={k.waktuBelajar}
                  onChange={(e) => set(k.id, 'waktuBelajar', e.target.value)}
                  placeholder="07:30 - 11:45"
                  className={input}
                />
              </div>
              <div>
                <label className="text-xs text-gray-600">Tempat belajar</label>
                <input
                  value={k.tempatBelajar}
                  onChange={(e) => set(k.id, 'tempatBelajar', e.target.value)}
                  placeholder="Ma'had Imam Syathiby"
                  className={input}
                />
              </div>
              <div>
                <label className="text-xs text-gray-600">Durasi (tahun)</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={k.durasiBelajar}
                  onChange={(e) => set(k.id, 'durasiBelajar', e.target.value)}
                  placeholder="1"
                  className={input}
                />
              </div>
              <div>
                <label className="text-xs text-gray-600">Persyaratan</label>
                <input
                  value={k.persyaratan}
                  onChange={(e) => set(k.id, 'persyaratan', e.target.value)}
                  placeholder="Bisa membaca Al-Qur'an"
                  className={input}
                />
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                disabled={busy === k.id}
                onClick={() => void simpan(k)}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {busy === k.id && <Loader2 className="h-4 w-4 animate-spin" />}
                Simpan Jadwal
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
