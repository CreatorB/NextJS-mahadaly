import { ExportLink } from '@/components/admin/ExportButtons'

/**
 * Tombol unduh daftar admin (Excel + CSV) lewat route umum
 * `/api/admin/daftar/<entitas>/export`.
 */
export function DaftarEkspor({ entitas, label = 'Daftar' }: { entitas: string; label?: string }) {
  return (
    <>
      <ExportLink href={`/api/admin/daftar/${entitas}/export?format=xls`} label={`Export ${label} (Excel)`} />
      <ExportLink href={`/api/admin/daftar/${entitas}/export?format=csv`} label={`Export ${label} (CSV)`} kind="csv" />
    </>
  )
}
