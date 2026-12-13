'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Send } from 'lucide-react'

interface Props {
  sesiId: number
  statusSaatIni: string
}

const INPUT =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-primary'

export function AjukanIzinClient({ sesiId, statusSaatIni }: Props) {
  const router = useRouter()
  const [buka, setBuka] = useState(false)
  const [jenis, setJenis] = useState<'izin' | 'sakit'>('izin')
  const [alasan, setAlasan] = useState('')
  const [loading, setLoading] = useState(false)

  if (statusSaatIni === 'hadir') {
    return <p className="mt-2 text-xs text-green-700">Kehadiran sudah tercatat.</p>
  }

  const kirim = async () => {
    if (!alasan.trim()) {
      toast.error('Alasan wajib diisi.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`/api/dashboard/sesi/${sesiId}/izin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jenis, alasan }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal mengirim pengajuan')
        return
      }
      toast.success(data.message ?? 'Pengajuan terkirim')
      setBuka(false)
      setAlasan('')
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mt-3">
      {!buka ? (
        <button
          type="button"
          onClick={() => setBuka(true)}
          className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
        >
          <Send className="h-4 w-4" />
          Ajukan Izin atau Sakit
        </button>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {(['izin', 'sakit'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setJenis(v)}
                className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  jenis === v
                    ? 'border-brand-primary bg-brand-primary text-white'
                    : 'border-gray-300 bg-white text-gray-700'
                }`}
              >
                {v === 'izin' ? 'Izin' : 'Sakit'}
              </button>
            ))}
          </div>
          <textarea
            className={`${INPUT} min-h-20`}
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            placeholder="Alasan (wajib diisi)"
            aria-label="Alasan pengajuan"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={kirim}
              disabled={loading}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {loading ? 'Mengirim…' : 'Kirim'}
            </button>
            <button
              type="button"
              onClick={() => setBuka(false)}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
            >
              Batal
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
