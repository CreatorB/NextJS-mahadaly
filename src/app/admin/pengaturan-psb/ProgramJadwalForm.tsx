'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'

const input =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary'

export interface ProgramJadwal {
  id: number
  namaProgram: string
  statusPsb: string
  hariBelajar: string
  waktuBelajar: string
  tempatBelajar: string
  durasiBelajar: string
  persyaratan: string
  jumlahSantri: number
}

export function ProgramJadwalForm({ program }: { program: ProgramJadwal[] }) {
  const router = useRouter()
  const [form, setForm] = useState<ProgramJadwal[]>(program)
  const [busy, setBusy] = useState<number | null>(null)

  const set = (id: number, key: keyof ProgramJadwal, value: string) =>
    setForm((f) => f.map((p) => (p.id === id ? { ...p, [key]: value } : p)))

  const simpan = async (p: ProgramJadwal) => {
    setBusy(p.id)
    try {
      const res = await fetch('/api/admin/program/jadwal', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: p.id,
          statusPsb: p.statusPsb,
          hariBelajar: p.hariBelajar,
          waktuBelajar: p.waktuBelajar,
          tempatBelajar: p.tempatBelajar,
          durasiBelajar: p.durasiBelajar === '' ? null : Number(p.durasiBelajar),
          persyaratan: p.persyaratan,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) {
        toast.error(json.message ?? 'Gagal menyimpan jadwal kelas')
        return
      }
      toast.success(`Jadwal ${p.namaProgram} disimpan.`)
      router.refresh()
    } catch {
      toast.error('Terjadi kesalahan jaringan.')
    } finally {
      setBusy(null)
    }
  }

  if (program.length === 0) {
    return <p className="text-sm text-gray-500">Belum ada kelas HKI. Tambahkan lewat menu Program (superadmin).</p>
  }

  return (
    <div className="space-y-4">
      {program.map((awal) => {
        const p = form.find((x) => x.id === awal.id) ?? awal
        return (
          <div key={p.id} className="rounded-lg border border-gray-100 bg-brand-surface p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium text-gray-900">{p.namaProgram}</p>
                <p className="text-xs text-gray-500">{p.jumlahSantri} pendaftar</p>
              </div>
              <select
                value={p.statusPsb}
                onChange={(e) => set(p.id, 'statusPsb', e.target.value)}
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
                  value={p.hariBelajar}
                  onChange={(e) => set(p.id, 'hariBelajar', e.target.value)}
                  placeholder="Senin - Jumat"
                  className={input}
                />
              </div>
              <div>
                <label className="text-xs text-gray-600">Waktu belajar</label>
                <input
                  value={p.waktuBelajar}
                  onChange={(e) => set(p.id, 'waktuBelajar', e.target.value)}
                  placeholder="07:30 - 11:45"
                  className={input}
                />
              </div>
              <div>
                <label className="text-xs text-gray-600">Tempat belajar</label>
                <input
                  value={p.tempatBelajar}
                  onChange={(e) => set(p.id, 'tempatBelajar', e.target.value)}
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
                  value={p.durasiBelajar}
                  onChange={(e) => set(p.id, 'durasiBelajar', e.target.value)}
                  placeholder="4"
                  className={input}
                />
              </div>
              <div>
                <label className="text-xs text-gray-600">Persyaratan</label>
                <input
                  value={p.persyaratan}
                  onChange={(e) => set(p.id, 'persyaratan', e.target.value)}
                  placeholder="Lulus SMA/SMK"
                  className={input}
                />
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                disabled={busy === p.id}
                onClick={() => void simpan(p)}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {busy === p.id && <Loader2 className="h-4 w-4 animate-spin" />}
                Simpan Jadwal
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
