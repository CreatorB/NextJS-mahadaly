import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import {
  formatPeriodeLibur,
  jumlahHariRentang,
  parseTanggalLibur,
  validasiPeriodeLibur,
} from '@/lib/libur'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Body {
  tanggal?: string
  tanggalMulai?: string
  tanggalSelesai?: string
  nama?: string
  jenis?: string
}

/**
 * Hari libur / tanggal merah: tidak dihitung sebagai alpa.
 * Satu baris = satu periode (tanggal mulai sampai tanggal selesai).
 * GET -> daftar periode (query: dari, sampai; yang beririsan dengan rentang) |
 * POST -> tambah/ubah (body: tanggalMulai atau tanggal, tanggalSelesai, nama, jenis) |
 * DELETE -> hapus satu periode.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const sp = req.nextUrl.searchParams
    const dari = parseTanggalLibur(sp.get('dari'))
    const sampai = parseTanggalLibur(sp.get('sampai'))

    const daftar = await prisma.hariLibur.findMany({
      where: {
        ...(sampai ? { tanggalMulai: { lte: sampai } } : {}),
        ...(dari ? { tanggalSelesai: { gte: dari } } : {}),
      },
      orderBy: { tanggalMulai: 'asc' },
    })

    return Response.json(
      ok({
        hariLibur: daftar.map((h) => ({
          id: h.id,
          tanggalMulai: h.tanggalMulai.toISOString().slice(0, 10),
          tanggalSelesai: h.tanggalSelesai.toISOString().slice(0, 10),
          nama: h.nama,
          jenis: h.jenis,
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

    const body = ((await req.json().catch(() => ({}))) ?? {}) as Body
    const cek = validasiPeriodeLibur({
      nama: body.nama,
      tanggalMulai: body.tanggalMulai ?? body.tanggal,
      tanggalSelesai: body.tanggalSelesai,
    })
    const mulai = cek.tanggalMulai
    const selesai = cek.tanggalSelesai
    if (!cek.ok || !mulai || !selesai) {
      return Response.json(fail(cek.pesan || 'Data hari libur tidak valid.'), { status: 400 })
    }

    const jenis = ['libur', 'nasional', 'cuti_umum'].includes(String(body.jenis))
      ? String(body.jenis)
      : 'libur'

    const bentrok = await prisma.hariLibur.findMany({
      where: { tanggalSelesai: { gte: mulai }, tanggalMulai: { lte: selesai } },
    })
    const sama = bentrok.find(
      (b) =>
        b.tanggalMulai.getTime() === mulai.getTime() &&
        b.tanggalSelesai.getTime() === selesai.getTime(),
    )
    const bentrokLain = bentrok.filter((b) => !sama || b.id !== sama.id)
    if (bentrokLain.length > 0) {
      const daftarBentrok = bentrokLain
        .map((b) => `"${b.nama}" (${formatPeriodeLibur(b.tanggalMulai, b.tanggalSelesai)})`)
        .join(', ')
      return Response.json(
        fail(
          `Tanggal itu sudah termasuk hari libur ${daftarBentrok}. Hapus libur itu dulu atau pilih rentang lain.`,
        ),
        { status: 400 },
      )
    }

    const label = formatPeriodeLibur(mulai, selesai)
    if (sama) {
      await prisma.hariLibur.update({
        where: { id: sama.id },
        data: { nama: cek.nama, jenis },
      })
      await catatRiwayat({
        aksi: 'set-hari-libur',
        entitas: 'pengaturan',
        entitasId: sama.id,
        sesudah: {
          mulai: mulai.toISOString().slice(0, 10),
          selesai: selesai.toISOString().slice(0, 10),
          nama: cek.nama,
          jenis,
        },
        keterangan: `Hari libur "${cek.nama}" (${label}) diperbarui`,
        actorId: session.userId,
        actorNama: session.nama,
      })
      return Response.json(ok({ id: sama.id }, `Hari libur "${cek.nama}" (${label}) diperbarui.`))
    }

    const dibuat = await prisma.hariLibur.create({
      data: { tanggalMulai: mulai, tanggalSelesai: selesai, nama: cek.nama, jenis },
    })
    await catatRiwayat({
      aksi: 'set-hari-libur',
      entitas: 'pengaturan',
      entitasId: dibuat.id,
      sesudah: {
        mulai: mulai.toISOString().slice(0, 10),
        selesai: selesai.toISOString().slice(0, 10),
        nama: cek.nama,
        jenis,
      },
      keterangan: `Hari libur "${cek.nama}" (${label}, ${jumlahHariRentang(mulai, selesai)} tanggal) disimpan`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(
      ok({ id: dibuat.id }, `Hari libur "${cek.nama}" (${label}) disimpan.`),
    )
  } catch (e) {
    console.error(e)
    if (e && typeof e === 'object' && 'code' in e && (e as { code?: string }).code === 'P2002') {
      return Response.json(fail('Tanggal itu sudah tercatat sebagai hari libur.'), { status: 400 })
    }
    return Response.json(fail('Terjadi kesalahan saat menyimpan hari libur.'), { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const id = Number(req.nextUrl.searchParams.get('id'))
    if (!Number.isFinite(id)) return Response.json(fail('Data tidak ditemukan.'), { status: 404 })

    const lama = await prisma.hariLibur.findUnique({ where: { id } })
    if (!lama) return Response.json(fail('Data tidak ditemukan.'), { status: 404 })

    await prisma.hariLibur.delete({ where: { id } })

    await catatRiwayat({
      aksi: 'hapus-hari-libur',
      entitas: 'pengaturan',
      entitasId: id,
      sebelum: {
        tanggal: lama.tanggalMulai.toISOString().slice(0, 10),
        tanggalSelesai: lama.tanggalSelesai.toISOString().slice(0, 10),
        nama: lama.nama,
      },
      keterangan: `Hari libur "${lama.nama}" dihapus`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ id }, 'Hari libur dihapus.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menghapus hari libur.'), { status: 500 })
  }
}
