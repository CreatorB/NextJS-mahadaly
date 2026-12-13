import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import { rosterKelas } from '@/lib/absensi-siswa'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Ctx = { params: Promise<{ id: string }> }

interface Body {
  kode?: string
  nama?: string
  prodi?: string | null
  programId?: number | null
  kiasProgramId?: number | null
  tahunPsb?: string | null
  waliId?: number | null
  isActive?: boolean
}

function bersihkan(v: unknown): string {
  return String(v ?? '').trim()
}

export async function GET(req: NextRequest, { params }: Ctx) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const id = Number((await params).id)
    if (!Number.isFinite(id)) return Response.json(fail('Kelas tidak ditemukan.'), { status: 404 })

    const kelas = await prisma.kelas.findUnique({
      where: { id },
      include: {
        program: { select: { id: true, namaProgram: true } },
        kiasProgram: { select: { id: true, namaProgram: true } },
        wali: { select: { id: true, nama: true } },
      },
    })
    if (!kelas) return Response.json(fail('Kelas tidak ditemukan.'), { status: 404 })

    const roster = await rosterKelas(id)
    const sesi = await prisma.sesiKelas.findMany({
      where: { kelasId: id },
      select: {
        id: true,
        tanggal: true,
        jamMulai: true,
        jamSelesai: true,
        materi: true,
        status: true,
      },
      orderBy: [{ tanggal: 'desc' }, { jamMulai: 'desc' }],
      take: 50,
    })

    return Response.json(
      ok({
        kelas: {
          id: kelas.id,
          kode: kelas.kode,
          nama: kelas.nama,
          prodi: kelas.prodi,
          programId: kelas.programId,
          programNama: kelas.program?.namaProgram ?? null,
          kiasProgramId: kelas.kiasProgramId,
          kiasProgramNama: kelas.kiasProgram?.namaProgram ?? null,
          tahunPsb: kelas.tahunPsb,
          waliId: kelas.waliId,
          waliNama: kelas.wali?.nama ?? null,
          isActive: kelas.isActive,
          createdAt: kelas.createdAt.toISOString(),
        },
        roster,
        sesi: sesi.map((s) => ({
          id: s.id,
          tanggal: s.tanggal.toISOString().slice(0, 10),
          jamMulai: s.jamMulai,
          jamSelesai: s.jamSelesai,
          materi: s.materi,
          status: s.status,
        })),
      }),
    )
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat memuat kelas.'), { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const id = Number((await params).id)
    const lama = await prisma.kelas.findUnique({ where: { id } })
    if (!lama) return Response.json(fail('Kelas tidak ditemukan.'), { status: 404 })

    const body = (await req.json().catch(() => ({}))) as Body

    let kode = lama.kode
    if (body.kode !== undefined) {
      kode = bersihkan(body.kode).toUpperCase()
      if (!kode) return Response.json(fail('Kode kelas wajib diisi.'), { status: 400 })
      const bentrok = await prisma.kelas.findFirst({ where: { kode, NOT: { id } } })
      if (bentrok) return Response.json(fail(`Kode kelas "${kode}" sudah dipakai.`), { status: 400 })
    }

    let nama = lama.nama
    if (body.nama !== undefined) {
      nama = bersihkan(body.nama)
      if (!nama) return Response.json(fail('Nama kelas wajib diisi.'), { status: 400 })
    }

    let waliId = lama.waliId
    if (body.waliId !== undefined) {
      waliId = body.waliId ? Number(body.waliId) : null
      if (waliId) {
        const wali = await prisma.pegawai.findUnique({ where: { id: waliId }, select: { id: true } })
        if (!wali) return Response.json(fail('Wali kelas tidak ditemukan.'), { status: 404 })
      }
    }

    let programId = lama.programId
    if (body.programId !== undefined) {
      programId = body.programId ? Number(body.programId) : null
      if (programId) {
        const program = await prisma.program.findUnique({ where: { id: programId } })
        if (!program) return Response.json(fail('Program tidak ditemukan.'), { status: 404 })
      }
    }

    let kiasProgramId = lama.kiasProgramId
    if (body.kiasProgramId !== undefined) {
      kiasProgramId = body.kiasProgramId ? Number(body.kiasProgramId) : null
      if (kiasProgramId) {
        const program = await prisma.kiasProgram.findUnique({ where: { id: kiasProgramId } })
        if (!program) return Response.json(fail('Program KIAS tidak ditemukan.'), { status: 404 })
      }
    }

    const kelas = await prisma.kelas.update({
      where: { id },
      data: {
        kode,
        nama,
        prodi: body.prodi !== undefined ? bersihkan(body.prodi) || null : lama.prodi,
        programId,
        kiasProgramId,
        tahunPsb: body.tahunPsb !== undefined ? bersihkan(body.tahunPsb) || null : lama.tahunPsb,
        waliId,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : lama.isActive,
      },
    })

    await catatRiwayat({
      aksi: 'ubah-kelas',
      entitas: 'kelas',
      entitasId: id,
      sebelum: { kode: lama.kode, nama: lama.nama, waliId: lama.waliId },
      sesudah: { kode: kelas.kode, nama: kelas.nama, waliId: kelas.waliId },
      keterangan: `Kelas "${kelas.kode} - ${kelas.nama}" diubah`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: kelas.id }, 'Kelas diperbarui.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat memperbarui kelas.'), { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const id = Number((await params).id)
    const lama = await prisma.kelas.findUnique({ where: { id } })
    if (!lama) return Response.json(fail('Kelas tidak ditemukan.'), { status: 404 })

    const jumlahAbsensi = await prisma.absensiSiswa.count({ where: { kelasId: id } })
    if (jumlahAbsensi > 0) {
      return Response.json(
        fail(
          `Kelas ini punya ${jumlahAbsensi} baris absensi siswa. Hapus atau pindahkan sesinya dulu.`,
        ),
        { status: 400 },
      )
    }

    await prisma.kelas.delete({ where: { id } })

    await catatRiwayat({
      aksi: 'hapus-kelas',
      entitas: 'kelas',
      entitasId: id,
      sebelum: { kode: lama.kode, nama: lama.nama },
      keterangan: `Kelas "${lama.kode} - ${lama.nama}" dihapus`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id }, 'Kelas dihapus.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menghapus kelas.'), { status: 500 })
  }
}
