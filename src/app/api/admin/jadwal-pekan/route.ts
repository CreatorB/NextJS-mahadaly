import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import { MAKS_PEKAN } from '@/lib/jadwal-slot'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Body {
  pegawaiId?: number
  pekan?: number
  slotId?: number
  tanggalEfektif?: string
  tanggalBerakhir?: string | null
}

function keTanggal(v: unknown): Date | null {
  const s = String(v ?? '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null
  const d = new Date(`${s}T00:00:00.000Z`)
  return Number.isNaN(d.getTime()) ? null : d
}

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const paramPegawai = req.nextUrl.searchParams.get('pegawaiId')
    const pegawaiId = paramPegawai === null ? null : Number(paramPegawai)
    const jadwal = await prisma.jadwalPegawai.findMany({
      where: {
        ...(pegawaiId !== null && Number.isFinite(pegawaiId) && pegawaiId > 0 ? { pegawaiId } : {}),
      },
      include: { slot: true, pegawai: { select: { nama: true } } },
      orderBy: [{ pegawaiId: 'asc' }, { pekan: 'asc' }, { slotId: 'asc' }, { tanggalEfektif: 'desc' }],
    })

    return Response.json(
      ok({
        jadwal: jadwal.map((j) => ({
          id: j.id,
          pegawaiId: j.pegawaiId,
          pegawaiNama: j.pegawai.nama,
          pekan: j.pekan,
          slotId: j.slotId,
          slotNama: j.slot.nama,
          slotKode: j.slot.kode,
          jamMulai: j.slot.jamMulai,
          jamSelesai: j.slot.jamSelesai,
          tanggalEfektif: j.tanggalEfektif.toISOString().slice(0, 10),
          tanggalBerakhir: j.tanggalBerakhir ? j.tanggalBerakhir.toISOString().slice(0, 10) : null,
          isActive: j.isActive,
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
    const pekan = Number(body.pekan)
    const slotId = Number(body.slotId)
    const tanggalEfektif = keTanggal(body.tanggalEfektif)

    if (!Number.isFinite(pegawaiId) || pegawaiId <= 0) {
      return Response.json(fail('Pegawai tidak valid.'), { status: 400 })
    }
    if (!Number.isFinite(pekan) || pekan < 1 || pekan > MAKS_PEKAN) {
      return Response.json(fail(`Pekan harus 1-${MAKS_PEKAN}.`), { status: 400 })
    }
    if (!Number.isFinite(slotId)) {
      return Response.json(fail('Slot waktu wajib dipilih.'), { status: 400 })
    }
    if (!tanggalEfektif) {
      return Response.json(fail('Tanggal efektif wajib diisi (YYYY-MM-DD).'), { status: 400 })
    }

    const [pegawai, slot] = await Promise.all([
      prisma.pegawai.findUnique({ where: { id: pegawaiId }, select: { id: true, nama: true } }),
      prisma.slotWaktu.findUnique({ where: { id: slotId } }),
    ])
    if (!pegawai) return Response.json(fail('Pegawai tidak ditemukan.'), { status: 404 })
    if (!slot) return Response.json(fail('Slot waktu tidak ditemukan.'), { status: 404 })

    const aktif = await prisma.jadwalPegawai.findMany({
      where: { pegawaiId, pekan, slotId, isActive: true },
    })

    for (const lama of aktif) {
      const mulai = lama.tanggalEfektif.getTime()
      const selesai = lama.tanggalBerakhir ? lama.tanggalBerakhir.getTime() : Number.MAX_SAFE_INTEGER
      if (mulai <= tanggalEfektif.getTime() && selesai >= tanggalEfektif.getTime()) {
        await prisma.jadwalPegawai.update({
          where: { id: lama.id },
          data: {
            tanggalBerakhir: new Date(tanggalEfektif.getTime() - 86400000),
          },
        })
      }
    }

    const jadwal = await prisma.jadwalPegawai.upsert({
      where: {
        pegawaiId_pekan_slotId_tanggalEfektif: {
          pegawaiId,
          pekan,
          slotId,
          tanggalEfektif,
        },
      },
      create: { pegawaiId, pekan, slotId, tanggalEfektif, isActive: true },
      update: { tanggalBerakhir: null, isActive: true },
    })

    await catatRiwayat({
      aksi: 'set-jadwal-pekan',
      entitas: 'jadwal',
      entitasId: jadwal.id,
      pegawaiId,
      sesudah: { pekan, slotId, slotNama: slot.nama, tanggalEfektif: body.tanggalEfektif },
      keterangan: `${pegawai.nama} - Pekan ${pekan} - ${slot.nama} mulai ${body.tanggalEfektif}`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(
      ok({ id: jadwal.id }, `Jadwal ${pegawai.nama} Pekan ${pekan} disimpan.`),
    )
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menyimpan jadwal.'), { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const body = (await req.json().catch(() => ({}))) as Body
    const pegawaiId = Number(body.pegawaiId)
    const pekan = Number(body.pekan)
    const sampai = keTanggal(body.tanggalEfektif) ?? new Date()

    if (!Number.isFinite(pegawaiId) || !Number.isFinite(pekan)) {
      return Response.json(fail('Pegawai atau pekan tidak valid.'), { status: 400 })
    }

    const aktif = await prisma.jadwalPegawai.findMany({
      where: { pegawaiId, pekan, isActive: true },
    })

    for (const lama of aktif) {
      await prisma.jadwalPegawai.update({
        where: { id: lama.id },
        data: {
          tanggalBerakhir: new Date(sampai.getTime() - 86400000),
        },
      })
    }

    await catatRiwayat({
      aksi: 'hapus-jadwal-pekan',
      entitas: 'jadwal',
      pegawaiId,
      keterangan: 'Jadwal pekan dihapus',
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ pegawaiId, pekan }, 'Jadwal pekan dihapus.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menghapus jadwal.'), { status: 500 })
  }
}
