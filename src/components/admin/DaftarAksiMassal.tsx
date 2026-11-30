'use client'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

const BTN =
  'inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-60'

const BTN_Bahaya =
  'inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-100 disabled:opacity-60'

export type AksiMassal = {
  nilai: string
  label: string
  bahaya?: boolean
  konfirmasi?: string
}

/** Centang semua baris dalam form daftar. */
export function PilihSemua({ formId }: { formId: string }) {
  const [tercentang, setTercentang] = useState(false)

  useEffect(() => {
    const form = document.getElementById(formId)
    if (!form) return
    const baca = () => {
      const semua = Array.from(form.querySelectorAll<HTMLInputElement>('input[name="ids"]'))
      setTercentang(semua.length > 0 && semua.every((el) => el.checked))
    }
    form.addEventListener('change', baca)
    return () => form.removeEventListener('change', baca)
  }, [formId])

  return (
    <input
      type="checkbox"
      aria-label="Pilih semua baris"
      checked={tercentang}
      onChange={(e) => {
        const form = document.getElementById(formId)
        form?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((el) => {
          el.checked = e.target.checked
        })
        form?.dispatchEvent(new Event('change', { bubbles: true }))
      }}
      className="h-4 w-4 rounded border-gray-300"
    />
  )
}

/**
 * Aksi untuk baris yang dicentang pada tabel daftar admin.
 *
 * Tabel boleh tetap komponen server: checkbox `name="ids"` dibaca dari dalam
 * form yang dibungkus `id={formId}`.
 */
export function DaftarAksiMassal({
  entitas,
  formId,
  aksi,
}: {
  entitas: string
  formId: string
  aksi: AksiMassal[]
}) {
  const [terpilih, setTerpilih] = useState<number[]>([])
  const [sibuk, setSibuk] = useState(false)

  useEffect(() => {
    const form = document.getElementById(formId)
    if (!form) return
    const baca = () => {
      const ids = Array.from(form.querySelectorAll<HTMLInputElement>('input[name="ids"]:checked'))
        .map((el) => Number(el.value))
        .filter((n) => Number.isInteger(n) && n > 0)
      setTerpilih(ids)
    }
    form.addEventListener('change', baca)
    return () => form.removeEventListener('change', baca)
  }, [formId])

  const jalankan = async (item: AksiMassal) => {
    if (terpilih.length === 0) {
      toast.error('Pilih minimal satu baris dulu.')
      return
    }
    if (item.konfirmasi && !window.confirm(`${item.konfirmasi} untuk ${terpilih.length} baris?`)) {
      return
    }
    setSibuk(true)
    try {
      const res = await fetch(`/api/admin/daftar/${entitas}/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: terpilih, aksi: item.nilai }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(data?.message ?? 'Aksi gagal.')
        return
      }
      toast.success(data?.message ?? 'Aksi selesai.')
      document.getElementById(formId)?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((el) => {
        el.checked = false
      })
      setTerpilih([])
    } catch {
      toast.error('Aksi gagal: tidak bisa menghubungi server.')
    } finally {
      setSibuk(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-gray-600">
        {terpilih.length > 0 ? `${terpilih.length} baris dipilih` : 'Centang baris untuk aksi massal'}
      </span>
      {aksi.map((item) => (
        <button
          key={item.nilai}
          type="button"
          disabled={sibuk || terpilih.length === 0}
          onClick={() => void jalankan(item)}
          className={item.bahaya ? BTN_Bahaya : BTN}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
