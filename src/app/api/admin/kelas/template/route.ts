import { NextRequest } from 'next/server'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail } from '@/types/api'
import { csvText, downloadHeaders, excelXml, exportFileName } from '@/lib/export'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const HEADER = ['Nama', 'NIS', 'Jenis']
const CONTOH = [
  ['Ahmad Fauzi', 'HKI-2026-0001', 'HKI'],
  ['Siti Rahma', 'KIAS-2026-0002', 'KIAS'],
]

export async function GET(req: NextRequest) {
  if (!(await requireAdminApi(req))) return Response.json(fail('Akses ditolak'), { status: 401 })

  const format = (req.nextUrl.searchParams.get('format') ?? 'xls').toLowerCase()
  if (format === 'csv') {
    const body = csvText(HEADER, CONTOH)
    return new Response(body, {
      status: 200,
      headers: downloadHeaders(exportFileName('template-import-kelas', 'csv'), 'text/csv; charset=utf-8'),
    })
  }

  const body = excelXml('Template Import Kelas', HEADER, CONTOH)
  return new Response(body, {
    status: 200,
    headers: downloadHeaders(
      exportFileName('template-import-kelas', 'xls'),
      'application/vnd.ms-excel; charset=utf-8',
    ),
  })
}
