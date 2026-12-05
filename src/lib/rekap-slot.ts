import prisma from '@/lib/prisma'
import { ambilPengaturanAbsensi, jamKeMenit } from '@/lib/absensi'
import { adalahHariKerjaTanggal, muatKonteksJadwal } from '@/lib/jadwal'
import { menitWib } from '@/lib/wib'
import {
  STATUS_BADAL_DISETUJUI,
  ambilKelompokAktif,
  ambilSlotAktif,
  hitungMingguBulan,
  jadwalEfektifSemua,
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
  isZoom: boolean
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
  for (const b of sel.badal) {
    bagian.push(b.peran === 'asli' ? `[badal: ${b.namaPengganti}]` : `[mengganti: ${b.namaAsli}]`)
  }
  return bagian.join(' ')
}

interface CatatanSel {
  tanggalMs: number
  status: string
}

function kunciCatatan(pegawaiId: number, pekan: number, slotId: number): string {
  return `${pegawaiId}:${pekan}:${slotId}`
}

function tentukanSlotCatatan(
  catatan: { jamMasuk: Date | null; jamPulang: Date | null },
  slotMinggu: SlotInfo[],
): SlotInfo[] {
  if (!slotMinggu.length) return []
  if (!catatan.jamMasuk) return [slotMinggu[0]]

  let mulai = menitWib(catatan.jamMasuk)
  let selesai = catatan.jamPulang ? menitWib(catatan.jamPulang) : mulai
  if (selesai < mulai) [mulai, selesai] = [selesai, mulai]

  const cakupan = slotMinggu.filter((s) => {
    const slotMulai = jamKeMenit(s.jamMulai)
    const slotSelesai = jamKeMenit(s.jamSelesai)
    return mulai <= slotSelesai && selesai >= slotMulai
  })
  return cakupan.length ? cakupan : [slotMinggu[0]]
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
    include: { pengajar: { select: { nama: true } }, slot: { select: { tipe: true } } },
    orderBy: [{ tanggal: 'asc' }, { jamMulai: 'asc' }],
  })

  const absensiPerPegawai = new Map<number, typeof absensi>()
  for (const a of absensi) {
    const list = absensiPerPegawai.get(a.pegawaiId) ?? []
    list.push(a)
    absensiPerPegawai.set(a.pegawaiId, list)
  }

  const badalDisetujui = badal.filter((b) => b.status === STATUS_BADAL_DISETUJUI)
  const catatanSel = new Map<string, CatatanSel[]>()

  const baris: BarisRekap[] = pegawai.map((p) => {
    const kelompokPegawai = kelompokUntukPegawai(p, kelompok)
    const sel: Record<string, SelRekap> = {}
    const daftarAbsensi = absensiPerPegawai.get(p.id) ?? []

    for (let pekan = 1; pekan <= 4; pekan++) {
      const mingguPekan = minggu.filter((m) => m.pekan === pekan)
      const slotDitugaskan = new Map<number, SlotInfo>()
      for (const m of mingguPekan) {
        for (const j of jadwalEfektifSemua(jadwal, p.id, pekan, m)) {
          const info = slot.find((s) => s.id === j.slotId)
          if (info && info.tipe === 'reguler' && info.kelompokId === kelompokPegawai?.id) {
            slotDitugaskan.set(info.id, info)
          }
        }
      }

      for (const slotTarget of slotDitugaskan.values()) {
        sel[kunciSel(pekan, slotTarget.id)] = selKosong()
      }

      for (const m of mingguPekan) {
        const assigned = jadwalEfektifSemua(jadwal, p.id, pekan, m)
        const slotMinggu = assigned
          .map((j) => slot.find((s) => s.id === j.slotId))
          .filter((s): s is SlotInfo => !!s && s.tipe === 'reguler' && s.kelompokId === kelompokPegawai?.id)
          .sort((a, b) => jamKeMenit(a.jamMulai) - jamKeMenit(b.jamMulai) || a.id - b.id)
        if (!slotMinggu.length) continue

        const hariKerja = m.hari.filter((t) => adalahHariKerjaTanggal(konteks, t))
        const catatanMinggu = daftarAbsensi.filter(
          (a) => a.pegawaiId === p.id && m.hari.some((h) => h.getTime() === a.tanggal.getTime()),
        )

        for (const slotInfo of slotMinggu) {
          const selTarget = sel[kunciSel(pekan, slotInfo.id)]
          if (!selTarget) continue
          selTarget.hariEfektif += hariKerja.length
        }

        for (const catatan of catatanMinggu) {
          for (const slotTujuan of tentukanSlotCatatan(catatan, slotMinggu)) {
            const selTarget = sel[kunciSel(pekan, slotTujuan.id)]
            if (!selTarget) continue
            const key = kunciCatatan(p.id, pekan, slotTujuan.id)
            const list = catatanSel.get(key) ?? []
            list.push({ tanggalMs: catatan.tanggal.getTime(), status: catatan.status })
            catatanSel.set(key, list)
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
    const selPenggantiRow = selPerPegawai.get(b.pengajarPenggantiId)
    let selPengganti: SelRekap | undefined
    if (selPenggantiRow) {
      selPengganti = selPenggantiRow[kunci]
      if (!selPengganti) {
        selPengganti = selKosong()
        selPenggantiRow[kunci] = selPengganti
      }
    }

    const keyAsli = kunciCatatan(b.pengajarAsliId, pekanBadal, b.slotId)
    const keyPengganti = kunciCatatan(b.pengajarPenggantiId, pekanBadal, b.slotId)
    const listAsli = catatanSel.get(keyAsli) ?? []
    const listPengganti = catatanSel.get(keyPengganti) ?? []

    const sudahDihitung = listPengganti.some((c) => c.tanggalMs === b.tanggal.getTime())
    if (!sudahDihitung) {
      const idx = listAsli.findIndex((c) => c.tanggalMs === b.tanggal.getTime())
      if (idx >= 0 && (listAsli[idx].status === 'hadir' || listAsli[idx].status === 'telat')) {
        listPengganti.push(listAsli.splice(idx, 1)[0])
        catatanSel.set(keyAsli, listAsli)
      } else {
        listPengganti.push({ tanggalMs: b.tanggal.getTime(), status: 'hadir' })
      }
      catatanSel.set(keyPengganti, listPengganti)
      if (selPengganti) selPengganti.hariEfektif += 1
      if (selAsli) selAsli.hariEfektif = Math.max(0, selAsli.hariEfektif - 1)
    }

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
    }
  }

  for (const [key, list] of catatanSel) {
    const [idStr, pekanStr, slotIdStr] = key.split(':')
    const selTarget = selPerPegawai.get(Number(idStr))?.[`${pekanStr}:${slotIdStr}`]
    if (!selTarget) continue
    for (const c of list) {
      if (c.status === 'hadir') selTarget.hadir += 1
      else if (c.status === 'telat') selTarget.telat += 1
      else if (c.status === 'izin') selTarget.izin += 1
      else if (c.status === 'sakit') selTarget.sakit += 1
      else if (c.status === 'cuti') selTarget.cuti += 1
      else if (c.status === 'alpa') selTarget.alpa += 1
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
      isZoom: s.slot?.tipe === 'zoom_jumat' || (s.jamMulai === '20:00' && s.jamSelesai === '21:15'),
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
