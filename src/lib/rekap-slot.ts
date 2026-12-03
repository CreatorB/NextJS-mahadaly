import prisma from '@/lib/prisma'
import { ambilPengaturanAbsensi } from '@/lib/absensi'
import { adalahHariKerjaTanggal, muatKonteksJadwal } from '@/lib/jadwal'
import {
  STATUS_BADAL_DISETUJUI,
  ambilKelompokAktif,
  ambilSlotAktif,
  hitungMingguBulan,
  jadwalEfektif,
  kelompokUntukPegawai,
  keFormatTanggal,
  slotRegulerUntukKelompok,
  type BarisJadwal,
  type KelompokInfo,
  type MingguBulan,
  type SlotInfo,
} from '@/lib/jadwal-slot'

export interface OpsiRekapSlot {
  bulan: string
  pegawaiId?: number | null
}

export interface CatatanBadal {
  tanggal: string
  namaAsli: string
  namaPengganti: string
  peran: 'asli' | 'pengganti'
}

export interface SelRekap {
  teks: string
  hadir: number
  telat: number
  izin: number
  sakit: number
  cuti: number
  alpa: number
  hariEfektif: number
  badal: CatatanBadal[]
}

export interface BarisRekap {
  pegawaiId: number
  nama: string
  jabatan: string | null
  kelompokId: number | null
  kelompokNama: string
  sel: Record<string, SelRekap>
}

export interface BarisZoom {
  id: number
  tanggal: string
  pekan: number
  jamMulai: string
  jamSelesai: string
  materi: string
  pengajar: string
  prodi: string | null
  kelas: string | null
  status: string
  catatan: string | null
  kehadiran: string
  badal: string | null
}

export interface BarisBadal {
  id: number
  tanggal: string
  slot: string
  jam: string
  pengajarAsli: string
  pengajarPengganti: string
  alasan: string
  status: string
  catatan: string | null
  sesi: string | null
}

export interface RekapSlot {
  bulan: string
  minggu: MingguBulan[]
  kelompok: KelompokInfo[]
  slot: SlotInfo[]
  baris: BarisRekap[]
  zoom: BarisZoom[]
  badal: BarisBadal[]
}

export function kunciSel(pekan: number, slotId: number): string {
  return `${pekan}:${slotId}`
}

function selKosong(): SelRekap {
  return {
    teks: '',
    hadir: 0,
    telat: 0,
    izin: 0,
    sakit: 0,
    cuti: 0,
    alpa: 0,
    hariEfektif: 0,
    badal: [],
  }
}

function teksSel(sel: SelRekap): string {
  if (sel.hariEfektif === 0 && sel.badal.length === 0) return ''
  const bagian: string[] = []
  if (sel.hariEfektif > 0) {
    if (sel.hadir) bagian.push(`${sel.hadir}H`)
    if (sel.telat) bagian.push(`${sel.telat}T`)
    if (sel.izin) bagian.push(`${sel.izin}I`)
    if (sel.sakit) bagian.push(`${sel.sakit}S`)
    if (sel.cuti) bagian.push(`${sel.cuti}C`)
    if (sel.alpa) bagian.push(`${sel.alpa}A`)
    if (!bagian.length) bagian.push('0H')
  }
  let teks = bagian.join(' ')
  for (const b of sel.badal) {
    teks += b.peran === 'asli' ? ` [badal: ${b.namaPengganti}]` : ` [mengganti: ${b.namaAsli}]`
  }
  return teks
}

function jamWib(jam: Date | null): string {
  if (!jam) return '-'
  return new Date(jam.getTime() + 7 * 3600 * 1000).toISOString().slice(11, 16)
}

