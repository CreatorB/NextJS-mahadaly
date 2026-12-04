import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import { kodeSlotBaru } from '@/lib/jadwal-slot'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Body {
  id?: number
  nama?: string
  kelompokId?: number | null
  hari?: number | null
  jamMulai?: string
  jamSelesai?: string
  urutan?: number
  tipe?: string
  isActive?: boolean
}

const jamRegex = /^([01]\d|2[0-3]):[0-5]\d$/
const TIPE_SLOT = ['reguler', 'zoom_jumat']

function bersihkan(v: unknown): string {
  return String(v ?? '').trim()
}

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const slot = await prisma.slotWaktu.findMany({
      include: { kelompok: true },
      orderBy: [{ urutan: 'asc' }, { id: 'asc' }],
    })
    const kelompok = await prisma.kelompok.findMany({ orderBy: { id: 'asc' } })

    return Response.json(
      ok({
        slot: slot.map((s) => ({
          id: s.id,
          kode: s.kode,
          nama: s.nama,
          kelompokId: s.kelompokId,
          kelompokNama: s.kelompok?.nama ?? null,
          hari: s.hari,
          jamMulai: s.jamMulai,
          jamSelesai: s.jamSelesai,
          urutan: s.urutan,
          tipe: s.tipe,
          isActive: s.isActive,
        })),
        kelompok: kelompok.map((k) => ({
          id: k.id,
          kode: k.kode,
          nama: k.nama,
          keterangan: k.keterangan,
          isActive: k.isActive,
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
    const nama = bersihkan(body.nama)
    const jamMulai = bersihkan(body.jamMulai)
    const jamSelesai = bersihkan(body.jamSelesai)

    if (!nama) return Response.json(fail('Nama slot wajib diisi.'), { status: 400 })
    if (!jamRegex.test(jamMulai) || !jamRegex.test(jamSelesai)) {
      return Response.json(fail('Format jam harus HH:MM (contoh 07:30).'), { status: 400 })
    }
    if (jamMulai >= jamSelesai) {
      return Response.json(fail('Jam selesai harus setelah jam mulai.'), { status: 400 })
    }

    const hari = body.hari == null ? null : Number(body.hari)
    if (hari != null && (!Number.isFinite(hari) || hari < 0 || hari > 6)) {
      return Response.json(fail('Hari harus angka 0-6 (0=Minggu).'), { status: 400 })
    }

    const urutan = Number(body.urutan ?? 1) || 1
    const tipe = bersihkan(body.tipe) || 'reguler'
    if (!TIPE_SLOT.includes(tipe)) {
      return Response.json(fail('Tipe slot harus reguler atau zoom_jumat.'), { status: 400 })
    }
    const kelompokId = body.kelompokId ? Number(body.kelompokId) : null
    if (kelompokId) {
      const kelompok = await prisma.kelompok.findUnique({ where: { id: kelompokId } })
      if (!kelompok) return Response.json(fail('Kelompok tidak ditemukan.'), { status: 404 })
    }

    const slot = await prisma.slotWaktu.create({
      data: {
        kode: kodeSlotBaru(nama, urutan),
        nama,
        kelompokId,
        hari,
        jamMulai,
        jamSelesai,
        urutan,
        tipe,
        isActive: true,
      },
    })

    await catatRiwayat({
      aksi: 'buat-slot',
      entitas: 'jadwal',
      entitasId: slot.id,
      sesudah: { nama, jamMulai, jamSelesai, hari, urutan, tipe, kelompokId },
      keterangan: `Slot "${nama}" dibuat`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: slot.id }, `Slot "${nama}" dibuat.`))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat membuat slot.'), { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const body = (await req.json().catch(() => ({}))) as Body
    const id = Number(body.id)
    if (!Number.isFinite(id)) return Response.json(fail('Slot tidak ditemukan.'), { status: 404 })

    const lama = await prisma.slotWaktu.findUnique({ where: { id } })
    if (!lama) return Response.json(fail('Slot tidak ditemukan.'), { status: 404 })

    const jamMulai = body.jamMulai !== undefined ? bersihkan(body.jamMulai) : lama.jamMulai
    const jamSelesai = body.jamSelesai !== undefined ? bersihkan(body.jamSelesai) : lama.jamSelesai
    if (!jamRegex.test(jamMulai) || !jamRegex.test(jamSelesai)) {
      return Response.json(fail('Format jam harus HH:MM (contoh 07:30).'), { status: 400 })
    }
    if (jamMulai >= jamSelesai) {
      return Response.json(fail('Jam selesai harus setelah jam mulai.'), { status: 400 })
    }

    const hariBaru = body.hari !== undefined ? (body.hari == null ? null : Number(body.hari)) : lama.hari
    if (hariBaru != null && (!Number.isFinite(hariBaru) || hariBaru < 0 || hariBaru > 6)) {
      return Response.json(fail('Hari harus angka 0-6 (0=Minggu).'), { status: 400 })
    }
    const tipeBaru = body.tipe !== undefined ? bersihkan(body.tipe) || lama.tipe : lama.tipe
    if (!TIPE_SLOT.includes(tipeBaru)) {
      return Response.json(fail('Tipe slot harus reguler atau zoom_jumat.'), { status: 400 })
    }
    const kelompokBaru =
      body.kelompokId !== undefined
        ? body.kelompokId
          ? Number(body.kelompokId)
          : null
        : lama.kelompokId
    if (kelompokBaru) {
      const kelompok = await prisma.kelompok.findUnique({ where: { id: kelompokBaru } })
      if (!kelompok) return Response.json(fail('Kelompok tidak ditemukan.'), { status: 404 })
    }

    const data = {
      nama: body.nama !== undefined ? bersihkan(body.nama) || lama.nama : lama.nama,
      kelompokId: kelompokBaru,
      hari: hariBaru,
      jamMulai,
      jamSelesai,
      urutan: body.urutan !== undefined ? Number(body.urutan) || lama.urutan : lama.urutan,
      tipe: tipeBaru,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : lama.isActive,
    }

    const slot = await prisma.slotWaktu.update({ where: { id }, data })

    await catatRiwayat({
      aksi: 'ubah-slot',
      entitas: 'jadwal',
      entitasId: id,
      sebelum: {
        nama: lama.nama,
        jamMulai: lama.jamMulai,
        jamSelesai: lama.jamSelesai,
        hari: lama.hari,
        urutan: lama.urutan,
        isActive: lama.isActive,
      },
      sesudah: data,
      keterangan: `Slot "${lama.nama}" diubah`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: slot.id }, `Slot "${slot.nama}" diperbarui.`))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat mengubah slot.'), { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const id = Number(req.nextUrl.searchParams.get('id'))
    if (!Number.isFinite(id)) return Response.json(fail('Slot tidak ditemukan.'), { status: 404 })

    const lama = await prisma.slotWaktu.findUnique({
      where: { id },
      include: { _count: { select: { jadwal: true, badal: true, sesi: true } } },
    })
    if (!lama) return Response.json(fail('Slot tidak ditemukan.'), { status: 404 })

    const dipakai =
      lama._count.jadwal + lama._count.badal + lama._count.sesi > 0

    if (dipakai) {
      await prisma.slotWaktu.update({ where: { id }, data: { isActive: false } })
      await catatRiwayat({
        aksi: 'nonaktifkan-slot',
        entitas: 'jadwal',
        entitasId: id,
        sebelum: { nama: lama.nama, isActive: lama.isActive },
        sesudah: { nama: lama.nama, isActive: false },
        keterangan: `Slot "${lama.nama}" dinonaktifkan (sudah dipakai di jadwal/badal/sesi)`,
        actorId: session.userId,
        actorNama: session.nama,
      })
      return Response.json(
        ok({ id, dinonaktifkan: true }, `Slot "${lama.nama}" dinonaktifkan.`),
      )
    }

    await prisma.slotWaktu.delete({ where: { id } })

    await catatRiwayat({
      aksi: 'hapus-slot',
      entitas: 'jadwal',
      entitasId: id,
      sebelum: { nama: lama.nama },
      keterangan: `Slot "${lama.nama}" dihapus`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id }, `Slot "${lama.nama}" dihapus.`))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menghapus slot.'), { status: 500 })
  }
}
