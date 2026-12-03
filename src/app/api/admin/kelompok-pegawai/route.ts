import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Body {
  pegawaiId?: number
  kelompokId?: number | null
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const body = (await req.json().catch(() => ({}))) as Body
    const pegawaiId = Number(body.pegawaiId)
    if (!Number.isFinite(pegawaiId) || pegawaiId <= 0) {
      return Response.json(fail('Pegawai tidak valid.'), { status: 400 })
    }

    const kelompokId = body.kelompokId ? Number(body.kelompokId) : null
    if (kelompokId && (!Number.isFinite(kelompokId) || kelompokId <= 0)) {
      return Response.json(fail('Kelompok tidak valid.'), { status: 400 })
    }

    const pegawai = await prisma.pegawai.findUnique({ where: { id: pegawaiId } })
    if (!pegawai) return Response.json(fail('Pegawai tidak ditemukan.'), { status: 404 })

    let namaKelompok: string | null = null
    if (kelompokId) {
      const kelompok = await prisma.kelompok.findUnique({ where: { id: kelompokId } })
      if (!kelompok) return Response.json(fail('Kelompok tidak ditemukan.'), { status: 404 })
      namaKelompok = kelompok.nama
    }

    await prisma.pegawai.update({ where: { id: pegawaiId }, data: { kelompokId } })

    await catatRiwayat({
      aksi: 'ubah-kelompok-pegawai',
      entitas: 'pegawai',
      entitasId: pegawaiId,
      sebelum: { kelompokId: pegawai.kelompokId },
      sesudah: { kelompokId, kelompokNama: namaKelompok },
      keterangan: `Kelompok pegawai ${pegawai.nama} diubah menjadi ${namaKelompok ?? 'bawaan (pegawai)'}`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ pegawaiId, kelompokId }, 'Kelompok pegawai diperbarui.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menyimpan kelompok pegawai.'), { status: 500 })
  }
}
