import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const bersihkan = (v: unknown) => (v == null ? '' : String(v).trim())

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

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const lama = await prisma.jadwalMateriPekan.findUnique({ where: { id: numId } })
    if (!lama) return Response.json(fail('Pola jadwal tidak ditemukan.'), { status: 404 })

    const data: Record<string, unknown> = {}
    if (body.pekan !== undefined) data.pekan = Number(body.pekan)
    if (body.hari !== undefined) data.hari = Number(body.hari)
    if (body.jamMulai !== undefined) data.jamMulai = bersihkan(body.jamMulai)
    if (body.jamSelesai !== undefined) data.jamSelesai = bersihkan(body.jamSelesai)
    if (body.materi !== undefined) data.materi = bersihkan(body.materi)
    if (body.pengajarId !== undefined) data.pengajarId = body.pengajarId ? Number(body.pengajarId) : null
    if (body.prodi !== undefined) data.prodi = bersihkan(body.prodi) || null
    if (body.kelas !== undefined) data.kelas = bersihkan(body.kelas) || null
    if (body.daring !== undefined) data.daring = Boolean(body.daring)
    if (body.catatan !== undefined) data.catatan = bersihkan(body.catatan) || null
    if (body.tampil !== undefined) data.tampil = Boolean(body.tampil)

    if (data.pekan !== undefined && (Number(data.pekan) < 1 || Number(data.pekan) > 4)) {
      return Response.json(fail('Pekan harus 1 sampai 4.'), { status: 400 })
    }
    if (data.hari !== undefined && (Number(data.hari) < 0 || Number(data.hari) > 6)) {
      return Response.json(fail('Hari tidak valid.'), { status: 400 })
    }
    if (data.jamMulai === '' || data.jamSelesai === '' || data.materi === '') {
      return Response.json(fail('Jam dan materi wajib diisi.'), { status: 400 })
    }

    const tersimpan = await prisma.jadwalMateriPekan.update({
      where: { id: numId },
      data: data as never,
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
