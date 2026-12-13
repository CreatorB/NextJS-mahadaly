import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { verifyTokenFromRequest } from '@/lib/auth'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import { ambilPegawaiDariUserId } from '@/lib/pegawai'
import {
  catatAbsensiSesi,
  normalisasiStatusSiswa,
  rosterSesi,
  sumberDariRef,
} from '@/lib/absensi-siswa'
import {
  TIPE_ABSENSI_SISWA,
  kirimNotifikasiAdmin,
  kirimNotifikasiSiswa,
} from '@/lib/notifikasi-siswa'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Ctx = { params: Promise<{ id: string }> }

interface Catatan {
  sumber?: string
  siswaId?: number
  status?: string
  keterangan?: string | null
}

interface Body {
  catatan?: Catatan[]
  sumber?: string
  siswaId?: number
  status?: string
  keterangan?: string | null
}

async function bolehCatat(
  req: NextRequest,
  sesiId: number,
): Promise<{ boleh: boolean; session: Awaited<ReturnType<typeof verifyTokenFromRequest>> }> {
  const session = await verifyTokenFromRequest(req)
  if (!session) return { boleh: false, session: null }
  if (session.roleId <= 2) return { boleh: true, session }

  const sesi = await prisma.sesiKelas.findUnique({
    where: { id: sesiId },
    select: { id: true, pengajarId: true },
  })
  if (!sesi) return { boleh: false, session }

  const pegawai = await ambilPegawaiDariUserId(session.userId)
  if (!pegawai) return { boleh: false, session }
  if (sesi.pengajarId && sesi.pengajarId === pegawai.id) return { boleh: true, session }
  return { boleh: false, session }
}

export async function GET(req: NextRequest, { params }: Ctx) {
  try {
    const { boleh, session } = await bolehCatat(req, Number((await params).id))
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })
    if (!boleh) return Response.json(fail('Anda tidak berhak melihat absensi sesi ini.'), { status: 403 })

    const id = Number((await params).id)
    const roster = await rosterSesi(id)
    if (!roster) return Response.json(fail('Sesi tidak ditemukan.'), { status: 404 })

    return Response.json(ok({ sesi: roster }))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat memuat roster sesi.'), { status: 500 })
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const id = Number((await params).id)
    const { boleh, session } = await bolehCatat(req, id)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })
    if (!boleh) return Response.json(fail('Anda tidak berhak mencatat absensi sesi ini.'), { status: 403 })

    const body = (await req.json().catch(() => ({}))) as Body
    const mentah = Array.isArray(body.catatan) && body.catatan.length
      ? body.catatan
      : body.siswaId
        ? [{ sumber: body.sumber, siswaId: body.siswaId, status: body.status, keterangan: body.keterangan }]
        : []

    if (!mentah.length) {
      return Response.json(fail('Tidak ada status absensi yang dikirim.'), { status: 400 })
    }

    const items: Array<{
      sumber: 'santri' | 'kias'
      siswaId: number
      status: 'hadir' | 'izin' | 'sakit' | 'alpa' | 'belum'
      keterangan: string | null
    }> = []
    const ditolak: Array<{ siswaId: number; alasan: string }> = []

    for (const c of mentah) {
      const sumber = sumberDariRef(c.sumber)
      const siswaId = Number(c.siswaId)
      const status = normalisasiStatusSiswa(c.status)
      if (!sumber) {
        ditolak.push({ siswaId, alasan: 'Jenis siswa tidak dikenal.' })
        continue
      }
      if (!Number.isFinite(siswaId) || siswaId <= 0) {
        ditolak.push({ siswaId, alasan: 'ID siswa tidak valid.' })
        continue
      }
      if (!status) {
        ditolak.push({ siswaId, alasan: `Status "${c.status ?? ''}" tidak dikenal.` })
        continue
      }
      const keterangan = String(c.keterangan ?? '').trim()
      if ((status === 'izin' || status === 'sakit') && !keterangan) {
        ditolak.push({ siswaId, alasan: 'Alasan izin atau sakit wajib diisi.' })
        continue
      }
      if (keterangan.length > 255) {
        ditolak.push({ siswaId, alasan: 'Keterangan maksimal 255 karakter.' })
        continue
      }
      items.push({ sumber, siswaId, status, keterangan: keterangan || null })
    }

    const hasil = await catatAbsensiSesi({
      sesiId: id,
      items,
      actorId: session.userId,
      actorNama: session.nama,
    })

    if (hasil.tersimpan > 0) {
      await catatRiwayat({
        aksi: 'catat-absensi-siswa',
        entitas: 'absensi',
        entitasId: id,
        sesudah: { tersimpan: hasil.tersimpan, gagal: hasil.gagal.length },
        keterangan: `${hasil.tersimpan} baris absensi siswa dicatat pada sesi ${id}`,
        actorId: session.userId,
        actorNama: session.nama,
      })

      const sesi = await rosterSesi(id)
      if (sesi) {
        for (const baris of hasil.baris) {
          await kirimNotifikasiSiswa({
            sumber: baris.sumber,
            siswaId: baris.siswaId,
            type: TIPE_ABSENSI_SISWA,
            title: 'Absensi sesi dicatat',
            message: `Absensi sesi "${sesi.materi}" pada ${sesi.tanggal} sudah dicatat. Status Anda: ${baris.status}.`,
          })
        }

        const total = sesi.siswa.length
        const hitung = (status: string) =>
          sesi.siswa.filter((s) => s.status === status).length
        await kirimNotifikasiAdmin({
          type: TIPE_ABSENSI_SISWA,
          title: 'Absensi sesi dicatat',
          message: `Sesi "${sesi.materi}"${sesi.kelasNama ? ` (${sesi.kelasNama})` : ''} pada ${sesi.tanggal}: ${hitung('hadir')} hadir, ${hitung('izin')} izin, ${hitung('sakit')} sakit, ${hitung('alpa')} alpa, ${hitung('belum')} belum dari ${total} siswa.`,
        })
      }
    }

    return Response.json(
      ok(
        { tersimpan: hasil.tersimpan, gagal: hasil.gagal, ditolak },
        `${hasil.tersimpan} absensi siswa tersimpan.`,
      ),
    )
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menyimpan absensi siswa.'), { status: 500 })
  }
}
