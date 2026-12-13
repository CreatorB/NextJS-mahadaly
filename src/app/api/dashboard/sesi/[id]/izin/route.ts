import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { verifyTokenFromRequest } from '@/lib/auth'
import { fail, ok } from '@/types/api'
import { ajukanIzinSesi } from '@/lib/sesi-siswa'
import { kirimNotifikasiAdmin } from '@/lib/notifikasi-siswa'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Ctx = { params: Promise<{ id: string }> }

interface Body {
  jenis?: string
  alasan?: string
}

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const session = await verifyTokenFromRequest(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, nama: true, siswaId: true, kiasSantriId: true },
    })
    if (!user) return Response.json(fail('Akses ditolak'), { status: 401 })

    const sumber = user.siswaId ? 'santri' : user.kiasSantriId ? 'kias' : null
    const siswaId = user.siswaId ?? user.kiasSantriId ?? null
    if (!sumber || !siswaId) {
      return Response.json(
        fail('Akun ini belum terhubung ke data Santri, jadi pengajuan izin tidak bisa dipakai.'),
        { status: 403 },
      )
    }

    const sesiId = Number((await params).id)
    if (!Number.isFinite(sesiId) || sesiId <= 0) {
      return Response.json(fail('Sesi tidak valid.'), { status: 400 })
    }

    const body = (await req.json().catch(() => ({}))) as Body
    const hasil = await ajukanIzinSesi({
      sesiId,
      sumber,
      siswaId,
      jenis: String(body.jenis ?? ''),
      alasan: String(body.alasan ?? ''),
    })
    if (!hasil.ok) {
      return Response.json(fail(hasil.alasan ?? 'Pengajuan ditolak.'), { status: 400 })
    }

    const sesi = await prisma.sesiKelas.findUnique({
      where: { id: sesiId },
      select: { materi: true, tanggal: true, jamMulai: true, kelasMaster: { select: { nama: true } } },
    })

    await kirimNotifikasiAdmin({
      type: 'pengajuan_siswa',
      title: 'Pengajuan izin siswa',
      message: `${user.nama} mengajukan ${hasil.status} untuk sesi "${sesi?.materi ?? '-'}"${
        sesi?.kelasMaster?.nama ? ` (${sesi.kelasMaster.nama})` : ''
      } pada ${sesi?.tanggal.toISOString().slice(0, 10) ?? '-'} ${sesi?.jamMulai ?? ''}.`,
    })

    return Response.json(ok({ status: hasil.status }, 'Pengajuan izin tercatat.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat mengirim pengajuan izin.'), { status: 500 })
  }
}
