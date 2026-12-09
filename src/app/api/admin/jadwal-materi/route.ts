import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import { normalisasiPola } from '@/lib/jadwal-materi'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * POST /api/admin/jadwal-materi
 *
 * Pola jadwal per pekan: satu baris = satu sesi (hari + jam + materi + pengajar)
 * pada pola mingguan yang berlaku berulang tiap bulan.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const pekan = Number(req.nextUrl.searchParams.get('pekan') ?? 0)
    const baris = await prisma.jadwalMateriPekan.findMany({
      where: Number.isFinite(pekan) && pekan > 0 ? { pekan } : {},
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

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const hasil = normalisasiPola(body)
    if ('error' in hasil) return Response.json(fail(hasil.error), { status: 400 })
    const nilai = hasil.nilai

    if (nilai.pengajarId && !(await prisma.pegawai.findUnique({ where: { id: nilai.pengajarId } }))) {
      return Response.json(fail('Pengajar tidak ditemukan.'), { status: 400 })
    }

    const kembar = await prisma.jadwalMateriPekan.findFirst({
      where: {
        pekan: nilai.pekan,
        hari: nilai.hari,
        jamMulai: nilai.jamMulai,
        jamSelesai: nilai.jamSelesai,
        materi: nilai.materi,
      },
    })
    if (kembar) {
      return Response.json(fail('Sesi dengan materi dan jam yang sama sudah ada di pekan ini.'), {
        status: 400,
      })
    }

    const tersimpan = await prisma.jadwalMateriPekan.create({ data: nilai })

    await catatRiwayat({
      aksi: 'buat-jadwal-materi',
      entitas: 'jadwal_materi_pekan',
      entitasId: tersimpan.id,
      pegawaiId: nilai.pengajarId,
      sesudah: {
        pekan: nilai.pekan,
        hari: nilai.hari,
        jamMulai: nilai.jamMulai,
        jamSelesai: nilai.jamSelesai,
        materi: nilai.materi,
        pengajarId: nilai.pengajarId,
      },
      keterangan: `Pola jadwal pekan ${nilai.pekan}: "${nilai.materi}" ${nilai.hari} ${nilai.jamMulai}-${nilai.jamSelesai}`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: tersimpan.id }, `Pola jadwal "${nilai.materi}" ditambahkan.`))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Gagal menyimpan pola jadwal'), { status: 500 })
  }
}
