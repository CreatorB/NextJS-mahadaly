import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import {
  STATUS_BADAL_DIAJUKAN,
  STATUS_BADAL_DISETUJUI,
  STATUS_BADAL_DITOLAK,
  STATUS_TERSEDIA,
  validasiPengganti,
} from '@/lib/jadwal-slot'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Body {
  id?: number
  tanggal?: string
  slotId?: number
  sesiId?: number | null
  pengajarAsliId?: number
  pengajarPenggantiId?: number
  alasan?: string
  catatan?: string | null
  status?: string
  konfirmasiTersedia?: boolean
}

function bersihkan(v: unknown): string {
  return String(v ?? '').trim()
}

function keTanggal(v: unknown): Date | null {
  const s = bersihkan(v)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null
  const d = new Date(`${s}T00:00:00.000Z`)
  return Number.isNaN(d.getTime()) ? null : d
}

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const dari = keTanggal(req.nextUrl.searchParams.get('dari'))
    const sampai = keTanggal(req.nextUrl.searchParams.get('sampai'))

    const badal = await prisma.transaksiBadal.findMany({
      where: {
        ...(dari || sampai
          ? { tanggal: { ...(dari ? { gte: dari } : {}), ...(sampai ? { lte: sampai } : {}) } }
          : {}),
      },
      include: {
        slot: true,
        pengajarAsli: { select: { id: true, nama: true } },
        pengajarPengganti: { select: { id: true, nama: true } },
        sesi: { select: { id: true, materi: true } },
      },
      orderBy: [{ tanggal: 'desc' }, { slotId: 'asc' }],
    })

    const pegawai = await prisma.pegawai.findMany({
      where: { isActive: true },
      select: { id: true, nama: true, jabatan: true },
      orderBy: { nama: 'asc' },
    })

    return Response.json(
      ok({
        badal: badal.map((b) => ({
          id: b.id,
          tanggal: b.tanggal.toISOString().slice(0, 10),
          slotId: b.slotId,
          slotNama: b.slot.nama,
          jam: `${b.slot.jamMulai}-${b.slot.jamSelesai}`,
          sesiId: b.sesiId,
          sesiMateri: b.sesi?.materi ?? null,
          pengajarAsliId: b.pengajarAsliId,
          pengajarAsliNama: b.pengajarAsli.nama,
          pengajarPenggantiId: b.pengajarPenggantiId,
          pengajarPenggantiNama: b.pengajarPengganti.nama,
          alasan: b.alasan,
          status: b.status,
          catatan: b.catatan,
        })),
        pegawai,
      }),
    )
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan'), { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const body = (await req.json().catch(() => ({}))) as Body
    const tanggal = keTanggal(body.tanggal)
    const slotId = Number(body.slotId)
    const pengajarAsliId = Number(body.pengajarAsliId)
    const pengajarPenggantiId = Number(body.pengajarPenggantiId)
    const alasan = bersihkan(body.alasan)

    if (!tanggal) return Response.json(fail('Tanggal wajib diisi (YYYY-MM-DD).'), { status: 400 })
    if (!Number.isFinite(slotId)) {
      return Response.json(fail('Slot waktu wajib dipilih.'), { status: 400 })
    }
    if (!Number.isFinite(pengajarAsliId) || pengajarAsliId <= 0) {
      return Response.json(fail('Pengajar asli wajib dipilih.'), { status: 400 })
    }
    if (!Number.isFinite(pengajarPenggantiId) || pengajarPenggantiId <= 0) {
      return Response.json(fail('Dosen pengganti wajib dipilih.'), { status: 400 })
    }
    if (!alasan) return Response.json(fail('Alasan badal wajib diisi.'), { status: 400 })

    const slot = await prisma.slotWaktu.findUnique({ where: { id: slotId } })
    if (!slot) return Response.json(fail('Slot waktu tidak ditemukan.'), { status: 404 })

    const bentrok = await prisma.transaksiBadal.findUnique({
      where: {
        tanggal_slotId_pengajarAsliId: {
          tanggal,
          slotId,
          pengajarAsliId,
        },
      },
    })
    if (bentrok && bentrok.status !== STATUS_BADAL_DITOLAK) {
      return Response.json(
        fail('Sudah ada transaksi badal untuk pengajar asli pada tanggal dan slot itu.'),
        { status: 400 },
      )
    }

    const status = bersihkan(body.status) || STATUS_BADAL_DISETUJUI
    if (![STATUS_BADAL_DISETUJUI, STATUS_BADAL_DITOLAK, STATUS_BADAL_DIAJUKAN].includes(status)) {
      return Response.json(fail('Status badal tidak dikenal.'), { status: 400 })
    }

    const validasi = await validasiPengganti({ tanggal, slotId, pengajarAsliId, pengajarPenggantiId })
    if (!validasi.ok) {
      return Response.json(fail(validasi.pesan ?? 'Pengganti tidak valid.'), { status: 400 })
    }

    if (body.konfirmasiTersedia) {
      await prisma.ketersediaanPengajar.upsert({
        where: {
          pegawaiId_tanggal_slotId: {
            pegawaiId: pengajarPenggantiId,
            tanggal,
            slotId,
          },
        },
        create: {
          pegawaiId: pengajarPenggantiId,
          tanggal,
          slotId,
          status: STATUS_TERSEDIA,
          catatan: 'Dikonfirmasi saat membuat badal',
        },
        update: { status: STATUS_TERSEDIA },
      })
    }

    const badal = bentrok
      ? await prisma.transaksiBadal.update({
          where: { id: bentrok.id },
          data: {
            pengajarPenggantiId,
            alasan,
            status,
            catatan: bersihkan(body.catatan) || null,
            sesiId: body.sesiId ? Number(body.sesiId) : null,
            createdById: session.userId,
          },
        })
      : await prisma.transaksiBadal.create({
          data: {
            tanggal,
            slotId,
            sesiId: body.sesiId ? Number(body.sesiId) : null,
            pengajarAsliId,
            pengajarPenggantiId,
            alasan,
            status,
            catatan: bersihkan(body.catatan) || null,
            createdById: session.userId,
          },
        })

    await catatRiwayat({
      aksi: 'buat-badal',
      entitas: 'jadwal',
      entitasId: badal.id,
      sebelum: bentrok
        ? { pengajarPenggantiId: bentrok.pengajarPenggantiId, status: bentrok.status }
        : null,
      sesudah: {
        tanggal: body.tanggal,
        slotNama: slot.nama,
        pengajarAsliId,
        pengajarPenggantiId,
        alasan,
        status,
      },
      keterangan: `Badal ${body.tanggal} ${slot.nama}: pengajar ${pengajarAsliId} -> ${pengajarPenggantiId}`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: badal.id }, 'Transaksi badal disimpan.'))
  } catch (e) {
    if (e && typeof e === 'object' && 'code' in e && (e as { code?: string }).code === 'P2002') {
      return Response.json(
        fail('Sudah ada transaksi badal untuk pengajar asli pada tanggal dan slot itu.'),
        { status: 400 },
      )
    }
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menyimpan badal.'), { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const body = (await req.json().catch(() => ({}))) as Body
    const id = Number(body.id)
    const status = bersihkan(body.status)

    if (!Number.isFinite(id)) return Response.json(fail('Transaksi badal tidak ditemukan.'), { status: 404 })
    if (![STATUS_BADAL_DISETUJUI, STATUS_BADAL_DITOLAK, STATUS_BADAL_DIAJUKAN].includes(status)) {
      return Response.json(fail('Status badal tidak dikenal.'), { status: 400 })
    }

    const lama = await prisma.transaksiBadal.findUnique({ where: { id } })
    if (!lama) return Response.json(fail('Transaksi badal tidak ditemukan.'), { status: 404 })

    const badal = await prisma.transaksiBadal.update({
      where: { id },
      data: {
        status,
        catatan: body.catatan !== undefined ? bersihkan(body.catatan) || null : lama.catatan,
      },
    })

    await catatRiwayat({
      aksi: 'ubah-badal',
      entitas: 'jadwal',
      entitasId: id,
      sebelum: { status: lama.status },
      sesudah: { status },
      keterangan: `Status badal diubah menjadi ${status}`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: badal.id }, 'Status badal diperbarui.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat mengubah badal.'), { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const id = Number(req.nextUrl.searchParams.get('id'))
    if (!Number.isFinite(id)) return Response.json(fail('Transaksi badal tidak ditemukan.'), { status: 404 })

    const lama = await prisma.transaksiBadal.findUnique({ where: { id } })
    if (!lama) return Response.json(fail('Transaksi badal tidak ditemukan.'), { status: 404 })

    await prisma.transaksiBadal.delete({ where: { id } })

    await catatRiwayat({
      aksi: 'hapus-badal',
      entitas: 'jadwal',
      entitasId: id,
      sebelum: { pengajarAsliId: lama.pengajarAsliId, pengajarPenggantiId: lama.pengajarPenggantiId },
      keterangan: 'Transaksi badal dihapus',
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id }, 'Transaksi badal dihapus.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menghapus badal.'), { status: 500 })
  }
}
