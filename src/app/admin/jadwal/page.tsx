import prisma from '@/lib/prisma'
import { daftarTanggalPeriode } from '@/lib/libur'
import { JadwalClient } from './JadwalClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Jadwal & Slot Waktu — Admin' }

export default async function AdminJadwalPage() {
  const [pegawai, sesi, slot, kelompok, jadwal, hariLibur, kelas] = await Promise.all([
    prisma.pegawai.findMany({
      where: { isActive: true },
      orderBy: { nama: 'asc' },
      select: { id: true, nama: true, jabatan: true, kelompokId: true },
    }),
    prisma.sesiKelas.findMany({
      orderBy: [{ tanggal: 'desc' }],
      take: 60,
      include: {
        pengajar: { select: { nama: true } },
        slot: { select: { tipe: true } },
        kelasMaster: { select: { nama: true } },
      },
    }),
    prisma.slotWaktu.findMany({
      include: { kelompok: true },
      orderBy: [{ urutan: 'asc' }, { id: 'asc' }],
    }),
    prisma.kelompok.findMany({ orderBy: { id: 'asc' } }),
    prisma.jadwalPegawai.findMany({
      orderBy: [{ pegawaiId: 'asc' }, { pekan: 'asc' }, { tanggalEfektif: 'desc' }],
    }),
    prisma.hariLibur.findMany({ select: { tanggalMulai: true, tanggalSelesai: true } }),
    prisma.kelas.findMany({
      where: { isActive: true },
      orderBy: [{ kode: 'asc' }],
      select: { id: true, kode: true, nama: true },
    }),
  ])

  const tanggalSesi = new Set(sesi.map((s) => s.tanggal.toISOString().slice(0, 10)))
  const liburTanggal = new Set<string>()
  for (const h of hariLibur) {
    for (const t of daftarTanggalPeriode(h.tanggalMulai, h.tanggalSelesai)) {
      const kunci = t.toISOString().slice(0, 10)
      if (tanggalSesi.has(kunci)) liburTanggal.add(kunci)
    }
  }

  return (
    <JadwalClient
      pegawai={pegawai.map((p) => ({
        id: p.id,
        nama: p.nama,
        jabatan: p.jabatan,
        kelompokId: p.kelompokId,
      }))}
      kelasOpsi={kelas.map((k) => ({ id: k.id, kode: k.kode, nama: k.nama }))}
      sesiAwal={sesi.map((s) => ({
        id: s.id,
        isZoom: s.slot?.tipe === 'zoom_jumat' || (s.jamMulai === '20:00' && s.jamSelesai === '21:15'),
        tanggal: s.tanggal.toISOString().slice(0, 10),
        jamMulai: s.jamMulai,
        jamSelesai: s.jamSelesai,
        materi: s.materi,
        pengajarId: s.pengajarId,
        pengajarNama: s.pengajar?.nama ?? null,
        prodi: s.prodi,
        kelas: s.kelas,
        kelasId: s.kelasId,
        kelasNama: s.kelasMaster?.nama ?? null,
        status: s.status,
        catatan: s.catatan,
      }))}
      slotAwal={slot.map((sl) => ({
        id: sl.id,
        kode: sl.kode,
        nama: sl.nama,
        kelompokId: sl.kelompokId,
        kelompokNama: sl.kelompok?.nama ?? null,
        hari: sl.hari,
        jamMulai: sl.jamMulai,
        jamSelesai: sl.jamSelesai,
        urutan: sl.urutan,
        tipe: sl.tipe,
        isActive: sl.isActive,
      }))}
      kelompokAwal={kelompok.map((k) => ({
        id: k.id,
        kode: k.kode,
        nama: k.nama,
        keterangan: k.keterangan,
        isActive: k.isActive,
      }))}
      jadwalAwal={jadwal.map((j) => ({
        id: j.id,
        pegawaiId: j.pegawaiId,
        pekan: j.pekan,
        slotId: j.slotId,
        tanggalEfektif: j.tanggalEfektif.toISOString().slice(0, 10),
        tanggalBerakhir: j.tanggalBerakhir ? j.tanggalBerakhir.toISOString().slice(0, 10) : null,
        isActive: j.isActive,
      }))}
      liburTanggal={[...liburTanggal]}
    />
  )
}
