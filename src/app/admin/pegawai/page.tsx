import prisma from '@/lib/prisma'
import { ambilPengaturanAbsensi, tanggalHariIniWib } from '@/lib/absensi'
import { jamKerjaUntuk, muatKonteksJadwal } from '@/lib/jadwal'
import { PegawaiClient, type BarisPegawai } from './PegawaiClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Data Pegawai — Admin' }

export default async function AdminPegawaiPage() {
  const hariIni = tanggalHariIniWib()
  const sejak30Hari = new Date(hariIni.getTime() - 30 * 86400000)
  const pengaturan = await ambilPengaturanAbsensi()
  const konteks = await muatKonteksJadwal(pengaturan, { dari: hariIni, sampai: hariIni })

  const pegawai = await prisma.pegawai.findMany({
    orderBy: [{ kode: 'asc' }, { nama: 'asc' }],
    include: {
      user: { select: { id: true, email: true, isActive: true, passwordChangedAt: true } },
      absensi: {
        where: { tanggal: { gte: sejak30Hari } },
        select: { tanggal: true, jamMasuk: true, jamPulang: true, status: true },
      },
    },
  })

  const data: BarisPegawai[] = pegawai.map((p) => {
    const jam = jamKerjaUntuk(
      konteks,
      {
        id: p.id,
        jamMasuk: p.jamMasuk,
        jamPulang: p.jamPulang,
        toleransiMenit: p.toleransiMenit,
        kelompokId: p.kelompokId,
      },
      hariIni,
    )
    return {
      id: p.id,
      kode: p.kode,
      nama: p.nama,
      jabatan: p.jabatan,
      noHp: p.noHp,
      email: p.email,
      nik: p.nik,
      jk: p.jk,
      tmpLahir: p.tmpLahir,
      pendidikan: p.pendidikan,
      statusPernikahan: p.statusPernikahan,
      alamat: p.alamat,
      tahunBergabung: p.tahunBergabung,
      kontakKeluarga: p.kontakKeluarga,
      jamMasuk: p.jamMasuk,
      jamPulang: p.jamPulang,
      toleransiMenit: p.toleransiMenit,
      jamEfektif: {
        jamMasuk: jam.jamMasuk,
        jamPulang: jam.jamPulang,
        sumber: jam.sumber,
        namaShift: jam.namaShift,
      },
      isActive: p.isActive,
      absenDaring: p.absenDaring,
      akun: p.user
        ? {
            id: p.user.id,
            email: p.user.email,
            isActive: p.user.isActive,
            passwordSudahDiubah: Boolean(p.user.passwordChangedAt),
          }
        : null,
      absensi30Hari: {
        hadir: p.absensi.filter((a) => a.jamMasuk).length,
        telat: p.absensi.filter((a) => a.status === 'telat').length,
        total: p.absensi.length,
      },
    }
  })

  return (
    <div className="p-6 sm:p-8 space-y-5">
      <PegawaiClient data={data} />
    </div>
  )
}
