'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Loader2, RefreshCw, MessageCircle, Inbox, TriangleAlert } from 'lucide-react'
import { nomorWa } from '@/lib/phone'

export interface PengajuanAdmin {
  id: number
  pegawaiId: number
  nama: string
  jabatan: string | null
  noHp: string | null
  jenis: string
  labelJenis: string
  tanggalMulai: string
  tanggalSelesai: string
  keterangan: string
  buktiUrl: string | null
  status: string
  alasanVerifikasi: string | null
  createdAt: string
}

function periode(p: PengajuanAdmin): string {
  return p.tanggalMulai === p.tanggalSelesai
    ? p.tanggalMulai
    : `${p.tanggalMulai} s.d. ${p.tanggalSelesai}`
}

export function PengajuanClient({ totalPendingAwal }: { totalPendingAwal: number }) {
  const [daftar, setDaftar] = useState<PengajuanAdmin[]>([])
  const [totalPending, setTotalPending] = useState(totalPendingAwal)
  const [error, setError] = useState<string | null>(null)
  const [memuat, setMemuat] = useState(false)
  const [siapDimuat, setSiapDimuat] = useState(false)
  const [loading, setLoading] = useState(false)
  const [tolakId, setTolakId] = useState<number | null>(null)
  const [alasan, setAlasan] = useState('')
  const seqRef = useRef(0)

  const muat = useCallback(async () => {
    const seq = ++seqRef.current
    setMemuat(true)
    try {
      const res = await fetch('/api/admin/pengajuan?status=menunggu', { cache: 'no-store' })
      const json = await res.json().catch(() => null)
      if (seq !== seqRef.current) return
      if (!res.ok || !json?.success) {
        setError(
          json?.message ??
            `Pengajuan tidak bisa dimuat (kode ${res.status}). Muat ulang atau masuk lagi.`,
        )
        return
      }
      setError(null)
      setDaftar(Array.isArray(json.data?.pengajuan) ? json.data.pengajuan : [])
      setTotalPending(Number(json.data?.totalPending ?? 0))
    } catch {
      if (seq !== seqRef.current) return
      setError('Gagal memuat pengajuan. Periksa koneksi lalu tekan Muat ulang.')
    } finally {
      if (seq === seqRef.current) setMemuat(false)
      setSiapDimuat(true)
    }
  }, [])

  useEffect(() => {
    const jalankan = async () => {
      await muat()
    }
    void jalankan()
    const timer = setInterval(() => void muat(), 60000)
    return () => clearInterval(timer)
  }, [muat])

  const proses = async (id: number, aksi: 'setujui' | 'tolak') => {
    if (aksi === 'tolak' && !alasan.trim()) {
      toast.error('Tuliskan alasan penolakan.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/pengajuan/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi, alasan: aksi === 'tolak' ? alasan.trim() : '' }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success) {
        toast.error(json?.message ?? 'Pengajuan gagal diproses.')
        return
      }
      toast.success(json.message ?? 'Pengajuan diproses.')
      if (json.data?.notifikasiTerkirim === false) {
        toast.warning('Pengajuan diproses, tapi notifikasi ke pegawai gagal terkirim.')
      }
      setTolakId(null)
      setAlasan('')
      await muat()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Terjadi kesalahan jaringan.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-600">
          {error
            ? 'Antrean pengajuan gagal dimuat.'
            : siapDimuat
              ? `${totalPending} pengajuan menunggu persetujuan.`
              : 'Memuat antrean pengajuan…'}
        </p>
        <button
          type="button"
          onClick={() => void muat()}
          disabled={memuat}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
        >
          {memuat ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Muat ulang
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Antrean pengajuan gagal dimuat.</p>
            <p className="mt-1">{error}</p>
          </div>
        </div>
      )}

      {!error && daftar.length === 0 && !siapDimuat && (
        <div className="rounded-xl border border-gray-100 bg-white px-4 py-10 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-gray-400" />
          <p className="mt-2 text-sm text-gray-500">Memuat antrean pengajuan…</p>
        </div>
      )}

      {!error && daftar.length === 0 && siapDimuat && (
        <div className="rounded-xl border border-gray-100 bg-white px-4 py-10 text-center">
          <Inbox className="mx-auto h-8 w-8 text-gray-300" />
          <p className="mt-2 text-sm text-gray-500">
            Tidak ada pengajuan yang menunggu persetujuan.
          </p>
        </div>
      )}

      {daftar.length > 0 && (
        <ul className="space-y-3">
          {daftar.map((p) => {
            const wa = nomorWa(p.noHp)
            return (
              <li
                key={p.id}
                className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900">{p.nama}</p>
                    <p className="text-xs text-gray-500">{p.jabatan ?? '-'}</p>
                  </div>
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
                    Menunggu persetujuan
                  </span>
                </div>

                <div className="mt-3 grid gap-1 text-sm text-gray-700 sm:grid-cols-2">
                  <p>
                    <span className="text-gray-500">Jenis: </span>
                    {p.labelJenis}
                  </p>
                  <p>
                    <span className="text-gray-500">Periode: </span>
                    {periode(p)}
                  </p>
                </div>
                <p className="mt-1 text-sm text-gray-600">{p.keterangan}</p>
                {p.buktiUrl && (
                  <a
                    href={p.buktiUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-xs font-medium text-brand-primary hover:underline"
                  >
                    Lihat bukti
                  </a>
                )}

                {tolakId === p.id && (
                  <div className="mt-3 rounded-lg border border-red-100 bg-red-50 p-3">
                    <label
                      htmlFor={`alasan-${p.id}`}
                      className="text-sm font-medium text-red-800"
                    >
                      Alasan penolakan (wajib)
                    </label>
                    <input
                      id={`alasan-${p.id}`}
                      value={alasan}
                      onChange={(e) => setAlasan(e.target.value)}
                      placeholder="contoh:Genome via WhatsApp"
                      className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void proses(p.id, 'setujui')}
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-60"
                  >
                    Setujui
                  </button>
                  {tolakId === p.id ? (
                    <button
                      type="button"
                      onClick={() => void proses(p.id, 'tolak')}
                      disabled={loading}
                      className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-60"
                    >
                      Tolak pengajuan
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setTolakId(p.id)
                        setAlasan('')
                      }}
                      disabled={loading}
                      className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
                    >
                      Tolak
                    </button>
                  )}
                  {tolakId === p.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setTolakId(null)
                        setAlasan('')
                      }}
                      className="rounded-lg px-3 py-2 text-sm font-medium text-gray-500 hover:bg-gray-100"
                    >
                      Batal
                    </button>
                  )}
                  {wa && (
                    <a
                      href={`https://wa.me/${wa}?text=${encodeURIComponent(
                        `Assalamu'alaikum ${p.nama}, pengajuan ${p.labelJenis.toLowerCase()} Anda tanggal ${p.tanggalMulai} sudah diterima admin.`,
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp
                    </a>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
