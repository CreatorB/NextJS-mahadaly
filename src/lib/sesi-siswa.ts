import prisma from '@/lib/prisma'
import { normalisasiStatusSiswa, type SumberSiswa, type StatusSiswa } from '@/lib/absensi-siswa'
import { bolehLihatSesiSiswa } from '@/lib/hak-akses-siswa'
import { tanggalHariIniWib } from '@/lib/wib'

export interface SesiSiswa {
  sesiId: number
  tanggal: string
  jamMulai: string
  jamSelesai: string
  materi: string
  pengajarNama: string | null
  kelasId: number | null
  kelasNama: string | null
  statusSesi: string
  status: StatusSiswa
  metode: string | null
  keterangan: string | null
}

export interface AjukanIzinHasil {
  ok: boolean
  alasan?: string
  status?: StatusSiswa
}

export async function rosterKelasSiswa(params: {
  sumber: SumberSiswa
  siswaId: number
}): Promise<Array<{ kelasId: number; roster: Array<{ sumber: SumberSiswa; siswaId: number }> }>> {
  const baris = await prisma.kelasSantri.findMany({
    where: params.sumber === 'santri' ? { siswaId: params.siswaId } : { kiasSantriId: params.siswaId },
    select: { kelasId: true, siswaId: true, kiasSantriId: true },
  })

  const kelasIds = Array.from(new Set(baris.map((b) => b.kelasId)))
  if (!kelasIds.length) return []

  const semua = await prisma.kelasSantri.findMany({
    where: { kelasId: { in: kelasIds } },
    select: { kelasId: true, siswaId: true, kiasSantriId: true },
  })

  return kelasIds.map((kelasId) => ({
    kelasId,
    roster: semua
      .filter((b) => b.kelasId === kelasId)
      .map((b) =>
        b.siswaId
          ? { sumber: 'santri' as const, siswaId: b.siswaId }
          : { sumber: 'kias' as const, siswaId: b.kiasSantriId ?? 0 },
      ),
  }))
}

export async function sesiUntukSiswa(params: {
  sumber: SumberSiswa
  siswaId: number
  dari: Date
  sampai: Date
}): Promise<SesiSiswa[]> {
  const kelas = await rosterKelasSiswa({ sumber: params.sumber, siswaId: params.siswaId })
  const kelasIds = kelas.map((k) => k.kelasId)
  if (!kelasIds.length) return []

  const sesi = await prisma.sesiKelas.findMany({
    where: {
      kelasId: { in: kelasIds },
      tanggal: { gte: params.dari, lte: params.sampai },
      status: { not: 'batal' },
    },
    include: {
      pengajar: { select: { nama: true } },
      kelasMaster: { select: { id: true, nama: true } },
    },
    orderBy: [{ tanggal: 'asc' }, { jamMulai: 'asc' }],
  })
  if (!sesi.length) return []

  const absensi = await prisma.absensiSiswa.findMany({
    where: {
      sesiId: { in: sesi.map((s) => s.id) },
      ...(params.sumber === 'santri'
        ? { siswaId: params.siswaId }
        : { kiasSantriId: params.siswaId }),
    },
    select: { sesiId: true, status: true, metode: true, keterangan: true },
  })
  const peta = new Map(absensi.map((a) => [a.sesiId, a]))

  return sesi.map((s) => {
    const a = peta.get(s.id)
    return {
      sesiId: s.id,
      tanggal: s.tanggal.toISOString().slice(0, 10),
      jamMulai: s.jamMulai,
      jamSelesai: s.jamSelesai,
      materi: s.materi,
      pengajarNama: s.pengajar?.nama ?? null,
      kelasId: s.kelasId,
      kelasNama: s.kelasMaster?.nama ?? null,
      statusSesi: s.status,
      status: (a ? normalisasiStatusSiswa(a.status) : null) ?? 'belum',
      metode: a?.metode ?? null,
      keterangan: a?.keterangan ?? null,
    }
  })
}

export async function ajukanIzinSesi(params: {
  sesiId: number
  sumber: SumberSiswa
  siswaId: number
  jenis: string
  alasan: string
}): Promise<AjukanIzinHasil> {
  const jenis = params.jenis === 'sakit' ? 'sakit' : params.jenis === 'izin' ? 'izin' : null
  if (!jenis) return { ok: false, alasan: 'Jenis pengajuan harus izin atau sakit.' }

  const alasan = String(params.alasan ?? '').trim()
  if (!alasan) return { ok: false, alasan: 'Alasan wajib diisi.' }
  if (alasan.length > 255) return { ok: false, alasan: 'Alasan maksimal 255 karakter.' }

  const sesi = await prisma.sesiKelas.findUnique({
    where: { id: params.sesiId },
    select: { id: true, tanggal: true, kelasId: true, status: true, materi: true, jamMulai: true },
  })
  if (!sesi) return { ok: false, alasan: 'Sesi tidak ditemukan.' }
  if (sesi.status === 'batal') return { ok: false, alasan: 'Sesi dibatalkan.' }
  if (!sesi.kelasId) return { ok: false, alasan: 'Sesi ini belum punya kelas master.' }

  const roster = await prisma.kelasSantri.findMany({
    where: { kelasId: sesi.kelasId },
    select: { siswaId: true, kiasSantriId: true },
  })
  const boleh = bolehLihatSesiSiswa({
    siswa: { sumber: params.sumber, id: params.siswaId },
    roster: roster.map((r) =>
      r.siswaId
        ? { sumber: 'santri' as const, siswaId: r.siswaId }
        : { sumber: 'kias' as const, siswaId: r.kiasSantriId ?? 0 },
    ),
  })
  if (!boleh) return { ok: false, alasan: 'Sesi ini bukan kelas Anda.' }

  const hariIni = tanggalHariIniWib()
  if (sesi.tanggal.getTime() !== hariIni.getTime()) {
    return { ok: false, alasan: 'Pengajuan izin hanya bisa untuk sesi hari ini.' }
  }

  const whereSiswa =
    params.sumber === 'santri'
      ? { sesiId_siswaId: { sesiId: sesi.id, siswaId: params.siswaId } }
      : { sesiId_kiasSantriId: { sesiId: sesi.id, kiasSantriId: params.siswaId } }
  const lama = await prisma.absensiSiswa.findUnique({ where: whereSiswa })
  if (lama && lama.status === 'hadir') {
    return { ok: false, alasan: 'Kehadiran Anda sudah tercatat sebagai hadir.' }
  }

  const data = {
    sesiId: sesi.id,
    kelasId: sesi.kelasId,
    tanggal: sesi.tanggal,
    status: jenis,
    metode: 'web',
    dicatatOlehId: null,
    keterangan: alasan,
    jamMasuk: null,
  }

  if (params.sumber === 'santri') {
    await prisma.absensiSiswa.upsert({
      where: { sesiId_siswaId: { sesiId: sesi.id, siswaId: params.siswaId } },
      create: { ...data, siswaId: params.siswaId },
      update: { status: jenis, metode: 'web', keterangan: alasan, dicatatOlehId: null },
    })
  } else {
    await prisma.absensiSiswa.upsert({
      where: { sesiId_kiasSantriId: { sesiId: sesi.id, kiasSantriId: params.siswaId } },
      create: { ...data, kiasSantriId: params.siswaId },
      update: { status: jenis, metode: 'web', keterangan: alasan, dicatatOlehId: null },
    })
  }

  return { ok: true, status: jenis }
}
