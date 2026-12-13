import prisma from '@/lib/prisma'
import { notFound } from 'next/navigation'
import { tanggalHariIniWib } from '@/lib/wib'
import {
  KelasDetailClient,
  type KelasDetail,
  type RosterItem,
} from './KelasDetailClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Detail Kelas — Admin' }

type Ctx = { params: Promise<{ id: string }> }

export default async function AdminKelasDetailPage({ params }: Ctx) {
  const id = Number((await params).id)
  if (!Number.isFinite(id)) notFound()

  const kelas = await prisma.kelas.findUnique({
    where: { id },
    include: {
      program: { select: { namaProgram: true } },
      kiasProgram: { select: { namaProgram: true } },
      wali: { select: { id: true, nama: true } },
    },
  })
  if (!kelas) notFound()

  const [rosterDb, pegawai, program, kiasProgram, sesi] = await Promise.all([
    prisma.kelasSantri.findMany({
      where: { kelasId: id },
      include: {
        siswa: { select: { nama: true, kodeRegistrasi: true, nik: true } },
        kiasSantri: { select: { nama: true, kodeRegistrasi: true, nisn: true, noInduk: true } },
      },
      orderBy: { id: 'asc' },
    }),
    prisma.pegawai.findMany({
      where: { isActive: true },
      select: { id: true, nama: true },
      orderBy: { nama: 'asc' },
    }),
    prisma.program.findMany({ select: { id: true, namaProgram: true }, orderBy: { namaProgram: 'asc' } }),
    prisma.kiasProgram.findMany({
      select: { id: true, namaProgram: true },
      orderBy: { namaProgram: 'asc' },
    }),
    prisma.sesiKelas.findMany({
      where: { kelasId: id },
      select: { id: true, tanggal: true, jamMulai: true, jamSelesai: true, materi: true, status: true },
      orderBy: [{ tanggal: 'desc' }, { jamMulai: 'desc' }],
      take: 20,
    }),
  ])

  const roster: RosterItem[] = rosterDb.flatMap((r): RosterItem[] => {
    if (r.siswaId && r.siswa) {
      return [
        {
          rosterId: r.id,
          sumber: 'santri',
          siswaId: r.siswaId,
          nama: r.siswa.nama,
          nis: r.siswa.kodeRegistrasi || r.siswa.nik || '',
        },
      ]
    }
    if (r.kiasSantriId && r.kiasSantri) {
      return [
        {
          rosterId: r.id,
          sumber: 'kias',
          siswaId: r.kiasSantriId,
          nama: r.kiasSantri.nama,
          nis: r.kiasSantri.nisn || r.kiasSantri.noInduk || r.kiasSantri.kodeRegistrasi || '',
        },
      ]
    }
    return []
  })

  const detail: KelasDetail = {
    id: kelas.id,
    kode: kelas.kode,
    nama: kelas.nama,
    prodi: kelas.prodi,
    programId: kelas.programId,
    programNama: kelas.program?.namaProgram ?? null,
    kiasProgramId: kelas.kiasProgramId,
    kiasProgramNama: kelas.kiasProgram?.namaProgram ?? null,
    tahunPsb: kelas.tahunPsb,
    waliId: kelas.waliId,
    waliNama: kelas.wali?.nama ?? null,
    isActive: kelas.isActive,
  }

  const hariIni = tanggalHariIniWib()
  const sebulanNya = new Date(hariIni.getTime() + 30 * 86400000)

  return (
    <KelasDetailClient
      kelas={detail}
      rosterAwal={roster}
      pegawai={pegawai.map((p) => ({ id: p.id, nama: p.nama }))}
      program={program.map((p) => ({ id: p.id, nama: p.namaProgram }))}
      kiasProgram={kiasProgram.map((p) => ({ id: p.id, nama: p.namaProgram }))}
      defaultDari={hariIni.toISOString().slice(0, 10)}
      defaultSampai={sebulanNya.toISOString().slice(0, 10)}
      sesi={sesi.map((s) => ({
        id: s.id,
        tanggal: s.tanggal.toISOString().slice(0, 10),
        jamMulai: s.jamMulai,
        jamSelesai: s.jamSelesai,
        materi: s.materi,
        status: s.status,
      }))}
    />
  )
}
