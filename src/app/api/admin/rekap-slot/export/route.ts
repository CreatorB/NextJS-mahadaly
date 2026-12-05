import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail } from '@/types/api'
import { csvTextMulti, downloadHeaders, excelXmlMulti, type ExportSheet } from '@/lib/export'
import { barisRekapKeSheet, headerRekap, rekapSlot } from '@/lib/rekap-slot'
import { slotRegulerUntukKelompok } from '@/lib/jadwal-slot'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const LEGENDA =
  'H=hadir T=telat I=izin S=sakit C=cuti A=alpa | [badal: nama dosen pengganti] [mengganti: nama pengajar asli] | satu catatan absensi dihitung pada setiap jam yang tercakup kehadirannya'

export async function GET(req: NextRequest) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const bulan = String(req.nextUrl.searchParams.get('bulan') ?? '').trim()
    const format = String(req.nextUrl.searchParams.get('format') ?? 'xls').trim()
    const pegawaiId = Number(req.nextUrl.searchParams.get('pegawaiId'))
    const idPegawai = Number.isFinite(pegawaiId) && pegawaiId > 0 ? pegawaiId : null

    if (!/^\d{4}-\d{2}$/.test(bulan)) {
      return Response.json(fail('Parameter bulan wajib diisi (YYYY-MM).'), { status: 400 })
    }

    const rekap = await rekapSlot({ bulan, pegawaiId: idPegawai })
    const sheets: ExportSheet[] = []

    for (const kelompok of rekap.kelompok) {
      const slotPemilik = slotRegulerUntukKelompok(rekap.slot, kelompok.id)
      if (!slotPemilik.length) continue
      const { mingguHeader, jamHeader } = headerRekap(rekap.slot, kelompok.id)
      const baris = barisRekapKeSheet(
        rekap.baris.filter((b) => b.kelompokId === kelompok.id),
        rekap.slot,
        kelompok.id,
      )

      sheets.push({
        nama: `Rekap ${kelompok.nama}`,
        headerRows: [
          ['', '', '', ...mingguHeader],
          ['No', 'Nama', 'Jabatan', ...jamHeader],
        ],
        rows: [
          ...baris.map((b) => [b.no, b.nama, b.jabatan, ...b.nilai] as (string | number)[]),
          ['', LEGENDA],
        ],
      })
    }

    const headerSesi = [
      'Tanggal',
      'Pekan',
      'Jam',
      'Materi',
      'Pengajar',
      'Prodi',
      'Kelas',
      'Status',
      'Kehadiran',
      'Badal',
      'Catatan',
    ]

    for (const [nama, isi] of [
      ['Kelas Zoom Jumat', rekap.zoom.filter((z) => z.isZoom)],
      ['Sesi Kelas', rekap.zoom.filter((z) => !z.isZoom)],
    ] as const) {
      if (!isi.length) continue
      sheets.push({
        nama,
        headerRows: [headerSesi],
        rows: isi.map((z) => [
          z.tanggal,
          z.pekan,
          `${z.jamMulai}-${z.jamSelesai}`,
          z.materi,
          z.pengajar,
          z.prodi ?? '-',
          z.kelas ?? '-',
          z.status,
          z.kehadiran,
          z.badal ?? '-',
          z.catatan ?? '-',
        ]),
      })
    }

    sheets.push({
      nama: 'Badal',
      headerRows: [
        [
          'Tanggal',
          'Slot',
          'Jam',
          'Pengajar Asli',
          'Dosen Pengganti',
          'Alasan',
          'Status',
          'Sesi',
          'Catatan',
        ],
      ],
      rows: rekap.badal.map((b) => [
        b.tanggal,
        b.slot,
        b.jam,
        b.pengajarAsli,
        b.pengajarPengganti,
        b.alasan,
        b.status,
        b.sesi ?? '-',
        b.catatan ?? '-',
      ]),
    })

    const jumlahBaris = rekap.baris.length + rekap.zoom.length + rekap.badal.length

    await prisma.logExportAbsensi.create({
      data: {
        tipe: 'rekap-slot',
        bulan,
        format: format === 'csv' ? 'csv' : 'xls',
        jumlahBaris,
        actorId: session.userId,
        actorNama: session.nama,
      },
    })

    const namaBerkas = `rekap-slot-${bulan}.${format === 'csv' ? 'csv' : 'xls'}`

    if (format === 'csv') {
      return new Response(csvTextMulti(sheets), {
        headers: downloadHeaders(namaBerkas, 'text/csv; charset=utf-8'),
      })
    }

    return new Response(excelXmlMulti(sheets), {
      headers: downloadHeaders(
        namaBerkas,
        'application/vnd.ms-excel; charset=utf-8',
      ),
    })
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat membuat export.'), { status: 500 })
  }
}
