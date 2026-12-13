import { getSession } from '@/lib/auth'
import { daftarKelas, rekapAbsensiSiswa, rentangBulanSiswa } from '@/lib/absensi-siswa'
import {
  ambilPengaturanAlpaSiswa,
  daftarSesiSiapAlpa,
  simpanAlpaSesi,
} from '@/lib/alpa-siswa'
import { RekapAbsensiClient, type RekapAwal } from './RekapAbsensiClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Rekap Absensi Siswa — Admin' }

export default async function AdminRekapAbsensiSiswaPage() {
  const session = await getSession()
  const pengaturan = await ambilPengaturanAlpaSiswa()
  const rentang = rentangBulanSiswa(null)

  if (pengaturan.autoSimpanAlpa) {
    const siap = await daftarSesiSiapAlpa({ dari: rentang.dari, sampai: rentang.sampai })
    if (siap.length) {
      await simpanAlpaSesi({
        sesiIds: siap.map((s) => s.sesiId),
        actorId: session?.userId ?? null,
        actorNama: session?.nama ?? 'Simpan otomatis',
      })
    }
  }

  const [kelas, siapAlpa, rekap] = await Promise.all([
    daftarKelas(),
    daftarSesiSiapAlpa({ dari: rentang.dari, sampai: rentang.sampai }),
    rekapAbsensiSiswa({}),
  ])

  const awal: RekapAwal = {
    dari: rekap.dari.toISOString().slice(0, 10),
    sampai: rekap.sampai.toISOString().slice(0, 10),
    sesi: rekap.sesi,
    siswa: rekap.siswa,
    ringkasan: rekap.ringkasan,
  }

  return (
    <RekapAbsensiClient
      kelasAwal={kelas}
      rekapAwal={awal}
      siapAlpaAwal={siapAlpa}
      pengaturanAwal={pengaturan}
    />
  )
}
