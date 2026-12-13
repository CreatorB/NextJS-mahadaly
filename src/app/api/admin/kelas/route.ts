import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import { daftarKelas } from '@/lib/absensi-siswa'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Body {
  kode?: string
  nama?: string
  prodi?: string | null
  programId?: number | null
  kiasProgramId?: number | null
  tahunPsb?: string | null
  waliId?: number | null
}

function bersihkan(v: unknown): string {
  return String(v ?? '').trim()
}

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const kelas = await daftarKelas()
    return Response.json(ok({ kelas }))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat memuat daftar kelas.'), { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const body = (await req.json().catch(() => ({}))) as Body
    const kode = bersihkan(body.kode).toUpperCase()
    const nama = bersihkan(body.nama)

    if (!kode) return Response.json(fail('Kode kelas wajib diisi.'), { status: 400 })
    if (kode.length > 30) return Response.json(fail('Kode kelas maksimal 30 karakter.'), { status: 400 })
    if (!nama) return Response.json(fail('Nama kelas wajib diisi.'), { status: 400 })
    if (nama.length > 120) return Response.json(fail('Nama kelas maksimal 120 karakter.'), { status: 400 })

    const bentrok = await prisma.kelas.findUnique({ where: { kode } })
    if (bentrok) return Response.json(fail(`Kode kelas "${kode}" sudah dipakai.`), { status: 400 })

    const programId = body.programId ? Number(body.programId) : null
    if (programId) {
      const program = await prisma.program.findUnique({ where: { id: programId } })
      if (!program) return Response.json(fail('Program tidak ditemukan.'), { status: 404 })
    }
    const kiasProgramId = body.kiasProgramId ? Number(body.kiasProgramId) : null
    if (kiasProgramId) {
      const program = await prisma.kiasProgram.findUnique({ where: { id: kiasProgramId } })
      if (!program) return Response.json(fail('Program KIAS tidak ditemukan.'), { status: 404 })
    }
    const waliId = body.waliId ? Number(body.waliId) : null
    if (waliId) {
      const wali = await prisma.pegawai.findUnique({ where: { id: waliId }, select: { id: true } })
      if (!wali) return Response.json(fail('Wali kelas tidak ditemukan.'), { status: 404 })
    }

    const kelas = await prisma.kelas.create({
      data: {
        kode,
        nama,
        prodi: bersihkan(body.prodi) || null,
        programId,
        kiasProgramId,
        tahunPsb: bersihkan(body.tahunPsb) || null,
        waliId,
      },
    })

    await catatRiwayat({
      aksi: 'buat-kelas',
      entitas: 'kelas',
      entitasId: kelas.id,
      sesudah: { kode, nama, prodi: body.prodi ?? null, waliId },
      keterangan: `Kelas "${kode} - ${nama}" dibuat`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id: kelas.id }, `Kelas "${kode}" dibuat.`))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat membuat kelas.'), { status: 500 })
  }
}
