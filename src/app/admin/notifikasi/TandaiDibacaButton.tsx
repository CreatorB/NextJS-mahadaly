'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { CheckCheck } from 'lucide-react'

export function TandaiDibacaButton() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const tandai = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/notifikasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menandai notifikasi')
        return
      }
      toast.success(data.message ?? 'Semua notifikasi ditandai dibaca')
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={tandai}
      disabled={loading}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
    >
      <CheckCheck className="h-4 w-4" />
      Tandai dibaca
    </button>
  )
}
