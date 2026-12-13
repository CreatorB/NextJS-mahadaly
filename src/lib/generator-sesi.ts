import prisma from '@/lib/prisma'
import { hitungMingguBulan } from '@/lib/jadwal-slot'
import { muatTanggalLibur } from '@/lib/absensi-siswa'
import { catatRiwayat } from '@/lib/riwayat'

export interface PolaSesi {
  id: number
  pekan: number
  hari: number
  jamMulai: string
  jamSelesai: string
  materi: string
  pengajarId: number | null
  prodi: string | null
  kelas: string | null
}

export interface KelasRujukan {
  id: number
  kode: string
  nama: string
  prodi: string | null
}

export interface SesiExisting {
  tanggal: Date
  jamMulai: string
  jamSelesai: string
  materi: string
}

export interface RencanaSesi {
  tanggal: string
  hari: number
  pekan: number
  jamMulai: string
  jamSelesai: string
  materi: string
  pengajarId: number | null
  prodi: string | null
  kelas: string | null
}

export interface HasilRencana {
  sesi: RencanaSesi[]
  sudahAda: RencanaSesi[]
  libur: string[]
  polaTidakCocok: number
}

const MS_HARI = 86400000

function teks(v: string | null | undefined): string {
  return String(v ?? '').trim().toLowerCase()
}

export function polaCocokKelas(params: {
  pola: { kelas: string | null; prodi: string | null }
  kelas: { kode: string; nama: string; prodi: string | null }
}): boolean {
  const polaKelas = teks(params.pola.kelas)
  const polaProdi = teks(params.pola.prodi)
  if (polaKelas && polaKelas !== teks(params.kelas.kode) && polaKelas !== teks(params.kelas.nama)) {
    return false
  }
  const kelasProdi = teks(params.kelas.prodi)
  if (polaProdi && kelasProdi && polaProdi !== kelasProdi) return false
  return true
}

export function hitungPekanTanggal(tanggal: Date): number {
  const bulan = `${tanggal.getUTCFullYear()}-${String(tanggal.getUTCMonth() + 1).padStart(2, '0')}`
  const minggu = hitungMingguBulan(bulan).find((m) =>
    m.hari.some((h) => h.getTime() === tanggal.getTime()),
  )
  return minggu ? minggu.pekan : 1
}

export function kunciSesi(params: {
  tanggal: string
  jamMulai: string
  jamSelesai: string
  materi: string
}): string {
  return [params.tanggal, params.jamMulai, params.jamSelesai, teks(params.materi)].join('|')
}

export function susunRencanaSesi(params: {
  dari: Date
  sampai: Date
  pola: PolaSesi[]
  kelas: KelasRujukan
  libur: Map<number, string>
  existing: SesiExisting[]
}): HasilRencana {
  const polaCocok = params.pola.filter((p) => polaCocokKelas({ pola: p, kelas: params.kelas }))
  const existingKunci = new Set(
    params.existing.map((s) =>
      kunciSesi({
        tanggal: s.tanggal.toISOString().slice(0, 10),
        jamMulai: s.jamMulai,
        jamSelesai: s.jamSelesai,
        materi: s.materi,
      }),
    ),
  )

  const hasil: HasilRencana = {
    sesi: [],
    sudahAda: [],
    libur: [],
    polaTidakCocok: params.pola.length - polaCocok.length,
  }

  const mulai = Date.UTC(params.dari.getUTCFullYear(), params.dari.getUTCMonth(), params.dari.getUTCDate())
  const akhir = Date.UTC(params.sampai.getUTCFullYear(), params.sampai.getUTCMonth(), params.sampai.getUTCDate())

  for (let t = mulai; t <= akhir; t += MS_HARI) {
    const tanggal = new Date(t)
    const tanggalTeks = tanggal.toISOString().slice(0, 10)

    if (params.libur.has(t)) {
      hasil.libur.push(tanggalTeks)
      continue
    }

    const hari = tanggal.getUTCDay()
    const pekan = hitungPekanTanggal(tanggal)

    for (const p of polaCocok) {
      if (p.hari !== hari || p.pekan !== pekan) continue
      const rencana: RencanaSesi = {
        tanggal: tanggalTeks,
        hari,
        pekan,
        jamMulai: p.jamMulai,
        jamSelesai: p.jamSelesai,
        materi: p.materi,
        pengajarId: p.pengajarId,
        prodi: p.prodi,
        kelas: p.kelas,
      }
      const kunci = kunciSesi(rencana)
      if (existingKunci.has(kunci)) {
        hasil.sudahAda.push(rencana)
        continue
      }
      existingKunci.add(kunci)
      hasil.sesi.push(rencana)
    }
  }

  return hasil
}

