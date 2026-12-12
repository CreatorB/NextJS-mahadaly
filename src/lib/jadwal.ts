/**
 * Jadwal kerja: shift, jadwal mingguan per pegawai, jadwal slot per pekan, dan hari libur.
 *
 * Urutan berlaku jam kerja efektif untuk seorang pegawai pada tanggal tertentu:
 *   1. Jam manual pegawai (jam_masuk / jam_pulang di tabel `pegawai`).
 *   2. Shift dari jadwal mingguan pegawai (tabel `jadwal_shift`).
 *   3. Slot waktu yang ditugaskan pada pekan tersebut (jadwal_pegawai + slot_waktu).
 *   4. Shift default (pengaturan absensi).
 *   5. Jam kerja global (pengaturan absensi).
 */

import prisma from '@/lib/prisma'
import type { PengaturanAbsensi } from '@/lib/absensi'
import { indexHari, jamKeMenit } from '@/lib/absensi'
import { daftarTanggalPeriode } from '@/lib/libur'
import {
  TIPE_SLOT_REGULER,
  hitungMingguBulan,
  jadwalEfektifSemua,
  kelompokUntukPegawai,
  type BarisJadwal,
  type KelompokInfo,
  type SlotInfo,
} from '@/lib/jadwal-slot'

export interface ShiftInfo {
  id: number
  nama: string
  jamMasuk: string
  jamPulang: string
  toleransiMenit: number
  jamIstirahatMulai: string | null
  jamIstirahatSelesai: string | null
}

export interface PegawaiJadwal {
  id: number
  jamMasuk: string | null
  jamPulang: string | null
  toleransiMenit: number | null
  kelompokId: number | null
}

export interface JamKerjaEfektif {
  jamMasuk: string
  jamPulang: string
  toleransiMenit: number
  jamIstirahatMulai: string | null
  jamIstirahatSelesai: string | null
  sumber: 'manual' | 'shift' | 'jadwal' | 'global'
  namaShift: string | null
}

export interface KonteksJadwal {
  pengaturan: PengaturanAbsensi
  shiftDefault: ShiftInfo | null
  shiftById: Map<number, ShiftInfo>
  /** pegawaiId -> (hari -> shiftId) */
  jadwalByPegawai: Map<number, Map<number, number>>
  /** timestamp tanggal (UTC tengah malam) -> nama hari libur */
  hariLibur: Map<number, string>
  kelompok: KelompokInfo[]
  slotById: Map<number, SlotInfo>
  jadwalSlot: BarisJadwal[]
  /** Cache slot per (pegawai, pekan, awal minggu, hari). */
  slotCache: Map<string, SlotInfo[]>
}

function keShiftInfo(s: {
  id: number
  nama: string
  jamMasuk: string
  jamPulang: string
  toleransiMenit: number
  jamIstirahatMulai: string | null
  jamIstirahatSelesai: string | null
}): ShiftInfo {
  return {
    id: s.id,
    nama: s.nama,
    jamMasuk: s.jamMasuk,
    jamPulang: s.jamPulang,
    toleransiMenit: s.toleransiMenit,
    jamIstirahatMulai: s.jamIstirahatMulai,
    jamIstirahatSelesai: s.jamIstirahatSelesai,
  }
}

/**
 * Muat seluruh data jadwal (shift, jadwal pegawai, slot per pekan, hari libur)
 * untuk satu periode. Dipanggil sekali per permintaan rekap agar tidak query berulang.
 */
