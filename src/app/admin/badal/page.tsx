import prisma from '@/lib/prisma'
import { BadalClient } from './BadalClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Badal / Pengganti — Admin' }

export default async function AdminBadalPage() {
  const [pegawai, sesi, slot, badal, kelompok] = await Promise.all([
    prisma.pegawai.findMany({
      where: { isActive: true },
      orderBy: { nama: 'asc' },
      select: { id: true, nama: true, jabatan: true, kelompokId: true },
    }),
    prisma.sesiKelas.findMany({
      orderBy: [{ tanggal: 'desc' }],
      take: 40,
      select: { id: true, tanggal: true, materi: true, jamMulai: true, jamSelesai: true },
    }),
    prisma.slotWaktu.findMany({
      where: { isActive: true },
      orderBy: [{ urutan: 'asc' }, { id: 'asc' }],
    }),
    prisma.transaksiBadal.findMany({
      include: {
        slot: true,
        pengajarAsli: { select: { nama: true } },
        pengajarPengganti: { select: { nama: true } },
        sesi: { select: { materi: true } },
      },
      orderBy: [{ tanggal: 'desc' }, { slotId: 'asc' }],
      take: 100,
    }),
    prisma.kelompok.findMany({ orderBy: { id: 'asc' } }),
  ])

  return (
    <BadalClient
      pegawai={pegawai.map((p) => ({
        id: p.id,
        nama: p.nama,
        jabatan: p.jabatan,
        kelompokId: p.kelompokId,
      }))}
      sesi={sesi.map((s) => ({
        id: s.id,
        tanggal: s.tanggal.toISOString().slice(0, 10),
        materi: s.materi,
        jam: `${s.jamMulai}-${s.jamSelesai}`,
      }))}
      slot={slot.map((sl) => ({
        id: sl.id,
        nama: sl.nama,
        jamMulai: sl.jamMulai,
        jamSelesai: sl.jamSelesai,
        tipe: sl.tipe,
        kelompokId: sl.kelompokId,
        isActive: sl.isActive,
      }))}
      kelompok={kelompok.map((k) => ({
        id: k.id,
        kode: k.kode,
        nama: k.nama,
      }))}
      badalAwal={badal.map((b) => ({
        id: b.id,
        tanggal: b.tanggal.toISOString().slice(0, 10),
        slotId: b.slotId,
        slotNama: b.slot.nama,
        jam: `${b.slot.jamMulai}-${b.slot.jamSelesai}`,
        sesiId: b.sesiId,
        sesiMateri: b.sesi?.materi ?? null,
        pengajarAsliId: b.pengajarAsliId,
        pengajarAsliNama: b.pengajarAsli.nama,
        pengajarPenggantiId: b.pengajarPenggantiId,
        pengajarPenggantiNama: b.pengajarPengganti.nama,
        alasan: b.alasan,
        status: b.status,
        catatan: b.catatan,
      }))}
    />
  )
}
