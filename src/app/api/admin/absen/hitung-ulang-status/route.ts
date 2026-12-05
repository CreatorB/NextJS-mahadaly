import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import {
  ambilPengaturanAbsensi,
  pengaturanEfektif,
  statusByJamMasuk,
} from '@/lib/absensi'
import { jamKerjaUntuk, muatKonteksJadwal } from '@/lib/jadwal'
import { catatRiwayat } from '@/lib/riwayat'
import { parseTanggal } from '@/lib/rekap-absensi'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Body {
  dari?: string
  sampai?: string
  ids?: number[]
  /** true = hanya hitung dan laporkan, tanpa menulis. */
  dryRun?: boolean
}

interface Perubahan {
  id: number
  pegawaiId: number
  tanggal: string
  jamMasuk: string
  statusLama: string
  statusBaru: string
  jamKerja: string
}

/**
 * POST /api/admin/absen/hitung-ulang-status
 *
 * Hitung ulang status absensi yang dihitung otomatis dari jam masuk, memakai
 * jam kerja efektif pegawai pada tanggalnya (jam manual > shift per hari >
 * slot per pekan > shift default > jam global). Catatan manual admin dan
 * catatan tanpa jam masuk tidak disentuh.
 */
export async function POST(req: NextRequest) {
  const session = await requireAdminApi(req)
  if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

  const body = (await req.json().catch(() => ({}))) as Body
  const ids = Array.isArray(body.ids)
    ? body.ids.map((n) => Number(n)).filter((n) => Number.isFinite(n))
    : []

  const dari = parseTanggal(body.dari)
  const sampai = parseTanggal(body.sampai)
  if (!ids.length && (!dari || !sampai)) {
    return Response.json(
      fail('Isi rentang tanggal (YYYY-MM-DD) atau daftar id baris yang dihitung ulang.'),
      { status: 400 },
    )
  }
  if (dari && sampai && dari.getTime() > sampai.getTime()) {
    return Response.json(fail('Tanggal awal lebih besar dari tanggal akhir.'), { status: 400 })
  }

  const global = await ambilPengaturanAbsensi()
  const baris = await prisma.absensiKerja.findMany({
    where: {
      jamMasuk: { not: null },
      sumber: 'absen',
      ...(ids.length
        ? { id: { in: ids } }
        : { tanggal: { gte: dari as Date, lte: sampai as Date } }),
    },
    include: {
      pegawai: {
        select: {
          id: true,
          nama: true,
          jamMasuk: true,
          jamPulang: true,
          toleransiMenit: true,
          kelompokId: true,
        },
      },
    },
    orderBy: [{ tanggal: 'asc' }, { pegawaiId: 'asc' }],
  })

  if (!baris.length) {
    return Response.json(ok({ diperiksa: 0, diubah: 0, perubahan: [] }, 'Tidak ada catatan yang perlu dihitung ulang.'))
  }

  const konteks = await muatKonteksJadwal(global, {
    dari: dari ?? baris[0].tanggal,
    sampai: sampai ?? baris[baris.length - 1].tanggal,
  })

  const perubahan: Perubahan[] = []
  for (const b of baris) {
    if (!b.jamMasuk) continue
    const jamKerja = jamKerjaUntuk(konteks, b.pegawai, b.tanggal)
    const pengaturan = pengaturanEfektif(global, {
      jamMasuk: jamKerja.jamMasuk,
      jamPulang: jamKerja.jamPulang,
      toleransiMenit: jamKerja.toleransiMenit,
    })
    const statusBaru = statusByJamMasuk(b.jamMasuk, pengaturan)
    if (statusBaru === b.status) continue

    if (!body.dryRun) {
      await prisma.absensiKerja.update({
        where: { id: b.id },
        data: { status: statusBaru },
      })

      await catatRiwayat({
        aksi: 'hitung-ulang-status',
        entitas: 'absensi',
        entitasId: b.id,
        pegawaiId: b.pegawaiId,
        sebelum: { status: b.status },
        sesudah: { status: statusBaru },
        keterangan: `Status dihitung ulang dari jam kerja ${jamKerja.jamMasuk}-${jamKerja.jamPulang} (${jamKerja.namaShift ?? jamKerja.sumber})`,
        actorId: session.userId,
        actorNama: session.nama,
      })
    }

    perubahan.push({
      id: b.id,
      pegawaiId: b.pegawaiId,
      tanggal: b.tanggal.toISOString().slice(0, 10),
      jamMasuk: new Date(b.jamMasuk.getTime() + 7 * 3600 * 1000).toISOString().slice(11, 16),
      statusLama: b.status,
      statusBaru,
      jamKerja: `${jamKerja.jamMasuk}-${jamKerja.jamPulang}`,
    })
  }

  return Response.json(
    ok(
      { diperiksa: baris.length, diubah: perubahan.length, perubahan, dryRun: Boolean(body.dryRun) },
      body.dryRun
        ? `${perubahan.length} dari ${baris.length} catatan akan berubah (dry run, belum ditulis).`
        : `${perubahan.length} dari ${baris.length} catatan absensi dihitung ulang.`,
    ),
  )
}
