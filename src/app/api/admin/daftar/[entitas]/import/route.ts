import { NextRequest } from 'next/server'
import { verifyTokenFromRequest } from '@/lib/auth'
import { ok, fail } from '@/types/api'
import { definisiDaftar } from '@/lib/daftar-admin/registri'
import { bacaTabelDariBerkas, bersihkanHeader } from '@/lib/daftar-tools'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const MAKS_UKURAN = 10 * 1024 * 1024

export async function POST(req: NextRequest, ctx: { params: Promise<{ entitas: string }> }) {
  const session = await verifyTokenFromRequest(req)
  if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

  const { entitas } = await ctx.params
  const definisi = definisiDaftar(entitas)
  if (!definisi) return Response.json(fail('Daftar tidak dikenal'), { status: 404 })
  if (session.roleId > (definisi.roleMinimal ?? 2)) {
    return Response.json(fail('Akses ditolak'), { status: 403 })
  }
  if (!definisi.impor) {
    return Response.json(fail('Daftar ini belum punya impor'), { status: 400 })
  }

  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return Response.json(fail('File belum dipilih'), { status: 400 })
  }

  const file = form.get('file')
  if (!file || typeof file === 'string') {
    return Response.json(fail('File belum dipilih'), { status: 400 })
  }
  if (file.size > MAKS_UKURAN) {
    return Response.json(fail('Ukuran file maksimal 10 MB'), { status: 400 })
  }

  const tabel = await bacaTabelDariBerkas(file)
  if (tabel.length < 2) {
    return Response.json(fail('File kosong atau tidak ada baris data'), { status: 400 })
  }

  const header = bersihkanHeader(tabel[0])
  const baris = tabel.slice(1)

  try {
    const hasil = await definisi.impor(header, baris)
    return Response.json(ok(hasil, `Impor selesai: ${hasil.diperbarui} baris diperbarui.`))
  } catch (e) {
    const pesan = e instanceof Error ? e.message : 'Impor gagal.'
    return Response.json(fail(`Impor gagal: ${pesan}`), { status: 400 })
  }
}