export async function rekapSlot(opsi: OpsiRekapSlot): Promise<RekapSlot> {
  const bulan = opsi.bulan
  const minggu = hitungMingguBulan(bulan)
  const [kelompok, slot] = await Promise.all([ambilKelompokAktif(), ambilSlotAktif()])

  const awalBulan = new Date(`${bulan}-01T00:00:00.000Z`)
  const akhirBulan = new Date(`${bulan}-01T00:00:00.000Z`)
  akhirBulan.setUTCMonth(akhirBulan.getUTCMonth() + 1)
  akhirBulan.setUTCDate(akhirBulan.getUTCDate() - 1)

  const pengaturan = await ambilPengaturanAbsensi()
  const konteks = await muatKonteksJadwal(pengaturan, { dari: awalBulan, sampai: akhirBulan })

  const pegawai = await prisma.pegawai.findMany({
    where: { isActive: true, ...(opsi.pegawaiId ? { id: opsi.pegawaiId } : {}) },
    orderBy: [{ nama: 'asc' }],
    select: { id: true, nama: true, jabatan: true, kelompokId: true },
  })

  const absensi = await prisma.absensiKerja.findMany({
    where: { tanggal: { gte: awalBulan, lte: akhirBulan } },
    select: { pegawaiId: true, tanggal: true, status: true, jamMasuk: true, jamPulang: true },
  })

  const jadwal = (await prisma.jadwalPegawai.findMany({
    where: { isActive: true, tanggalEfektif: { lte: akhirBulan } },
  })) as BarisJadwal[]

  const badal = await prisma.transaksiBadal.findMany({
    where: { tanggal: { gte: awalBulan, lte: akhirBulan } },
    include: {
      slot: true,
      pengajarAsli: { select: { nama: true } },
      pengajarPengganti: { select: { nama: true } },
      sesi: { select: { materi: true } },
    },
    orderBy: [{ tanggal: 'asc' }, { slotId: 'asc' }],
  })

  const sesi = await prisma.sesiKelas.findMany({
    where: { tanggal: { gte: awalBulan, lte: akhirBulan } },
    include: { pengajar: { select: { nama: true } } },
    orderBy: [{ tanggal: 'asc' }, { jamMulai: 'asc' }],
  })

  const absensiPerPegawai = new Map<number, typeof absensi>()
  for (const a of absensi) {
    const list = absensiPerPegawai.get(a.pegawaiId) ?? []
    list.push(a)
    absensiPerPegawai.set(a.pegawaiId, list)
  }

  const badalDisetujui = badal.filter((b) => b.status === STATUS_BADAL_DISETUJUI)

  const baris: BarisRekap[] = pegawai.map((p) => {
    const kelompokPegawai = kelompokUntukPegawai(p, kelompok)
    const slotPegawai = slotRegulerUntukKelompok(slot, kelompokPegawai?.id ?? null)
    const sel: Record<string, SelRekap> = {}
    const daftarAbsensi = absensiPerPegawai.get(p.id) ?? []

    for (const slotTarget of slotPegawai) {
      for (let pekan = 1; pekan <= 4; pekan++) {
        const mingguPekan = minggu.filter((m) => m.pekan === pekan)
        const selTarget = selKosong()
        sel[kunciSel(pekan, slotTarget.id)] = selTarget

        for (const m of mingguPekan) {
          const jadwalMinggu = jadwalEfektif(jadwal, p.id, pekan, m)
          if (!jadwalMinggu || jadwalMinggu.slotId !== slotTarget.id) continue

          for (const tanggal of m.hari) {
            if (!adalahHariKerjaTanggal(konteks, tanggal)) continue
            selTarget.hariEfektif += 1
            const catatan = daftarAbsensi.find(
              (a) => a.pegawaiId === p.id && a.tanggal.getTime() === tanggal.getTime(),
            )
            if (!catatan) continue
            if (catatan.status === 'hadir') selTarget.hadir += 1
            else if (catatan.status === 'telat') selTarget.telat += 1
            else if (catatan.status === 'izin') selTarget.izin += 1
            else if (catatan.status === 'sakit') selTarget.sakit += 1
            else if (catatan.status === 'cuti') selTarget.cuti += 1
            else if (catatan.status === 'alpa') selTarget.alpa += 1
          }
        }
      }
    }

    return {
      pegawaiId: p.id,
      nama: p.nama,
      jabatan: p.jabatan,
      kelompokId: kelompokPegawai?.id ?? null,
      kelompokNama: kelompokPegawai?.nama ?? '-',
      sel,
    }
  })

  const selPerPegawai = new Map<number, Record<string, SelRekap>>()
  for (const b of baris) selPerPegawai.set(b.pegawaiId, b.sel)

  for (const b of badalDisetujui) {
    const pekanBadal = minggu.find((m) =>
      m.hari.some((h) => h.getTime() === b.tanggal.getTime()),
    )?.pekan
    if (!pekanBadal) continue
    const kunci = kunciSel(pekanBadal, b.slotId)
    const selAsli = selPerPegawai.get(b.pengajarAsliId)?.[kunci]
    const selPengganti = selPerPegawai.get(b.pengajarPenggantiId)?.[kunci]

    if (selAsli) {
      selAsli.badal.push({
        tanggal: keFormatTanggal(b.tanggal),
        namaAsli: b.pengajarAsli.nama,
        namaPengganti: b.pengajarPengganti.nama,
        peran: 'asli',
      })
    }
    if (selPengganti && selPengganti !== selAsli) {
      selPengganti.badal.push({
        tanggal: keFormatTanggal(b.tanggal),
        namaAsli: b.pengajarAsli.nama,
        namaPengganti: b.pengajarPengganti.nama,
        peran: 'pengganti',
      })
      if (!selPengganti.hariEfektif && selAsli) {
        selPengganti.hadir = selAsli.hadir
        selPengganti.telat = selAsli.telat
        selPengganti.izin = selAsli.izin
        selPengganti.sakit = selAsli.sakit
        selPengganti.cuti = selAsli.cuti
        selPengganti.alpa = selAsli.alpa
        selPengganti.hariEfektif = selAsli.hariEfektif
      }
    }
  }

  for (const b of baris) {
    for (const key of Object.keys(b.sel)) b.sel[key].teks = teksSel(b.sel[key])
  }

  const barisZoom: BarisZoom[] = sesi.map((s) => {
    const pekan = minggu.find((m) => m.hari.some((h) => h.getTime() === s.tanggal.getTime()))?.pekan ?? 0
    const catatanAbsensi = s.pengajarId
      ? absensi.find(
          (a) => a.pegawaiId === s.pengajarId && a.tanggal.getTime() === s.tanggal.getTime(),
        )
      : undefined
    const badalSesi = badalDisetujui.find(
      (b) =>
        b.sesiId === s.id ||
        (b.tanggal.getTime() === s.tanggal.getTime() && b.pengajarAsliId === s.pengajarId),
    )
    return {
      id: s.id,
      tanggal: keFormatTanggal(s.tanggal),
      pekan,
      jamMulai: s.jamMulai,
      jamSelesai: s.jamSelesai,
      materi: s.materi,
      pengajar: s.pengajar?.nama ?? '-',
      prodi: s.prodi,
      kelas: s.kelas,
      status: s.status,
      catatan: s.catatan,
      kehadiran: catatanAbsensi
        ? `${catatanAbsensi.status}${catatanAbsensi.jamMasuk ? ' ' + jamWib(catatanAbsensi.jamMasuk) : ''}`
        : 'tidak ada catatan',
      badal: badalSesi ? `${badalSesi.pengajarPengganti.nama} (${badalSesi.alasan})` : null,
    }
  })

  const barisBadal: BarisBadal[] = badal.map((b) => ({
    id: b.id,
    tanggal: keFormatTanggal(b.tanggal),
    slot: b.slot.nama,
    jam: `${b.slot.jamMulai}-${b.slot.jamSelesai}`,
    pengajarAsli: b.pengajarAsli.nama,
    pengajarPengganti: b.pengajarPengganti.nama,
    alasan: b.alasan,
    status: b.status,
    catatan: b.catatan,
    sesi: b.sesi?.materi ?? null,
  }))

  return { bulan, minggu, kelompok, slot, baris, zoom: barisZoom, badal: barisBadal }
}

