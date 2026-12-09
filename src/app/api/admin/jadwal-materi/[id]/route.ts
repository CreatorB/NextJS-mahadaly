import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import { normalisasiPola } from '@/lib/jadwal-materi'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * PATCH /api/admin/jadwal-materi/[id]  -> ubah pola jadwal
 * DELETE /api/admin/jadwal-materi/[id] -> hapus pola jadwal
 */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const { id } = await ctx.params
    const numId = Number(id)
    if (!Number.isFinite(numId)) return Response.json(fail('Pola jadwal tidak ditemukan.'), { status: 404 })

    const lama = await prisma.jadwalMateriPekan.findUnique({ where: { id: numId } })
    if (!lama) return Response.json(fail('Pola jadwal tidak ditemukan.'), { status: 404 })

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const hasil = normalisasiPola(body, lama)
    if ('error' in hasil) return Response.json(fail(hasil.error), { status: 400 })
    const nilai = hasil.nilai

    if (nilai.pengajarId && !(await prisma.pegawai.findUnique({ where: { id: nilai.pengajarId } }))) {
      return Response.json(fail('Pengajar tidak ditemukan.'), { status: 400 })
    }

    const kembar = await prisma.jadwalMateriPekan.findFirst({
      where: {
        id: { not: numId },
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

    const tersimpan = await prisma.jadwalMateriPekan.update({
      where: { id: numId },
      data: nilai,
    })

    await catatRiwayat({
      aksi: 'ubah-jadwal-materi',
      entitas: 'jadwal_materi_pekan',
      entitasId: numId,
      pegawaiId: tersimpan.pengajarId,
      sebelum: {
        pekan: lama.pekan,
        hari: lama.hari,
        jamMulai: lama.jamMulai,
        jamSelesai: lama.jamSelesai,
        materi: lama.materi,
        pengajarId: lama.pengajarId,
        daring: lama.daring,
        tampil: lama.tampil,
      },
      sesudah: {
        pekan: tersimpan.pekan,
        hari: tersimpan.hari,
        jamMulai: tersimpan.jamMulai,
        jamSelesai: tersimpan.jamSelesai,
        materi: tersimpan.materi,
        pengajarId: tersimpan.pengajarId,
        daring: tersimpan.daring,
        tampil: tersimpan.tampil,
      },
      keterangan: `Pola jadwal diubah: "${tersimpan.materi}"`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: tersimpan.id }, `Pola jadwal "${tersimpan.materi}" diperbarui.`))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Gagal mengubah pola jadwal'), { status: 500 })
  }
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const { id } = await ctx.params
    const numId = Number(id)
    if (!Number.isFinite(numId)) return Response.json(fail('Pola jadwal tidak ditemukan.'), { status: 404 })

    const lama = await prisma.jadwalMateriPekan.findUnique({ where: { id: numId } })
    if (!lama) return Response.json(fail('Pola jadwal tidak ditemukan.'), { status: 404 })

    await prisma.jadwalMateriPekan.delete({ where: { id: numId } })

    await catatRiwayat({
      aksi: 'hapus-jadwal-materi',
      entitas: 'jadwal_materi_pekan',
      entitasId: numId,
      pegawaiId: lama.pengajarId,
      sebelum: {
        pekan: lama.pekan,
        hari: lama.hari,
        jamMulai: lama.jamMulai,
        jamSelesai: lama.jamSelesai,
        materi: lama.materi,
      },
      sesudah: null,
      keterangan: `Pola jadwal dihapus: "${lama.materi}"`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: numId }, `Pola jadwal "${lama.materi}" dihapus.`))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Gagal menghapus pola jadwal'), { status: 500 })
  }
}
