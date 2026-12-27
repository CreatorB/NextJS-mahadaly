import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import { LABEL_JENIS, terapkanPengajuanDisetujui } from '@/lib/pengajuan'
import {
  TIPE_HASIL_PENGAJUAN_PEGAWAI,
  kirimNotifikasiPegawai,
} from '@/lib/notifikasi-pegawai'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Body {
  aksi?: string
  alasan?: string
}

/**
 * PATCH /api/admin/pengajuan/[id]
 * aksi: setujui | tolak
 */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const { id } = await ctx.params
    const pengajuanId = Number(id)
    if (!Number.isFinite(pengajuanId)) {
      return Response.json(fail('Pengajuan tidak ditemukan.'), { status: 404 })
    }

    const pengajuan = await prisma.pengajuan.findUnique({ where: { id: pengajuanId } })
    if (!pengajuan) return Response.json(fail('Pengajuan tidak ditemukan.'), { status: 404 })
    if (pengajuan.status !== 'menunggu') {
      return Response.json(fail('Pengajuan sudah diproses.'), { status: 400 })
    }

    const body = (await req.json().catch(() => ({}))) as Body
    const aksi = String(body.aksi ?? '')
    const alasan = String(body.alasan ?? '').trim()

    if (aksi === 'setujui') {
      const jumlah = await terapkanPengajuanDisetujui(pengajuan)
      const upd = await prisma.pengajuan.updateMany({
        where: { id: pengajuanId, status: 'menunggu' },
        data: {
          status: 'disetujui',
          reviewedAt: new Date(),
          reviewedBy: session.userId,
          alasanVerifikasi: alasan || null,
        },
      })
      if (upd.count === 0) {
        return Response.json(fail('Pengajuan sudah diproses.'), { status: 400 })
      }
      await catatRiwayat({
        aksi: 'setujui',
        entitas: 'pengajuan',
        entitasId: pengajuanId,
        pegawaiId: pengajuan.pegawaiId,
        sebelum: { status: 'menunggu' },
        sesudah: { status: 'disetujui', jumlahCatatan: jumlah },
        keterangan: alasan || null,
        actorId: session.userId,
        actorNama: session.nama,
      })
      const terkirim = await kirimNotifikasiPegawai({
        pegawaiId: pengajuan.pegawaiId,
        type: TIPE_HASIL_PENGAJUAN_PEGAWAI,
        title: 'Pengajuan disetujui',
        message: `Pengajuan ${LABEL_JENIS[pengajuan.jenis] ?? pengajuan.jenis} Anda tanggal ${pengajuan.tanggalMulai
          .toISOString()
          .slice(0, 10)} sudah disetujui admin. ${jumlah} catatan absensi dibuat otomatis.${
          alasan ? ` Catatan admin: ${alasan}` : ''
        }`,
      })
      return Response.json(
        ok(
          { jumlahCatatan: jumlah, notifikasiTerkirim: terkirim },
          `Pengajuan disetujui, ${jumlah} catatan absensi dibuat.`,
        ),
      )
    }

    if (aksi === 'tolak') {
      if (!alasan) {
        return Response.json(fail('Tuliskan alasan penolakan.'), { status: 400 })
      }
      const upd = await prisma.pengajuan.updateMany({
        where: { id: pengajuanId, status: 'menunggu' },
        data: {
          status: 'ditolak',
          reviewedAt: new Date(),
          reviewedBy: session.userId,
          alasanVerifikasi: alasan,
        },
      })
      if (upd.count === 0) {
        return Response.json(fail('Pengajuan sudah diproses.'), { status: 400 })
      }
      await catatRiwayat({
        aksi: 'tolak',
        entitas: 'pengajuan',
        entitasId: pengajuanId,
        pegawaiId: pengajuan.pegawaiId,
        sebelum: { status: 'menunggu' },
        sesudah: { status: 'ditolak' },
        keterangan: alasan,
        actorId: session.userId,
        actorNama: session.nama,
      })
      const terkirim = await kirimNotifikasiPegawai({
        pegawaiId: pengajuan.pegawaiId,
        type: TIPE_HASIL_PENGAJUAN_PEGAWAI,
        title: 'Pengajuan ditolak',
        message: `Pengajuan ${LABEL_JENIS[pengajuan.jenis] ?? pengajuan.jenis} Anda tanggal ${pengajuan.tanggalMulai
          .toISOString()
          .slice(0, 10)} ditolak admin. Alasan: ${alasan}`,
      })
      return Response.json(
        ok({ id: pengajuanId, notifikasiTerkirim: terkirim }, 'Pengajuan ditolak.'),
      )
    }

    return Response.json(fail('Aksi tidak dikenal.'), { status: 400 })
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat memproses pengajuan.'), { status: 500 })
  }
}
