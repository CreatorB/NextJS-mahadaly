import prisma from '@/lib/prisma'
import { PsbSettingsForm } from '@/components/admin/PsbSettingsForm'
import { DaftarEkspor } from '@/components/admin/DaftarEkspor'
import { ProgramJadwalForm } from './ProgramJadwalForm'
import type { Metadata } from 'next'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Pengaturan PSB — Admin' }

export default async function PengaturanPsbPage() {
  const [info, program] = await Promise.all([
    prisma.infoPsb.findFirst({ orderBy: { tahunAjaran: 'desc' } }),
    prisma.program.findMany({
      include: { _count: { select: { siswa: true } } },
      orderBy: { id: 'asc' },
    }),
  ])
  return (
    <>
      <div className="p-6 sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-brand-primary">Pengaturan PSB</h1>
          <div className="flex flex-wrap items-center gap-2">
            <DaftarEkspor entitas="psb-info" label="Pengaturan PSB" />
            <DaftarEkspor entitas="program" label="Program" />
          </div>
        </div>
        {info ? <PsbSettingsForm info={info as unknown as Record<string, unknown>} /> : <p className="text-gray-500">Data PSB tidak ditemukan.</p>}

        <section className="mt-8 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <h2 className="mb-1 font-semibold text-gray-900">Jadwal kelas HKI</h2>
          <p className="mb-4 text-sm text-gray-500">
            Ubah hari, waktu, tempat belajar, durasi, persyaratan, dan status buka/tutup kelas HKI.
            Hanya kelas berstatus Buka yang muncul di formulir pendaftaran.
          </p>
          <ProgramJadwalForm
            program={program.map((p) => ({
              id: p.id,
              namaProgram: p.namaProgram,
              statusPsb: p.statusPsb,
              hariBelajar: p.hariBelajar ?? '',
              waktuBelajar: p.waktuBelajar ?? '',
              tempatBelajar: p.tempatBelajar ?? '',
              durasiBelajar: p.durasiBelajar != null ? String(p.durasiBelajar) : '',
              persyaratan: p.persyaratan ?? '',
              jumlahSantri: p._count.siswa,
            }))}
          />
        </section>
      </div>
    </>
  )
}
