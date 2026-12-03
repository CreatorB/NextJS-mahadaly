import prisma from '@/lib/prisma'

export const MAKS_PEKAN = 4
export const TIPE_SLOT_REGULER = 'reguler'
export const TIPE_SLOT_ZOOM_JUMAT = 'zoom_jumat'
export const HARI_JUMAT = 5
export const KODE_KELOMPOK_BAWAAN = 'pegawai'

export const STATUS_BADAL_DIAJUKAN = 'diajukan'
export const STATUS_BADAL_DISETUJUI = 'disetujui'
export const STATUS_BADAL_DITOLAK = 'ditolak'

export const STATUS_TERSEDIA = 'tersedia'
export const STATUS_TIDAK_TERSEDIA = 'tidak_tersedia'
export const STATUS_PENDING = 'pending'

export interface KelompokInfo {
  id: number
  kode: string
  nama: string
  keterangan: string | null
  isActive: boolean
}

export interface SlotInfo {
  id: number
  kode: string
  nama: string
  kelompokId: number | null
  kelompokNama: string | null
  hari: number | null
  jamMulai: string
  jamSelesai: string
  urutan: number
  tipe: string
  isActive: boolean
}

export interface MingguBulan {
  urutan: number
  pekan: number
  mulai: Date
  selesai: Date
  hari: Date[]
}

export interface BarisJadwal {
  id: number
  pegawaiId: number
  pekan: number
  slotId: number
  tanggalEfektif: Date
  tanggalBerakhir: Date | null
  isActive: boolean
}

export function tanggalAwalMinggu(tanggal: Date): Date {
  const hari = tanggal.getUTCDay()
  const mundur = hari === 0 ? 6 : hari - 1
  return new Date(
    Date.UTC(tanggal.getUTCFullYear(), tanggal.getUTCMonth(), tanggal.getUTCDate() - mundur),
  )
}

export function hitungMingguBulan(bulan: string): MingguBulan[] {
  const [tahun, bulanKe] = bulan.split('-').map((x) => Number.parseInt(x, 10))
  if (!Number.isFinite(tahun) || !Number.isFinite(bulanKe)) return []
  const awalBulan = new Date(Date.UTC(tahun, bulanKe - 1, 1))
  const akhirBulan = new Date(Date.UTC(tahun, bulanKe, 0))
  const hasil: MingguBulan[] = []
  let mulai = tanggalAwalMinggu(awalBulan)
  let urutan = 1
  while (mulai.getTime() <= akhirBulan.getTime()) {
    const selesai = new Date(mulai.getTime() + 6 * 86400000)
    const hari: Date[] = []
    for (let d = 0; d < 7; d++) {
      const t = new Date(mulai.getTime() + d * 86400000)
      if (t.getTime() >= awalBulan.getTime() && t.getTime() <= akhirBulan.getTime()) hari.push(t)
    }
    hasil.push({
      urutan,
      pekan: ((urutan - 1) % MAKS_PEKAN) + 1,
      mulai,
      selesai,
      hari,
    })
    urutan += 1
    mulai = new Date(mulai.getTime() + 7 * 86400000)
  }
  return hasil
}

export function tanggalDalamBulan(tanggal: Date, bulan: string): boolean {
  return tanggal.toISOString().slice(0, 7) === bulan
}

export function keFormatTanggal(tanggal: Date): string {
  return tanggal.toISOString().slice(0, 10)
}

export async function ambilKelompokAktif(): Promise<KelompokInfo[]> {
  const baris = await prisma.kelompok.findMany({
    where: { isActive: true },
    orderBy: { id: 'asc' },
  })
  return baris.map((k) => ({
    id: k.id,
    kode: k.kode,
    nama: k.nama,
    keterangan: k.keterangan,
    isActive: k.isActive,
  }))
}

export async function ambilSlotAktif(ops?: { termasukZoom?: boolean }): Promise<SlotInfo[]> {
  const baris = await prisma.slotWaktu.findMany({
    where: { isActive: true },
    include: { kelompok: true },
    orderBy: [{ urutan: 'asc' }, { id: 'asc' }],
  })
  return baris
    .filter((s) => (ops?.termasukZoom === false ? s.tipe !== TIPE_SLOT_ZOOM_JUMAT : true))
    .map((s) => ({
      id: s.id,
      kode: s.kode,
      nama: s.nama,
      kelompokId: s.kelompokId,
      kelompokNama: s.kelompok?.nama ?? null,
      hari: s.hari,
      jamMulai: s.jamMulai,
      jamSelesai: s.jamSelesai,
      urutan: s.urutan,
      tipe: s.tipe,
      isActive: s.isActive,
    }))
}

export function kelompokBawaan(kelompok: KelompokInfo[]): KelompokInfo | null {
  return kelompok.find((k) => k.kode === KODE_KELOMPOK_BAWAAN) ?? kelompok[0] ?? null
}

export function kelompokUntukPegawai(
  pegawai: { kelompokId: number | null },
  kelompok: KelompokInfo[],
): KelompokInfo | null {
  if (pegawai.kelompokId) {
    const cocok = kelompok.find((k) => k.id === pegawai.kelompokId)
    if (cocok) return cocok
  }
  return kelompokBawaan(kelompok)
}