export async function muatKonteksJadwal(
  pengaturan: PengaturanAbsensi,
  opsi?: { dari?: Date; sampai?: Date },
): Promise<KonteksJadwal> {
  const [shifts, jadwals, liburs, kelompok, slotWaktu, jadwalSlot] = await Promise.all([
    prisma.shift.findMany({ where: { isActive: true }, orderBy: { nama: 'asc' } }),
    prisma.jadwalShift.findMany(),
    prisma.hariLibur.findMany({
      where: {
        ...(opsi?.sampai ? { tanggalMulai: { lte: opsi.sampai } } : {}),
        ...(opsi?.dari ? { tanggalSelesai: { gte: opsi.dari } } : {}),
      },
    }),
    prisma.kelompok.findMany({ where: { isActive: true }, orderBy: { id: 'asc' } }),
    prisma.slotWaktu.findMany({
      where: { isActive: true },
      orderBy: [{ urutan: 'asc' }, { id: 'asc' }],
    }),
    prisma.jadwalPegawai.findMany({
      where: {
        isActive: true,
        ...(opsi?.sampai ? { tanggalEfektif: { lte: opsi.sampai } } : {}),
        ...(opsi?.dari
          ? { OR: [{ tanggalBerakhir: null }, { tanggalBerakhir: { gte: opsi.dari } }] }
          : {}),
      },
    }),
  ])

  const shiftById = new Map<number, ShiftInfo>()
  for (const s of shifts) shiftById.set(s.id, keShiftInfo(s))

  const jadwalByPegawai = new Map<number, Map<number, number>>()
  for (const j of jadwals) {
    let perHari = jadwalByPegawai.get(j.pegawaiId)
    if (!perHari) {
      perHari = new Map<number, number>()
      jadwalByPegawai.set(j.pegawaiId, perHari)
    }
    perHari.set(j.hari, j.shiftId)
  }

  const hariLibur = new Map<number, string>()
  for (const l of liburs) {
    for (const t of daftarTanggalPeriode(l.tanggalMulai, l.tanggalSelesai)) {
      hariLibur.set(t.getTime(), l.nama)
    }
  }

  const shiftDefault = pengaturan.defaultShiftId
    ? (shiftById.get(pengaturan.defaultShiftId) ?? null)
    : null

  const slotById = new Map<number, SlotInfo>()
  for (const s of slotWaktu) {
    slotById.set(s.id, {
      id: s.id,
      kode: s.kode,
      nama: s.nama,
      kelompokId: s.kelompokId,
      kelompokNama: null,
      hari: s.hari,
      jamMulai: s.jamMulai,
      jamSelesai: s.jamSelesai,
      urutan: s.urutan,
      tipe: s.tipe,
      isActive: s.isActive,
    })
  }

  const daftarKelompok: KelompokInfo[] = kelompok.map((k) => ({
    id: k.id,
    kode: k.kode,
    nama: k.nama,
    keterangan: k.keterangan,
    isActive: k.isActive,
  }))

  return {
    pengaturan,
    shiftDefault,
    shiftById,
    jadwalByPegawai,
    hariLibur,
    kelompok: daftarKelompok,
    slotById,
    jadwalSlot: jadwalSlot as BarisJadwal[],
    slotCache: new Map<string, SlotInfo[]>(),
  }
}

/**
 * Slot waktu yang ditugaskan ke pegawai pada tanggal tertentu.
 *
 * Pekan dihitung sama seperti rekap per jam: minggu berjalan mulai Senin, dan
 * minggu ke-5 dipetakan ke Pekan 1. Baris jadwal hanya berlaku bila rentang
 * efektifnya beririsan dengan minggu tersebut.
 *
 * Hari libur dikosongkan supaya sesi libur tidak tampil sebagai jadwal normal.
 */
export function slotUntukTanggal(
  konteks: KonteksJadwal,
  pegawai: PegawaiJadwal,
  tanggal: Date,
): SlotInfo[] {
  if (konteks.hariLibur.has(tanggal.getTime())) return []
  return hitungSlotTanggal(konteks, pegawai, tanggal)
}

/**
 * Slot kerja untuk perhitungan jam kerja efektif. Berbeda dengan
 * `slotUntukTanggal`, slot pada hari libur tetap dipakai supaya aturan hitung
 * telat dan hadir tidak berubah.
 */
function hitungSlotTanggal(
  konteks: KonteksJadwal,
  pegawai: PegawaiJadwal,
  tanggal: Date,
): SlotInfo[] {
  const bulan = `${tanggal.getUTCFullYear()}-${String(tanggal.getUTCMonth() + 1).padStart(2, '0')}`
  const minggu = hitungMingguBulan(bulan).find((m) =>
    m.hari.some((h) => h.getTime() === tanggal.getTime()),
  )
  if (!minggu) return []

  const kunci = `${pegawai.id}|${minggu.pekan}|${minggu.mulai.getTime()}|${indexHari(tanggal)}`
  const tersimpan = konteks.slotCache.get(kunci)
  if (tersimpan) return tersimpan

  const kelompok = kelompokUntukPegawai(pegawai, konteks.kelompok)
  const hari = indexHari(tanggal)
  const baris = jadwalEfektifSemua(konteks.jadwalSlot, pegawai.id, minggu.pekan, minggu)
  const slot = baris
    .map((b) => konteks.slotById.get(b.slotId))
    .filter(
      (s): s is SlotInfo =>
        !!s &&
        s.tipe === TIPE_SLOT_REGULER &&
        s.kelompokId === kelompok?.id &&
        (s.hari === null || s.hari === hari),
    )
    .sort((a, b) => jamKeMenit(a.jamMulai) - jamKeMenit(b.jamMulai) || a.id - b.id)

  konteks.slotCache.set(kunci, slot)
  return slot
}

