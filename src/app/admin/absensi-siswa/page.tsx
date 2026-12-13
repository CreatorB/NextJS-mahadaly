import { daftarKelas, rekapAbsensiSiswa } from '@/lib/absensi-siswa'
import { RekapAbsensiClient, type RekapAwal } from './RekapAbsensiClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Rekap Absensi Siswa — Admin' }

export default async function AdminRekapAbsensiSiswaPage() {
  const kelas = await daftarKelas()
  const rekap = await rekapAbsensiSiswa({})

  const awal: RekapAwal = {
    dari: rekap.dari.toISOString().slice(0, 10),
    sampai: rekap.sampai.toISOString().slice(0, 10),
    sesi: rekap.sesi,
    siswa: rekap.siswa,
    ringkasan: rekap.ringkasan,
  }

  return <RekapAbsensiClient kelasAwal={kelas} rekapAwal={awal} />
}
