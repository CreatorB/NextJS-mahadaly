import prisma from '@/lib/prisma'
import { KelasClient, type KelasRingkas, type PegawaiOpsi, type ProgramOpsi } from './KelasClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Kelas & Roster — Admin' }

export default async function AdminKelasPage() {
  const [kelas, pegawai, program, kiasProgram] = await Promise.all([
    prisma.kelas.findMany({
      include: {
        program: { select: { namaProgram: true } },
        kiasProgram: { select: { namaProgram: true } },
        wali: { select: { id: true, nama: true } },
        _count: { select: { roster: true, sesi: true } },
      },
      orderBy: [{ kode: 'asc' }, { id: 'asc' }],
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
  ])

  const daftarKelas: KelasRingkas[] = kelas.map((k) => ({
    id: k.id,
    kode: k.kode,
    nama: k.nama,
    prodi: k.prodi,
    programId: k.programId,
    programNama: k.program?.namaProgram ?? null,
    kiasProgramId: k.kiasProgramId,
    kiasProgramNama: k.kiasProgram?.namaProgram ?? null,
    tahunPsb: k.tahunPsb,
    waliId: k.waliId,
    waliNama: k.wali?.nama ?? null,
    isActive: k.isActive,
    jumlahSiswa: k._count.roster,
    jumlahSesi: k._count.sesi,
  }))

  return (
    <KelasClient
      kelasAwal={daftarKelas}
      pegawai={pegawai.map((p) => ({ id: p.id, nama: p.nama }))}
      program={program.map((p) => ({ id: p.id, nama: p.namaProgram }))}
      kiasProgram={kiasProgram.map((p) => ({ id: p.id, nama: p.namaProgram }))}
    />
  )
}
