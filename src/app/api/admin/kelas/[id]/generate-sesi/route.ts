import { NextRequest } from 'next/server'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { parseTanggalSiswa, tanggalTeks } from '@/lib/absensi-siswa'
import { generateSesiDariPola, susunRencanaSesi } from '@/lib/generator-sesi'
import prisma from '@/lib/prisma'
import { muatTanggalLibur } from '@/lib/absensi-siswa'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Ctx = { params: Promise<{ id: string }> }

const MAKS_HARI = 120

interface Body {
  dari?: string
  sampai?: string
  preview?: boolean
}

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const kelasId = Number((await params).id)
    if (!Number.isFinite(kelasId) || kelasId <= 0) {
      return Response.json(fail('Kelas tidak valid.'), { status: 400 })
    }

    const body = (await req.json().catch(() => ({}))) as Body
    const dari = parseTanggalSiswa(body.dari)
    const sampai = parseTanggalSiswa(body.sampai)
    if (!dari || !sampai) {
      return Response.json(fail('Rentang tanggal wajib diisi (YYYY-MM-DD).'), { status: 400 })
    }
    if (dari.getTime() > sampai.getTime()) {
      return Response.json(fail('Tanggal awal harus sebelum tanggal akhir.'), { status: 400 })
    }
    const jumlahHari = Math.round((sampai.getTime() - dari.getTime()) / 86400000) + 1
    if (jumlahHari > MAKS_HARI) {
      return Response.json(fail(`Rentang maksimal ${MAKS_HARI} hari.`), { status: 400 })
    }

    const kelas = await prisma.kelas.findUnique({
      where: { id: kelasId },
      select: { id: true, kode: true, nama: true, prodi: true },
    })
    if (!kelas) return Response.json(fail('Kelas master tidak ditemukan.'), { status: 404 })

    if (body.preview) {
      const polaDb = await prisma.jadwalMateriPekan.findMany({
        orderBy: [{ pekan: 'asc' }, { hari: 'asc' }, { jamMulai: 'asc' }, { id: 'asc' }],
      })
      const libur = await muatTanggalLibur(dari, sampai)
      const existing = await prisma.sesiKelas.findMany({
        where: { kelasId, tanggal: { gte: dari, lte: sampai } },
        select: { tanggal: true, jamMulai: true, jamSelesai: true, materi: true },
      })
      const rencana = susunRencanaSesi({
        dari,
        sampai,
        pola: polaDb.map((p) => ({
          id: p.id,
          pekan: p.pekan,
          hari: p.hari,
          jamMulai: p.jamMulai,
          jamSelesai: p.jamSelesai,
          materi: p.materi,
          pengajarId: p.pengajarId,
          prodi: p.prodi,
          kelas: p.kelas,
        })),
        kelas,
        libur,
        existing,
      })
      return Response.json(
        ok({
          akanDibuat: rencana.sesi.length,
          sudahAda: rencana.sudahAda.length,
          libur: rencana.libur,
          polaTidakCocok: rencana.polaTidakCocok,
          contoh: rencana.sesi.slice(0, 10),
        }),
      )
    }

    const hasil = await generateSesiDariPola({
      kelasId,
      dari,
      sampai,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(
      ok(
        {
          dibuat: hasil.dibuat,
          dilewatiSudahAda: hasil.dilewatiSudahAda,
          dilewatiLibur: hasil.dilewatiLibur,
          polaTidakCocok: hasil.polaTidakCocok,
          periode: { dari: tanggalTeks(dari), sampai: tanggalTeks(sampai) },
        },
        `${hasil.dibuat} sesi dibuat dari pola mingguan.`,
      ),
    )
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat membuat sesi dari pola.'), { status: 500 })
  }
}
