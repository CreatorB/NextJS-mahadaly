import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { verifyTokenFromRequest } from '@/lib/auth'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import { ambilPegawaiDariUserId } from '@/lib/pegawai'
import { rosterKelas } from '@/lib/absensi-siswa'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const session = await verifyTokenFromRequest(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const id = Number((await params).id)
    const sesi = await prisma.sesiKelas.findUnique({
      where: { id },
      select: { id: true, pengajarId: true, kelasId: true, status: true, tanggal: true, materi: true },
    })
    if (!sesi) return Response.json(fail('Sesi tidak ditemukan.'), { status: 404 })

    if (session.roleId > 2) {
      const pegawai = await ambilPegawaiDariUserId(session.userId)
      if (!pegawai || sesi.pengajarId !== pegawai.id) {
        return Response.json(fail('Anda tidak berhak menutup sesi ini.'), { status: 403 })
      }
    }

    if (sesi.status === 'batal') {
      return Response.json(fail('Sesi berstatus batal tidak bisa ditutup.'), { status: 400 })
    }

    const roster = sesi.kelasId ? await rosterKelas(sesi.kelasId) : []
    const ada = await prisma.absensiSiswa.findMany({
      where: { sesiId: id },
      select: { siswaId: true, kiasSantriId: true },
    })
    const punya = new Set(
      ada.map((a) => (a.siswaId ? `santri:${a.siswaId}` : `kias:${a.kiasSantriId}`)),
    )

    const belum: Array<{ siswaId?: number; kiasSantriId?: number }> = []
    for (const r of roster) {
      if (!punya.has(`${r.sumber}:${r.siswaId}`)) {
        belum.push(r.sumber === 'santri' ? { siswaId: r.siswaId } : { kiasSantriId: r.siswaId })
      }
    }

    if (belum.length) {
      await prisma.absensiSiswa.createMany({
        data: belum.map((b) => ({
          sesiId: id,
          ...b,
          kelasId: sesi.kelasId,
          tanggal: sesi.tanggal,
          status: 'belum',
          metode: 'manual',
          dicatatOlehId: session.userId,
        })),
        skipDuplicates: true,
      })
    }

    await prisma.sesiKelas.update({ where: { id }, data: { status: 'selesai' } })

    await catatRiwayat({
      aksi: 'tutup-sesi-kelas',
      entitas: 'jadwal',
      entitasId: id,
      sesudah: { status: 'selesai', belum: belum.length },
      keterangan: `Sesi "${sesi.materi}" ditutup, ${belum.length} siswa tanpa catatan`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(
      ok({ id, belum: belum.length }, `Sesi ditutup. ${belum.length} siswa ditandai belum absen.`),
    )
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menutup sesi.'), { status: 500 })
  }
}