export interface HasilGenerateSesi {
  dibuat: number
  dilewatiSudahAda: number
  dilewatiLibur: number
  polaTidakCocok: number
  sesiIds: number[]
}

export async function generateSesiDariPola(params: {
  kelasId: number
  dari: Date
  sampai: Date
  actorId: number | null
  actorNama?: string | null
}): Promise<HasilGenerateSesi> {
  const kelas = await prisma.kelas.findUnique({
    where: { id: params.kelasId },
    select: { id: true, kode: true, nama: true, prodi: true },
  })
  if (!kelas) throw new Error('Kelas master tidak ditemukan.')

  const polaDb = await prisma.jadwalMateriPekan.findMany({
    orderBy: [{ pekan: 'asc' }, { hari: 'asc' }, { jamMulai: 'asc' }, { id: 'asc' }],
  })
  const pola: PolaSesi[] = polaDb.map((p) => ({
    id: p.id,
    pekan: p.pekan,
    hari: p.hari,
    jamMulai: p.jamMulai,
    jamSelesai: p.jamSelesai,
    materi: p.materi,
    pengajarId: p.pengajarId,
    prodi: p.prodi,
    kelas: p.kelas,
  }))

  const libur = await muatTanggalLibur(params.dari, params.sampai)

  const existing = await prisma.sesiKelas.findMany({
    where: { kelasId: params.kelasId, tanggal: { gte: params.dari, lte: params.sampai } },
    select: { tanggal: true, jamMulai: true, jamSelesai: true, materi: true },
  })

  const rencana = susunRencanaSesi({
    dari: params.dari,
    sampai: params.sampai,
    pola,
    kelas,
    libur,
    existing,
  })

  const sesiIds: number[] = []
  for (const r of rencana.sesi) {
    const dibuat = await prisma.sesiKelas.create({
      data: {
        tanggal: new Date(`${r.tanggal}T00:00:00.000Z`),
        jamMulai: r.jamMulai,
        jamSelesai: r.jamSelesai,
        materi: r.materi,
        pengajarId: r.pengajarId,
        prodi: r.prodi,
        kelas: r.kelas,
        kelasId: params.kelasId,
        status: 'terjadwal',
        catatan: 'Dibuat dari pola jadwal mingguan.',
      },
      select: { id: true },
    })
    sesiIds.push(dibuat.id)
  }

  if (sesiIds.length) {
    await catatRiwayat({
      aksi: 'generate-sesi-pola',
      entitas: 'jadwal',
      entitasId: params.kelasId,
      sesudah: { dibuat: sesiIds.length, dari: params.dari, sampai: params.sampai },
      keterangan: `${sesiIds.length} sesi kelas dibuat dari pola mingguan untuk kelas ${kelas.kode}`,
      actorId: params.actorId,
      actorNama: params.actorNama,
    })
  }

  return {
    dibuat: sesiIds.length,
    dilewatiSudahAda: rencana.sudahAda.length,
    dilewatiLibur: rencana.libur.length,
    polaTidakCocok: rencana.polaTidakCocok,
    sesiIds,
  }
}
