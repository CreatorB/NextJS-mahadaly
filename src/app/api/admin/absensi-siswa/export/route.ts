import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail } from '@/types/api'
import { csvTextMulti, excelXmlMulti, downloadHeaders, exportFileName } from '@/lib/export'
import { rekapAbsensiSiswa } from '@/lib/absensi-siswa'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const HEADER_SISWA = [
  'Kelas',
  'Nama Santri',
  'NIS',
  'Hadir',
  'Izin',
  'Sakit',
  'Alpa',
  'Belum Absen',
  'Total Sesi',
  'Persen Hadir (%)',
]

const HEADER_SESI = [
  'Tanggal',
  'Jam',
  'Materi',
  'Kelas',
  'Pengajar',
  'Status Sesi',
  'Hadir',
  'Izin',
  'Sakit',
  'Alpa',
  'Belum Absen',
  'Total',
]

export async function GET(req: NextRequest) {
  const session = await requireAdminApi(req)
  if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

  try {
    const sp = req.nextUrl.searchParams
    const format = (sp.get('format') ?? 'csv').toLowerCase()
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

    const barisSiswa = rekap.siswa.map((s) => [
      s.kelasNama ?? '',
      s.nama,
      s.nis,
      s.hadir,
      s.izin,
      s.sakit,
      s.alpa,
      s.belum,
      s.total,
      s.persenHadir,
    ])

    const barisSesi = rekap.sesi.map((s) => [
      s.tanggal,
      `${s.jamMulai}-${s.jamSelesai}`,
      s.labelSesi,
      s.kelasNama ?? '',
      s.pengajarNama ?? '',
      s.libur ? 'Kelas tidak dilaksanakan' : s.statusSesi,
      s.hadir,
      s.izin,
      s.sakit,
      s.alpa,
      s.belum,
      s.total,
    ])

    const bulan = sp.get('bulan') ?? ''
    const namaBerkas = exportFileName(
      `rekap-absensi-siswa${bulan ? `-${bulan}` : ''}`,
      format === 'xls' ? 'xls' : 'csv',
    )

    await prisma.logExportAbsensi.create({
      data: {
        tipe: 'absensi_siswa',
        bulan: bulan || null,
        format: format === 'xls' ? 'xls' : 'csv',
        jumlahBaris: barisSiswa.length + barisSesi.length,
        actorId: session.userId,
        actorNama: session.nama,
      },
    })

    const sheets = [
      { nama: 'Rekap per Santri', headerRows: [HEADER_SISWA], rows: barisSiswa },
      { nama: 'Rekap per Sesi', headerRows: [HEADER_SESI], rows: barisSesi },
    ]

    if (format === 'xls') {
      const xml = excelXmlMulti(sheets)
      return new Response(xml, {
        status: 200,
        headers: downloadHeaders(namaBerkas, 'application/vnd.ms-excel; charset=utf-8'),
      })
    }

    const csv = csvTextMulti(sheets)
    return new Response(csv, {
      status: 200,
      headers: downloadHeaders(namaBerkas, 'text/csv; charset=utf-8'),
    })
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat mengekspor rekap.'), { status: 500 })
  }
}
