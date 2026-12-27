import prisma from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { ambilPegawaiDariUserId } from '@/lib/pegawai'
import { ambilPengaturanAbsensi, tanggalHariIniWib } from '@/lib/absensi'
import { muatKonteksJadwal, jamKerjaUntuk, namaHariLibur, slotUntukTanggal } from '@/lib/jadwal'
import { AbsenClient, type BarisAbsensi, type JadwalView, type PengajuanView } from './AbsenClient'

export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'Absen Kerja',
  robots: { index: false, follow: false },
}

export default async function AbsenPage() {
  const session = await getSession()
  if (!session) redirect('/login?next=/absen')

  const pegawai = await ambilPegawaiDariUserId(session.userId)
  if (!pegawai) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-brand-primary">Akun belum terdaftar sebagai pegawai</h1>
        <p className="mt-2 text-sm text-gray-600">
          Silakan hubungi admin ma&apos;had untuk menautkan akun Anda ke data pegawai.
        </p>
      </div>
    )
  }

  const pengaturan = await ambilPengaturanAbsensi()
  const hariIni = tanggalHariIniWib()
  const dari = new Date(hariIni.getTime() - 30 * 86400000)

  const [rows, daftarPengajuan] = await Promise.all([
    prisma.absensiKerja.findMany({
      where: { pegawaiId: pegawai.id, tanggal: { gte: dari, lte: hariIni } },
      orderBy: { tanggal: 'desc' },
    }),
    prisma.pengajuan.findMany({
      where: { pegawaiId: pegawai.id },
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
  ])

  const konteks = await muatKonteksJadwal(pengaturan, { dari: hariIni, sampai: hariIni })
  const jamKerja = jamKerjaUntuk(konteks, pegawai, hariIni)
  const slotHariIni = slotUntukTanggal(konteks, pegawai, hariIni)
  const namaLibur = namaHariLibur(konteks, hariIni)

  const sesiHariIni = namaLibur
    ? []
    : await prisma.sesiKelas.findMany({
        where: { pengajarId: pegawai.id, tanggal: hariIni },
        include: { slot: true },
        orderBy: [{ jamMulai: 'asc' }],
      })

  const jadwalView: JadwalView[] = [
    ...sesiHariIni.map((s) => ({
      jamMulai: s.jamMulai.slice(0, 5),
      jamSelesai: s.jamSelesai.slice(0, 5),
      judul: s.materi,
      sub: s.kelas ?? null,
      daring: s.slot?.tipe === 'zoom_jumat',
    })),
    ...slotHariIni.map((s) => ({
      jamMulai: s.jamMulai.slice(0, 5),
      jamSelesai: s.jamSelesai.slice(0, 5),
      judul: s.nama,
      sub: null,
      daring: false,
    })),
  ].sort((a, b) => a.jamMulai.localeCompare(b.jamMulai) || a.judul.localeCompare(b.judul))

  const keBaris = (r: (typeof rows)[number]): BarisAbsensi => ({
    id: r.id,
    tanggal: r.tanggal.toISOString().slice(0, 10),
    jamMasuk: r.jamMasuk ? r.jamMasuk.toISOString() : null,
    jamPulang: r.jamPulang ? r.jamPulang.toISOString() : null,
    metode: r.metode,
    jarakMeter: r.jarakMeter,
    status: r.status,
    keterangan: r.keterangan,
  })

  const kePengajuan = (p: (typeof daftarPengajuan)[number]): PengajuanView => ({
    id: p.id,
    jenis: p.jenis,
    tanggalMulai: p.tanggalMulai.toISOString().slice(0, 10),
    tanggalSelesai: p.tanggalSelesai.toISOString().slice(0, 10),
    keterangan: p.keterangan,
    status: p.status,
    alasanVerifikasi: p.alasanVerifikasi,
  })

  const hariIniRow = rows.find((r) => r.tanggal.getTime() === hariIni.getTime())

  const notifikasi = await prisma.notification.findMany({
    where: { userId: session.userId, isRead: false },
    orderBy: { createdAt: 'desc' },
    take: 3,
  })

  return (
    <AbsenClient
      nama={pegawai.nama}
      jabatan={pegawai.jabatan}
      pengaturan={{
        jamMasuk: jamKerja.jamMasuk,
        jamPulang: jamKerja.jamPulang,
        toleransiMenit: jamKerja.toleransiMenit,
        radiusMeter: pengaturan.radiusMeter,
        namaShift: jamKerja.namaShift,
      }}
      hariIni={hariIniRow ? keBaris(hariIniRow) : null}
      riwayat={rows.map(keBaris)}
      pengajuan={daftarPengajuan.map(kePengajuan)}
      notifikasi={notifikasi.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        type: n.type,
      }))}
      absenDaring={pegawai.absenDaring}
      jadwal={jadwalView}
      libur={namaLibur}
    />
  )
}
