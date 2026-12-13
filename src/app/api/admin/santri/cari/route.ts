import { NextRequest } from 'next/server'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { cariSiswa, sumberDariRef } from '@/lib/absensi-siswa'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const sp = req.nextUrl.searchParams
    const q = (sp.get('q') ?? '').trim()
    const sumber = sumberDariRef(sp.get('sumber'))
    const limitRaw = Number(sp.get('limit'))
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 100) : 20

    if (q.length < 2) {
      return Response.json(ok({ hasil: [], minimalKarakter: 2 }, 'Masukkan minimal 2 huruf untuk mencari.'))
    }

    const hasil = await cariSiswa({ q, sumber: sumber ?? undefined, limit })
    return Response.json(ok({ hasil }, `${hasil.length} Santri ditemukan.`))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat mencari Santri.'), { status: 500 })
  }
}
