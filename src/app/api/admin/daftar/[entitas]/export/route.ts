import { NextRequest } from 'next/server'
import { verifyTokenFromRequest } from '@/lib/auth'
import { fail } from '@/types/api'
import { definisiDaftar } from '@/lib/daftar-admin/registri'
import { responsUnduhan } from '@/lib/daftar-tools'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(req: NextRequest, ctx: { params: Promise<{ entitas: string }> }) {
  const session = await verifyTokenFromRequest(req)
  if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

  const { entitas } = await ctx.params
  const definisi = definisiDaftar(entitas)
  if (!definisi) return Response.json(fail('Daftar tidak dikenal'), { status: 404 })
  if (session.roleId > (definisi.roleMinimal ?? 2)) {
    return Response.json(fail('Akses ditolak'), { status: 403 })
  }
  if (!definisi.tabel) {
    return Response.json(fail('Daftar ini tidak punya export'), { status: 400 })
  }

  const format = req.nextUrl.searchParams.get('format') === 'csv' ? 'csv' : 'xls'
  const { header, rows } = await definisi.tabel()

  return responsUnduhan({
    header,
    rows,
    namaBerkas: `daftar-${entitas}`,
    format,
    sheetName: definisi.label,
  })
}
