import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { ambilPengaturanAbsensi, pengaturanEfektif, statusByJamMasuk } from '@/lib/absensi'
import { jamKerjaUntuk, muatKonteksJadwal } from '@/lib/jadwal'
import { parseTanggal } from '@/lib/rekap-absensi'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const MAKS_RENTANG_HARI = 92
const MAKS_IDS = 2000
const MAKS_BARIS = 5000
const UKURAN_BATCH = 100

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

/** Parse tanggal ketat: "2026-02-31" ditolak, bukan digeser ke bulan berikutnya. */
function parseTanggalKetat(v: string | undefined | null): Date | null {
  const d = parseTanggal(v)
  if (!d) return null
  if (d.toISOString().slice(0, 10) !== String(v).trim()) return null
  return d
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

  try {
    const body = (await req.json().catch(() => ({}))) as Body
    const ids = Array.isArray(body.ids)
      ? body.ids.map((n) => Number(n)).filter((n) => Number.isFinite(n))
      : []

    if (ids.length > MAKS_IDS) {
      return Response.json(
        fail(`Maksimal ${MAKS_IDS} id baris per permintaan.`),
        { status: 400 },
      )
    }

    const dari = parseTanggalKetat(body.dari)
    const sampai = parseTanggalKetat(body.sampai)
    if (!ids.length && (!dari || !sampai)) {
      return Response.json(
        fail('Isi rentang tanggal (YYYY-MM-DD) atau daftar id baris yang dihitung ulang.'),
        { status: 400 },
      )
    }
    if (dari && sampai) {
      if (dari.getTime() > sampai.getTime()) {
        return Response.json(fail('Tanggal awal lebih besar dari tanggal akhir.'), { status: 400 })
      }
      const panjangHari = Math.round((sampai.getTime() - dari.getTime()) / 86400000)
      if (panjangHari > MAKS_RENTANG_HARI) {
        return Response.json(
          fail(`Rentang tanggal maksimal ${MAKS_RENTANG_HARI} hari.`),
          { status: 400 },
        )
      }
    }

    const global = await ambilPengaturanAbsensi()
    const baris = await prisma.absensiKerja.findMany({
      where: {
        jamMasuk: { not: null },
        sumber: 'absen',
        ...(ids.length ? { id: { in: ids } } : {}),
        ...(dari && sampai ? { tanggal: { gte: dari, lte: sampai } } : {}),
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
      take: MAKS_BARIS,
    })

    if (!baris.length) {
      return Response.json(
        ok(
          { diperiksa: 0, diubah: 0, perubahan: [] },
          'Tidak ada catatan yang perlu dihitung ulang.',
        ),
      )
    }

    const konteks = await muatKonteksJadwal(global, {
      dari: dari ?? baris[0].tanggal,
      sampai: sampai ?? baris[baris.length - 1].tanggal,
    })

    const perubahan: Perubahan[] = []
    const antrean: Array<{
      id: number
      pegawaiId: number
      statusLama: string
      statusBaru: string
      keterangan: string
    }> = []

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

      const keterangan = `Status dihitung ulang dari jam kerja ${jamKerja.jamMasuk}-${jamKerja.jamPulang} (${jamKerja.namaShift ?? jamKerja.sumber})`
      antrean.push({
        id: b.id,
        pegawaiId: b.pegawaiId,
        statusLama: b.status,
        statusBaru,
        keterangan,
      })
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

    if (!body.dryRun && antrean.length) {
      for (let i = 0; i < antrean.length; i += UKURAN_BATCH) {
        const batch = antrean.slice(i, i + UKURAN_BATCH)
        await prisma.$transaction(async (tx) => {
          for (const c of batch) {
            await tx.absensiKerja.update({
              where: { id: c.id },
              data: { status: c.statusBaru },
            })
            await tx.riwayatAbsensi.create({
              data: {
                aksi: 'hitung-ulang-status',
                entitas: 'absensi',
                entitasId: c.id,
                pegawaiId: c.pegawaiId,
                sebelum: JSON.stringify({ status: c.statusLama }),
                sesudah: JSON.stringify({ status: c.statusBaru }),
                keterangan: c.keterangan,
                actorId: session.userId,
                actorNama: session.nama,
              },
            })
          }
        })
      }
    }

    return Response.json(
      ok(
        {
          diperiksa: baris.length,
          diubah: perubahan.length,
          perubahan,
          dryRun: Boolean(body.dryRun),
        },
        body.dryRun
          ? `${perubahan.length} dari ${baris.length} catatan akan berubah (dry run, belum ditulis).`
          : `${perubahan.length} dari ${baris.length} catatan absensi dihitung ulang.`,
      ),
    )
  } catch (e) {
    console.error('Gagal menghitung ulang status absensi:', e)
    return Response.json(fail('Gagal menghitung ulang status absensi.'), { status: 500 })
  }
}