/**
 * Jam kerja efektif seorang pegawai pada tanggal tertentu.
 */
export function jamKerjaUntuk(
  konteks: KonteksJadwal,
  pegawai: PegawaiJadwal,
  tanggal: Date,
): JamKerjaEfektif {
  // Shift dari jadwal mingguan pegawai, lalu slot per pekan, lalu shift default.
  const hari = indexHari(tanggal)
  const shiftId = konteks.jadwalByPegawai.get(pegawai.id)?.get(hari)
  const shift = shiftId ? konteks.shiftById.get(shiftId) : undefined
  const slot = shift ? [] : hitungSlotTanggal(konteks, pegawai, tanggal)

  const slotTerakhir = slot.reduce<SlotInfo | null>(
    (terakhir, s) =>
      !terakhir || jamKeMenit(s.jamSelesai) > jamKeMenit(terakhir.jamSelesai) ? s : terakhir,
    null,
  )

  const jamMasukDasar = shift
    ? shift.jamMasuk
    : slot.length
      ? slot[0].jamMulai
      : (konteks.shiftDefault?.jamMasuk ?? null)
  const jamPulangDasar = shift
    ? shift.jamPulang
    : slotTerakhir
      ? slotTerakhir.jamSelesai
      : (konteks.shiftDefault?.jamPulang ?? null)
  const toleransiDasar = shift
    ? shift.toleransiMenit
    : slot.length
      ? (konteks.shiftDefault?.toleransiMenit ?? konteks.pengaturan.toleransiMenit)
      : (konteks.shiftDefault?.toleransiMenit ?? null)
  const jamIstirahatMulai =
    shift?.jamIstirahatMulai ?? konteks.shiftDefault?.jamIstirahatMulai ?? null
  const jamIstirahatSelesai =
    shift?.jamIstirahatSelesai ?? konteks.shiftDefault?.jamIstirahatSelesai ?? null

  // Jam manual pegawai menang per field; field yang kosong diambil dari shift/slot/global.
  const jamMasuk = pegawai.jamMasuk ?? jamMasukDasar ?? konteks.pengaturan.jamMasuk
  const jamPulang = pegawai.jamPulang ?? jamPulangDasar ?? konteks.pengaturan.jamPulang
  const toleransiMenit =
    pegawai.toleransiMenit ?? toleransiDasar ?? konteks.pengaturan.toleransiMenit
  const adaJamManual =
    Boolean(pegawai.jamMasuk) || Boolean(pegawai.jamPulang) || pegawai.toleransiMenit != null

  const sumber: JamKerjaEfektif['sumber'] = adaJamManual
    ? 'manual'
    : shift
      ? 'shift'
      : slot.length
        ? 'jadwal'
        : konteks.shiftDefault
          ? 'shift'
          : 'global'

  return {
    jamMasuk,
    jamPulang,
    toleransiMenit,
    jamIstirahatMulai,
    jamIstirahatSelesai,
    sumber,
    namaShift: adaJamManual
      ? 'Jam manual'
      : shift
        ? shift.nama
        : slot.length
          ? slot.map((s) => s.nama).join(', ')
          : (konteks.shiftDefault?.nama ?? null),
  }
}

/** Apakah tanggal tersebut hari kerja (bukan libur dan bukan di luar hari kerja). */
export function adalahHariKerjaTanggal(
  konteks: KonteksJadwal,
  tanggal: Date,
): boolean {
  if (konteks.hariLibur.has(tanggal.getTime())) return false
  return konteks.pengaturan.hariKerja.includes(indexHari(tanggal))
}

/** Nama hari libur pada tanggal tersebut (kalau ada). */
export function namaHariLibur(konteks: KonteksJadwal, tanggal: Date): string | null {
  return konteks.hariLibur.get(tanggal.getTime()) ?? null
}
