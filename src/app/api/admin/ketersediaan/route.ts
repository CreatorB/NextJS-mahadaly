import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import { STATUS_PENDING, STATUS_TERSEDIA, STATUS_TIDAK_TERSEDIA } from '@/lib/jadwal-slot'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Body {
  pegawaiId?: number
  tanggal?: string
  slotId?: number
  status?: string
  catatan?: string | null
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

    const tanggal = keTanggal(req.nextUrl.searchParams.get('tanggal'))
    const slotId = Number(req.nextUrl.searchParams.get('slotId'))

    const ketersediaan = await prisma.ketersediaanPengajar.findMany({
      where: {
        ...(tanggal ? { tanggal } : {}),
        ...(Number.isFinite(slotId) ? { slotId } : {}),
      },
      include: {
        pegawai: { select: { id: true, nama: true, jabatan: true } },
        slot: { select: { id: true, nama: true, jamMulai: true, jamSelesai: true } },
      },
      orderBy: [{ tanggal: 'asc' }, { slotId: 'asc' }],
    })

    return Response.json(
      ok({
        ketersediaan: ketersediaan.map((k) => ({
          id: k.id,
          pegawaiId: k.pegawaiId,
          pegawaiNama: k.pegawai.nama,
          jabatan: k.pegawai.jabatan,
          tanggal: k.tanggal.toISOString().slice(0, 10),
          slotId: k.slotId,
          slotNama: k.slot.nama,
          jam: `${k.slot.jamMulai}-${k.slot.jamSelesai}`,
          status: k.status,
          catatan: k.catatan,
        })),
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
    const pegawaiId = Number(body.pegawaiId)
    const slotId = Number(body.slotId)
    const tanggal = keTanggal(body.tanggal)
    const status = bersihkan(body.status) || STATUS_PENDING

    if (!Number.isFinite(pegawaiId) || pegawaiId <= 0) {
      return Response.json(fail('Pegawai tidak valid.'), { status: 400 })
    }
    if (!Number.isFinite(slotId)) {
      return Response.json(fail('Slot waktu wajib dipilih.'), { status: 400 })
    }
    if (!tanggal) {
      return Response.json(fail('Tanggal wajib diisi (YYYY-MM-DD).'), { status: 400 })
    }
    if (![STATUS_TERSEDIA, STATUS_TIDAK_TERSEDIA, STATUS_PENDING].includes(status)) {
      return Response.json(fail('Status ketersediaan tidak dikenal.'), { status: 400 })
    }

    const pegawai = await prisma.pegawai.findUnique({
      where: { id: pegawaiId },
      select: { id: true, nama: true },
    })
    if (!pegawai) return Response.json(fail('Pegawai tidak ditemukan.'), { status: 404 })

    const slot = await prisma.slotWaktu.findUnique({ where: { id: slotId } })
    if (!slot) return Response.json(fail('Slot waktu tidak ditemukan.'), { status: 404 })

    const lama = await prisma.ketersediaanPengajar.findUnique({
      where: { pegawaiId_tanggal_slotId: { pegawaiId, tanggal, slotId } },
    })

    const ketersediaan = await prisma.ketersediaanPengajar.upsert({
      where: { pegawaiId_tanggal_slotId: { pegawaiId, tanggal, slotId } },
      create: {
        pegawaiId,
        tanggal,
        slotId,
        status,
        catatan: bersihkan(body.catatan) || null,
      },
      update: {
        status,
        catatan:
          body.catatan !== undefined
            ? bersihkan(body.catatan) || null
            : lama?.catatan ?? null,
      },
    })

    await catatRiwayat({
      aksi: 'set-ketersediaan',
      entitas: 'jadwal',
      entitasId: ketersediaan.id,
      pegawaiId,
      sebelum: lama ? { status: lama.status } : null,
      sesudah: { status, tanggal: body.tanggal, slotNama: slot.nama },
      keterangan: `Ketersediaan ${pegawai.nama} - ${body.tanggal} - ${slot.nama} = ${status}`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: ketersediaan.id }, 'Ketersediaan pengajar disimpan.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menyimpan ketersediaan.'), { status: 500 })
  }
}
