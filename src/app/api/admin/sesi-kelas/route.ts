import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Body {
  id?: number
  tanggal?: string
  slotId?: number | null
  jamMulai?: string
  jamSelesai?: string
  materi?: string
  pengajarId?: number | null
  prodi?: string | null
  kelas?: string | null
  kelasId?: number | null
  status?: string
  catatan?: string | null
}

const jamRegex = /^([01]\d|2[0-3]):[0-5]\d$/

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

    const sesi = await prisma.sesiKelas.findMany({
      where: {
        ...(dari || sampai
          ? { tanggal: { ...(dari ? { gte: dari } : {}), ...(sampai ? { lte: sampai } : {}) } }
          : {}),
      },
      include: {
        pengajar: { select: { id: true, nama: true } },
        slot: true,
        kelasMaster: { select: { id: true, nama: true } },
      },
      orderBy: [{ tanggal: 'asc' }, { jamMulai: 'asc' }],
    })

    return Response.json(
      ok({
        sesi: sesi.map((s) => ({
          id: s.id,
          tanggal: s.tanggal.toISOString().slice(0, 10),
          slotId: s.slotId,
          jamMulai: s.jamMulai,
          jamSelesai: s.jamSelesai,
          materi: s.materi,
          pengajarId: s.pengajarId,
          pengajarNama: s.pengajar?.nama ?? null,
          prodi: s.prodi,
          kelas: s.kelas,
          kelasId: s.kelasId,
          kelasNama: s.kelasMaster?.nama ?? null,
          status: s.status,
          catatan: s.catatan,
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
    const tanggal = keTanggal(body.tanggal)
    const jamMulai = bersihkan(body.jamMulai)
    const jamSelesai = bersihkan(body.jamSelesai)
    const materi = bersihkan(body.materi)

    if (!tanggal) return Response.json(fail('Tanggal wajib diisi (YYYY-MM-DD).'), { status: 400 })
    if (!materi) return Response.json(fail('Materi wajib diisi.'), { status: 400 })
    if (!jamRegex.test(jamMulai) || !jamRegex.test(jamSelesai)) {
      return Response.json(fail('Format jam harus HH:MM (contoh 20:00).'), { status: 400 })
    }
    if (jamMulai >= jamSelesai) {
      return Response.json(fail('Jam selesai harus setelah jam mulai.'), { status: 400 })
    }

    const pengajarId = body.pengajarId ? Number(body.pengajarId) : null
    if (pengajarId) {
      const pengajar = await prisma.pegawai.findUnique({
        where: { id: pengajarId },
        select: { id: true, nama: true },
      })
      if (!pengajar) return Response.json(fail('Pengajar tidak ditemukan.'), { status: 404 })
    }

    const kelasId = body.kelasId ? Number(body.kelasId) : null
    if (kelasId) {
      const kelas = await prisma.kelas.findUnique({ where: { id: kelasId }, select: { id: true } })
      if (!kelas) return Response.json(fail('Kelas master tidak ditemukan.'), { status: 404 })
    }

    const sesi = await prisma.sesiKelas.create({
      data: {
        tanggal,
        slotId: body.slotId ? Number(body.slotId) : null,
        jamMulai,
        jamSelesai,
        materi,
        pengajarId,
        prodi: bersihkan(body.prodi) || null,
        kelas: bersihkan(body.kelas) || null,
        kelasId,
        status: bersihkan(body.status) || 'terjadwal',
        catatan: bersihkan(body.catatan) || null,
      },
    })

    await catatRiwayat({
      aksi: 'buat-sesi-kelas',
      entitas: 'jadwal',
      entitasId: sesi.id,
      sesudah: { tanggal: body.tanggal, jamMulai, jamSelesai, materi, pengajarId },
      keterangan: `Sesi "${materi}" ${body.tanggal} ${jamMulai}-${jamSelesai}`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: sesi.id }, 'Sesi kelas disimpan.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menyimpan sesi.'), { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const body = (await req.json().catch(() => ({}))) as Body
    const id = Number(body.id)
    if (!Number.isFinite(id)) return Response.json(fail('Sesi tidak ditemukan.'), { status: 404 })

    const lama = await prisma.sesiKelas.findUnique({ where: { id } })
    if (!lama) return Response.json(fail('Sesi tidak ditemukan.'), { status: 404 })

    const jamMulai = body.jamMulai !== undefined ? bersihkan(body.jamMulai) : lama.jamMulai
    const jamSelesai = body.jamSelesai !== undefined ? bersihkan(body.jamSelesai) : lama.jamSelesai
    if (!jamRegex.test(jamMulai) || !jamRegex.test(jamSelesai)) {
      return Response.json(fail('Format jam harus HH:MM (contoh 20:00).'), { status: 400 })
    }
    if (jamMulai >= jamSelesai) {
      return Response.json(fail('Jam selesai harus setelah jam mulai.'), { status: 400 })
    }

    const data = {
      tanggal: body.tanggal !== undefined ? keTanggal(body.tanggal) ?? lama.tanggal : lama.tanggal,
      slotId: body.slotId !== undefined ? (body.slotId ? Number(body.slotId) : null) : lama.slotId,
      jamMulai,
      jamSelesai,
      materi: body.materi !== undefined ? bersihkan(body.materi) || lama.materi : lama.materi,
      pengajarId:
        body.pengajarId !== undefined
          ? body.pengajarId
            ? Number(body.pengajarId)
            : null
          : lama.pengajarId,
      prodi: body.prodi !== undefined ? bersihkan(body.prodi) || null : lama.prodi,
      kelas: body.kelas !== undefined ? bersihkan(body.kelas) || null : lama.kelas,
      kelasId:
        body.kelasId !== undefined
          ? body.kelasId
            ? Number(body.kelasId)
            : null
          : lama.kelasId,
      status: body.status !== undefined ? bersihkan(body.status) || lama.status : lama.status,
      catatan: body.catatan !== undefined ? bersihkan(body.catatan) || null : lama.catatan,
    }

    const sesi = await prisma.sesiKelas.update({ where: { id }, data })

    await catatRiwayat({
      aksi: 'ubah-sesi-kelas',
      entitas: 'jadwal',
      entitasId: id,
      sebelum: { materi: lama.materi, tanggal: lama.tanggal, jamMulai: lama.jamMulai },
      sesudah: data,
      keterangan: `Sesi "${lama.materi}" diubah`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: sesi.id }, 'Sesi kelas diperbarui.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat mengubah sesi.'), { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const id = Number(req.nextUrl.searchParams.get('id'))
    if (!Number.isFinite(id)) return Response.json(fail('Sesi tidak ditemukan.'), { status: 404 })

    const lama = await prisma.sesiKelas.findUnique({ where: { id } })
    if (!lama) return Response.json(fail('Sesi tidak ditemukan.'), { status: 404 })

    await prisma.sesiKelas.delete({ where: { id } })

    await catatRiwayat({
      aksi: 'hapus-sesi-kelas',
      entitas: 'jadwal',
      entitasId: id,
      sebelum: { materi: lama.materi, tanggal: lama.tanggal },
      keterangan: `Sesi "${lama.materi}" dihapus`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id }, 'Sesi kelas dihapus.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menghapus sesi.'), { status: 500 })
  }
}
