import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * POST /api/admin/jadwal-materi
 *
 * Pola jadwal per pekan: satu baris = satu sesi (hari + jam + materi + pengajar)
 * pada pola mingguan yang berlaku berulang tiap bulan.
 */
interface Body {
  id?: number | null
  pekan?: number
  hari?: number
  jamMulai?: string
  jamSelesai?: string
  materi?: string
  pengajarId?: number | null
  prodi?: string | null
  kelas?: string | null
  daring?: boolean
  catatan?: string | null
  tampil?: boolean
}

const bersihkan = (v: unknown) => (v == null ? '' : String(v).trim())

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const pekan = Number(req.nextUrl.searchParams.get('pekan') ?? 0)
    const baris = await prisma.jadwalMateriPekan.findMany({
      where: pekan > 0 ? { pekan } : {},
      include: { pengajar: { select: { id: true, nama: true, jabatan: true } } },
      orderBy: [{ pekan: 'asc' }, { hari: 'asc' }, { jamMulai: 'asc' }, { id: 'asc' }],
    })

    return Response.json(ok({ jadwal: baris }))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Gagal memuat pola jadwal'), { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const body = (await req.json().catch(() => ({}))) as Body
    const pekan = Number(body.pekan ?? 0)
    const hari = Number(body.hari ?? -1)
    const jamMulai = bersihkan(body.jamMulai)
    const jamSelesai = bersihkan(body.jamSelesai)
    const materi = bersihkan(body.materi)

    if (pekan < 1 || pekan > 4) return Response.json(fail('Pekan harus 1 sampai 4.'), { status: 400 })
    if (hari < 0 || hari > 6) return Response.json(fail('Hari tidak valid.'), { status: 400 })
    if (!jamMulai || !jamSelesai) return Response.json(fail('Jam mulai dan jam selesai wajib diisi.'), { status: 400 })
    if (!materi) return Response.json(fail('Materi wajib diisi.'), { status: 400 })

    const pengajarId = body.pengajarId ? Number(body.pengajarId) : null
    if (pengajarId && !(await prisma.pegawai.findUnique({ where: { id: pengajarId } }))) {
      return Response.json(fail('Pengajar tidak ditemukan.'), { status: 400 })
    }

    const tersimpan = await prisma.jadwalMateriPekan.create({
      data: {
        pekan,
        hari,
        jamMulai,
        jamSelesai,
        materi,
        pengajarId,
        prodi: bersihkan(body.prodi) || null,
        kelas: bersihkan(body.kelas) || null,
        daring: Boolean(body.daring),
        catatan: bersihkan(body.catatan) || null,
        tampil: body.tampil !== false,
      },
    })

    await catatRiwayat({
      aksi: 'buat-jadwal-materi',
      entitas: 'jadwal_materi_pekan',
      entitasId: tersimpan.id,
      pegawaiId: pengajarId,
      sesudah: { pekan, hari, jamMulai, jamSelesai, materi, pengajarId },
      keterangan: `Pola jadwal pekan ${pekan}: "${materi}" ${hari} ${jamMulai}-${jamSelesai}`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: tersimpan.id }, `Pola jadwal "${materi}" ditambahkan.`))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Gagal menyimpan pola jadwal'), { status: 500 })
  }
}
