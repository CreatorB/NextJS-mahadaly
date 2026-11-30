'use client'
import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { toast } from 'sonner'

const BTN =
  'inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-60'

/**
 * Unggah berkas hasil unduhan daftar (Excel/CSV) untuk diperbarui massal.
 *
 * Cara pakai: unduh daftar -> ubah kolom yang boleh diubah -> unggah kembali.
 * Baris dicocokkan lewat kolom kunci; baris yang tidak dikenal dilaporkan, tidak diubah.
 */
export function DaftarImpor({
  entitas,
  label = 'Impor',
}: {
  entitas: string
  label?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [sibuk, setSibuk] = useState(false)

  const kirim = async (file: File) => {
    setSibuk(true)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch(`/api/admin/daftar/${entitas}/import`, { method: 'POST', body: form })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(data?.message ?? 'Impor gagal.')
        return
      }
      const hasil = data?.data ?? {}
      const bagian: string[] = [`${hasil.diperbarui ?? 0} baris diperbarui`]
      if (hasil.tidakCocok?.length) bagian.push(`${hasil.tidakCocok.length} tidak dikenali`)
      if (hasil.gagal?.length) bagian.push(`${hasil.gagal.length} gagal`)
      toast.success(`Impor selesai: ${bagian.join(', ')}.`)
      if (hasil.catatan?.length) toast.info(hasil.catatan[0])
    } catch {
      toast.error('Impor gagal: tidak bisa menghubungi server.')
    } finally {
      setSibuk(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <>
      <button type="button" onClick={() => inputRef.current?.click()} disabled={sibuk} className={BTN} title="Unggah berkas daftar yang sudah diubah">
        <Upload className="h-4 w-4" /> {sibuk ? 'Memproses...' : label}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.xls,.xlsx,text/csv,application/vnd.ms-excel"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void kirim(file)
        }}
      />
    </>
  )
}
