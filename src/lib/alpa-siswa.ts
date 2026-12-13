import prisma from '@/lib/prisma'
import { rosterKelas, muatTanggalLibur } from '@/lib/absensi-siswa'
import { catatRiwayat } from '@/lib/riwayat'
import { tanggalHariIniWib } from '@/lib/wib'

const MS_HARI = 86400000

export interface PengaturanAlpaSiswa {
  batasAlpaHari: number
  autoSimpanAlpa: boolean
}

export interface SesiSiapAlpa {
  sesiId: number
  tanggal: string
  jamMulai: string
  jamSelesai: string
  materi: string
  kelasId: number | null
  kelasNama: string | null
  total: number
  belum: number
}

export const BATAS_ALPA_HARI_MIN = 0
export const BATAS_ALPA_HARI_MAX = 30

export async function ambilPengaturanAlpaSiswa(): Promise<PengaturanAlpaSiswa> {
  const baris = await prisma.pengaturanAbsensiSiswa.findUnique({ where: { id: 1 } })
  return {
    batasAlpaHari: baris?.batasAlpaHari ?? 1,
    autoSimpanAlpa: baris?.autoSimpanAlpa ?? false,
  }
}

export async function simpanPengaturanAlpaSiswa(params: {
  batasAlpaHari: number
  autoSimpanAlpa: boolean
}): Promise<PengaturanAlpaSiswa> {
  const batas = Math.max(
    BATAS_ALPA_HARI_MIN,
    Math.min(BATAS_ALPA_HARI_MAX, Math.round(params.batasAlpaHari)),
  )
  const baris = await prisma.pengaturanAbsensiSiswa.upsert({
    where: { id: 1 },
    create: { id: 1, batasAlpaHari: batas, autoSimpanAlpa: params.autoSimpanAlpa },
    update: { batasAlpaHari: batas, autoSimpanAlpa: params.autoSimpanAlpa },
  })
  return { batasAlpaHari: baris.batasAlpaHari, autoSimpanAlpa: baris.autoSimpanAlpa }
}

export function batasAlpaTercapai(params: {
  tanggalSesi: Date
  batasAlpaHari: number
  hariIni: Date
}): boolean {
  const batas = new Date(params.tanggalSesi.getTime() + params.batasAlpaHari * MS_HARI)
  return batas.getTime() <= params.hariIni.getTime()
}

export async function daftarSesiSiapAlpa(params: {
  kelasId?: number | null
  dari: Date
  sampai: Date
  hariIni?: Date
}): Promise<SesiSiapAlpa[]> {
  const pengaturan = await ambilPengaturanAlpaSiswa()
  const hariIni = params.hariIni ?? tanggalHariIniWib()
  const libur = await muatTanggalLibur(params.dari, params.sampai)

  const sesi = await prisma.sesiKelas.findMany({
    where: {
      tanggal: { gte: params.dari, lte: params.sampai },
      status: { not: 'batal' },
      ...(params.kelasId ? { kelasId: params.kelasId } : {}),
    },
    include: { kelasMaster: { select: { id: true, nama: true } } },
    orderBy: [{ tanggal: 'asc' }, { jamMulai: 'asc' }],
  })

  const hasil: SesiSiapAlpa[] = []

  for (const s of sesi) {
    if (libur.has(s.tanggal.getTime())) continue
    if (!batasAlpaTercapai({ tanggalSesi: s.tanggal, batasAlpaHari: pengaturan.batasAlpaHari, hariIni })) {
      continue
    }
    if (!s.kelasId) continue

    const roster = await rosterKelas(s.kelasId)
    if (!roster.length) continue

    const baris = await prisma.absensiSiswa.findMany({
      where: { sesiId: s.id },
      select: { siswaId: true, kiasSantriId: true, status: true },
    })
    const peta = new Map<string, string>()
    for (const b of baris) {
      peta.set(b.siswaId ? `santri:${b.siswaId}` : `kias:${b.kiasSantriId}`, b.status)
    }

    let belum = 0
    for (const r of roster) {
      const status = peta.get(`${r.sumber}:${r.siswaId}`)
      if (!status || status === 'belum') belum += 1
    }
    if (belum === 0) continue

    hasil.push({
      sesiId: s.id,
      tanggal: s.tanggal.toISOString().slice(0, 10),
      jamMulai: s.jamMulai,
      jamSelesai: s.jamSelesai,
      materi: s.materi,
      kelasId: s.kelasId,
      kelasNama: s.kelasMaster?.nama ?? null,
      total: roster.length,
      belum,
    })
  }

  return hasil
}

