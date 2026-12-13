import { NextRequest } from 'next/server'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { rentangBulanSiswa } from '@/lib/absensi-siswa'
import {
  BATAS_ALPA_HARI_MAX,
  BATAS_ALPA_HARI_MIN,
  ambilPengaturanAlpaSiswa,
  daftarSesiSiapAlpa,
  simpanAlpaSesi,
  simpanPengaturanAlpaSiswa,
} from '@/lib/alpa-siswa'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface Body {
  sesiIds?: number[]
  batasAlpaHari?: number
  autoSimpanAlpa?: boolean
}

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const sp = req.nextUrl.searchParams
    const bulan = sp.get('bulan')
    const kelasIdRaw = sp.get('kelasId')
    const kelasId = kelasIdRaw ? Number(kelasIdRaw) : null
    if (kelasIdRaw && (!kelasId || !Number.isFinite(kelasId) || kelasId <= 0)) {
      return Response.json(fail('Kelas tidak valid.'), { status: 400 })
    }

    const rentang = rentangBulanSiswa(bulan)
    const pengaturan = await ambilPengaturanAlpaSiswa()
    const sesi = await daftarSesiSiapAlpa({ kelasId, dari: rentang.dari, sampai: rentang.sampai })

    return Response.json(ok({ pengaturan, sesi }))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat memuat daftar sesi siap alpa.'), { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const body = (await req.json().catch(() => ({}))) as Body

    if (body.batasAlpaHari !== undefined || body.autoSimpanAlpa !== undefined) {
      const sekarang = await ambilPengaturanAlpaSiswa()
      const batas = Number(body.batasAlpaHari ?? sekarang.batasAlpaHari)
      if (!Number.isFinite(batas) || batas < BATAS_ALPA_HARI_MIN || batas > BATAS_ALPA_HARI_MAX) {
        return Response.json(
          fail(`Batas alpa harus antara ${BATAS_ALPA_HARI_MIN} dan ${BATAS_ALPA_HARI_MAX} hari.`),
          { status: 400 },
        )
      }
      const tersimpan = await simpanPengaturanAlpaSiswa({
        batasAlpaHari: batas,
        autoSimpanAlpa: body.autoSimpanAlpa ?? sekarang.autoSimpanAlpa,
      })
      return Response.json(ok({ pengaturan: tersimpan }, 'Pengaturan alpa disimpan.'))
    }

    const sesiIds = Array.isArray(body.sesiIds)
      ? body.sesiIds.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0)
      : []
    if (!sesiIds.length) {
      return Response.json(fail('Pilih minimal satu sesi untuk disimpan jadi alpa.'), { status: 400 })
    }

    const hasil = await simpanAlpaSesi({
      sesiIds,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(
      ok(
        {
          sesiDiproses: hasil.sesiDiproses,
          alpa: hasil.alpa,
          dilewati: hasil.dilewati,
        },
        `${hasil.alpa} catatan alpa disimpan dari ${hasil.sesiDiproses} sesi.`,
      ),
    )
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menyimpan alpa.'), { status: 500 })
  }
}
