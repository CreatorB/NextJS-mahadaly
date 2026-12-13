import { NextRequest } from 'next/server'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { daftarKelas, rekapAbsensiSiswa } from '@/lib/absensi-siswa'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const sp = req.nextUrl.searchParams
    const kelasIdRaw = sp.get('kelasId')
    const kelasId = kelasIdRaw ? Number(kelasIdRaw) : null
    if (kelasIdRaw && (kelasId === null || !Number.isFinite(kelasId) || kelasId <= 0)) {
      return Response.json(fail('Kelas tidak valid.'), { status: 400 })
    }

    const rekap = await rekapAbsensiSiswa({
      kelasId: kelasId ?? null,
      bulan: sp.get('bulan'),
      dari: sp.get('dari'),
      sampai: sp.get('sampai'),
    })
    const kelas = await daftarKelas()

    return Response.json(
      ok({
        kelas,
        rekap: {
          dari: rekap.dari.toISOString().slice(0, 10),
          sampai: rekap.sampai.toISOString().slice(0, 10),
          sesi: rekap.sesi,
          siswa: rekap.siswa,
          ringkasan: rekap.ringkasan,
        },
      }),
    )
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat memuat rekap absensi siswa.'), { status: 500 })
  }
}