export interface HasilSimpanAlpa {
  sesiDiproses: number
  alpa: number
  dilewati: Array<{ sesiId: number; alasan: string }>
}

export async function simpanAlpaSesi(params: {
  sesiIds: number[]
  actorId: number | null
  actorNama?: string | null
  hariIni?: Date
}): Promise<HasilSimpanAlpa> {
  const pengaturan = await ambilPengaturanAlpaSiswa()
  const hariIni = params.hariIni ?? tanggalHariIniWib()
  const hasil: HasilSimpanAlpa = { sesiDiproses: 0, alpa: 0, dilewati: [] }

  for (const sesiId of params.sesiIds) {
    const sesi = await prisma.sesiKelas.findUnique({
      where: { id: sesiId },
      select: { id: true, tanggal: true, kelasId: true, status: true, materi: true },
    })
    if (!sesi) {
      hasil.dilewati.push({ sesiId, alasan: 'Sesi tidak ditemukan.' })
      continue
    }
    if (sesi.status === 'batal') {
      hasil.dilewati.push({ sesiId, alasan: 'Sesi berstatus batal.' })
      continue
    }
    if (!sesi.kelasId) {
      hasil.dilewati.push({ sesiId, alasan: 'Sesi belum punya kelas master.' })
      continue
    }

    const libur = await muatTanggalLibur(sesi.tanggal, sesi.tanggal)
    if (libur.has(sesi.tanggal.getTime())) {
      hasil.dilewati.push({ sesiId, alasan: 'Tanggal sesi adalah hari libur.' })
      continue
    }
    if (
      !batasAlpaTercapai({
        tanggalSesi: sesi.tanggal,
        batasAlpaHari: pengaturan.batasAlpaHari,
        hariIni,
      })
    ) {
      hasil.dilewati.push({
        sesiId,
        alasan: `Batas H+${pengaturan.batasAlpaHari} hari belum tercapai.`,
      })
      continue
    }

    const roster = await rosterKelas(sesi.kelasId)
    if (!roster.length) {
      hasil.dilewati.push({ sesiId, alasan: 'Roster kelas kosong.' })
      continue
    }

    const baris = await prisma.absensiSiswa.findMany({
      where: { sesiId: sesi.id },
      select: { id: true, siswaId: true, kiasSantriId: true, status: true },
    })
    const peta = new Map<string, (typeof baris)[number]>()
    for (const b of baris) {
      peta.set(b.siswaId ? `santri:${b.siswaId}` : `kias:${b.kiasSantriId}`, b)
    }

    const keterangan = `Alpa otomatis, tidak ada catatan sampai H+${pengaturan.batasAlpaHari} hari.`

    for (const r of roster) {
      const kunci = `${r.sumber}:${r.siswaId}`
      const ada = peta.get(kunci)
      if (ada) {
        if (ada.status !== 'belum') continue
        await prisma.absensiSiswa.update({
          where: { id: ada.id },
          data: { status: 'alpa', keterangan, dicatatOlehId: params.actorId },
        })
        hasil.alpa += 1
        continue
      }
      const data = {
        sesiId: sesi.id,
        kelasId: sesi.kelasId,
        tanggal: sesi.tanggal,
        status: 'alpa',
        metode: 'manual',
        dicatatOlehId: params.actorId,
        keterangan,
        jamMasuk: null,
      }
      if (r.sumber === 'santri') {
        await prisma.absensiSiswa.create({ data: { ...data, siswaId: r.siswaId } })
      } else {
        await prisma.absensiSiswa.create({ data: { ...data, kiasSantriId: r.siswaId } })
      }
      hasil.alpa += 1
    }

    hasil.sesiDiproses += 1

    await catatRiwayat({
      aksi: 'simpan-alpa-siswa',
      entitas: 'absensi',
      entitasId: sesi.id,
      sesudah: { alpa: hasil.alpa, batasAlpaHari: pengaturan.batasAlpaHari },
      keterangan: `Sesi "${sesi.materi}" disimpan alpa untuk siswa tanpa catatan`,
      actorId: params.actorId,
      actorNama: params.actorNama,
    })
  }

  return hasil
}
