import { NextRequest } from 'next/server'
import { verifyTokenFromRequest } from '@/lib/auth'
import { ok, fail } from '@/types/api'
import { definisiDaftar } from '@/lib/daftar-admin/registri'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(req: NextRequest, ctx: { params: Promise<{ entitas: string }> }) {
  const session = await verifyTokenFromRequest(req)
  if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

  const { entitas } = await ctx.params
  const definisi = definisiDaftar(entitas)
  if (!definisi) return Response.json(fail('Daftar tidak dikenal'), { status: 404 })
  if (session.roleId > (definisi.roleMinimal ?? 2)) {
    return Response.json(fail('Akses ditolak'), { status: 403 })
  }
  if (!definisi.bulk) {
    return Response.json(fail('Daftar ini belum punya aksi massal'), { status: 400 })
  }

  let body: { ids?: unknown; aksi?: unknown; nilai?: unknown }
  try {
    body = await req.json()
  } catch {
    return Response.json(fail('Data permintaan tidak valid'), { status: 400 })
  }

  const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0) : []
  if (ids.length === 0) return Response.json(fail('Pilih minimal satu baris'), { status: 400 })

  const aksi = typeof body.aksi === 'string' ? body.aksi : ''
  const nilai = typeof body.nilai === 'string' ? body.nilai : undefined

  try {
    const pesan = await definisi.bulk({ ids, aksi, nilai })
    return Response.json(ok({ jumlah: ids.length }, pesan))
  } catch (e) {
    const pesan = e instanceof Error ? e.message : 'Aksi gagal dijalankan.'
    return Response.json(fail(pesan), { status: 400 })
  }
}
