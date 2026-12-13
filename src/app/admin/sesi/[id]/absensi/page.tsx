import { notFound } from 'next/navigation'
import { rosterSesi } from '@/lib/absensi-siswa'
import { AbsensiSesiClient, type SesiAbsensi, type SiswaAbsensi } from './AbsensiSesiClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Catat Absensi Siswa — Admin' }

type Ctx = { params: Promise<{ id: string }> }

export default async function AdminSesiAbsensiPage({ params }: Ctx) {
  const id = Number((await params).id)
  if (!Number.isFinite(id)) notFound()

  const data = await rosterSesi(id)
  if (!data) notFound()

  const sesi: SesiAbsensi = {
    sesiId: data.sesiId,
    tanggal: data.tanggal,
    jamMulai: data.jamMulai,
    jamSelesai: data.jamSelesai,
    materi: data.materi,
    statusSesi: data.statusSesi,
    kelasId: data.kelasId,
    kelasNama: data.kelasNama,
    pengajarNama: data.pengajarNama,
    libur: data.libur,
    catatan: data.catatan,
  }

  const siswa: SiswaAbsensi[] = data.siswa.map((s) => ({
    rosterId: s.rosterId,
    sumber: s.sumber,
    siswaId: s.siswaId,
    nama: s.nama,
    nis: s.nis,
    status: s.status,
    metode: s.metode,
    keterangan: s.keterangan,
    jamMasuk: s.jamMasuk,
    dicatatOleh: s.dicatatOleh,
  }))

  return <AbsensiSesiClient sesi={sesi} siswaAwal={siswa} />
}