export function headerRekap(
  slot: SlotInfo[],
  kelompokId: number | null,
): { mingguHeader: string[]; jamHeader: string[]; slotIds: number[] } {
  const slotPemilik = slotRegulerUntukKelompok(slot, kelompokId)
  const slotIds = slotPemilik.map((s) => s.id)
  const mingguHeader: string[] = []
  const jamHeader: string[] = []
  for (let pekan = 1; pekan <= 4; pekan++) {
    for (const s of slotPemilik) {
      mingguHeader.push(`Pekan ${pekan}`)
      jamHeader.push(`${s.nama} (${s.jamMulai}-${s.jamSelesai})`)
    }
  }
  return { mingguHeader, jamHeader, slotIds }
}

export function barisRekapKeSheet(
  baris: BarisRekap[],
  slot: SlotInfo[],
  kelompokId: number | null,
): { no: number; nama: string; jabatan: string; nilai: string[] }[] {
  const { slotIds } = headerRekap(slot, kelompokId)
  return baris.map((b, i) => {
    const kolom: string[] = []
    for (let pekan = 1; pekan <= 4; pekan++) {
      for (const slotId of slotIds) {
        kolom.push(b.sel[kunciSel(pekan, slotId)]?.teks ?? '')
      }
    }
    return { no: i + 1, nama: b.nama, jabatan: b.jabatan ?? '-', nilai: kolom }
  })
}