export function jadwalEfektif(
  baris: BarisJadwal[],
  pegawaiId: number,
  pekan: number,
  minggu: { mulai: Date; selesai: Date },
): BarisJadwal | null {
  const mulai = minggu.mulai.getTime()
  const selesai = minggu.selesai.getTime()
  const cocok = baris.filter(
    (b) =>
      b.pegawaiId === pegawaiId &&
      b.pekan === pekan &&
      b.isActive &&
      b.tanggalEfektif.getTime() <= selesai &&
      (b.tanggalBerakhir === null || b.tanggalBerakhir.getTime() >= mulai),
  )
  if (!cocok.length) return null
  return cocok.sort((a, b) => b.tanggalEfektif.getTime() - a.tanggalEfektif.getTime())[0]
}

export function jadwalEfektifSemua(
  baris: BarisJadwal[],
  pegawaiId: number,
  pekan: number,
  minggu: { mulai: Date; selesai: Date },
): BarisJadwal[] {
  const mulai = minggu.mulai.getTime()
  const selesai = minggu.selesai.getTime()
  const perSlot = new Map<number, BarisJadwal>()
  for (const b of baris) {
    if (b.pegawaiId !== pegawaiId || b.pekan !== pekan || !b.isActive) continue
    if (b.tanggalEfektif.getTime() > selesai) continue
    if (b.tanggalBerakhir !== null && b.tanggalBerakhir.getTime() < mulai) continue
    const lama = perSlot.get(b.slotId)
    if (!lama || lama.tanggalEfektif.getTime() < b.tanggalEfektif.getTime()) {
      perSlot.set(b.slotId, b)
    }
  }
  return Array.from(perSlot.values()).sort((a, b) => a.slotId - b.slotId)
}

export function slotRegulerUntukKelompok(slot: SlotInfo[], kelompokId: number | null): SlotInfo[] {
  return slot
    .filter((s) => s.tipe === TIPE_SLOT_REGULER && s.kelompokId === kelompokId)
    .sort((a, b) => a.urutan - b.urutan || a.id - b.id)
}

export function slotZoom(slot: SlotInfo[]): SlotInfo | null {
  return slot.find((s) => s.tipe === TIPE_SLOT_ZOOM_JUMAT) ?? null
}

export interface HasilValidasiPengganti {
  ok: boolean
  pesan: string | null
  ketersediaan: string | null
}

export async function validasiPengganti(params: {
  tanggal: Date
  slotId: number
  pengajarAsliId: number
  pengajarPenggantiId: number
}): Promise<HasilValidasiPengganti> {
  const { tanggal, slotId, pengajarAsliId, pengajarPenggantiId } = params
  if (pengajarPenggantiId === pengajarAsliId) {
    return { ok: false, pesan: 'Pengganti harus orang lain, bukan pengajar yang berhalangan.', ketersediaan: null }
  }

  const ketersediaan = await prisma.ketersediaanPengajar.findUnique({
    where: {
      pegawaiId_tanggal_slotId: { pegawaiId: pengajarPenggantiId, tanggal, slotId },
    },
  })
  if (!ketersediaan) {
    return {
      ok: false,
      pesan: 'Pengganti belum ditandai tersedia pada tanggal dan slot tersebut.',
      ketersediaan: null,
    }
  }
  if (ketersediaan.status === STATUS_TIDAK_TERSEDIA) {
    return {
      ok: false,
      pesan: 'Pengganti tercatat tidak tersedia pada tanggal dan slot tersebut.',
      ketersediaan: ketersediaan.status,
    }
  }
  if (ketersediaan.status !== STATUS_TERSEDIA) {
    return {
      ok: false,
      pesan: 'Ketersediaan pengganti belum dikonfirmasi tersedia.',
      ketersediaan: ketersediaan.status,
    }
  }

  const badalBentrok = await prisma.transaksiBadal.findFirst({
    where: {
      tanggal,
      slotId,
      status: STATUS_BADAL_DISETUJUI,
      OR: [{ pengajarAsliId: pengajarPenggantiId }, { pengajarPenggantiId }],
    },
  })
  if (badalBentrok) {
    return {
      ok: false,
      pesan: 'Pengganti sudah punya tugas badal pada tanggal dan slot tersebut.',
      ketersediaan: ketersediaan.status,
    }
  }

  const jadwalBentrok = await prisma.jadwalPegawai.findFirst({
    where: {
      pegawaiId: pengajarPenggantiId,
      slotId,
      isActive: true,
      tanggalEfektif: { lte: tanggal },
      OR: [{ tanggalBerakhir: null }, { tanggalBerakhir: { gte: tanggal } }],
    },
  })
  if (jadwalBentrok) {
    return {
      ok: false,
      pesan: 'Pengganti sudah punya jadwal pada slot tersebut di tanggal itu.',
      ketersediaan: ketersediaan.status,
    }
  }

  const sesiBentrok = await prisma.sesiKelas.findFirst({
    where: { tanggal, pengajarId: pengajarPenggantiId },
  })
  if (sesiBentrok) {
    return {
      ok: false,
      pesan: 'Pengganti sudah mengampu sesi kelas pada tanggal tersebut.',
      ketersediaan: ketersediaan.status,
    }
  }

  return { ok: true, pesan: null, ketersediaan: ketersediaan.status }
}

export function kodeSlotBaru(nama: string, urutan: number): string {
  const dasar = nama
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return `${dasar || 'slot'}-${urutan}-${Date.now().toString(36).slice(-4)}`
}
