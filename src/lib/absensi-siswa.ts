import prisma from '@/lib/prisma'
import { tanggalHariIniWib } from '@/lib/wib'
import { daftarTanggalPeriode } from '@/lib/libur'

export type SumberSiswa = 'santri' | 'kias'

export const STATUS_SISWA = ['hadir', 'izin', 'sakit', 'alpa', 'belum'] as const
export type StatusSiswa = (typeof STATUS_SISWA)[number]

export const STATUS_SISWA_BUKAN_ABSEN: StatusSiswa[] = ['izin', 'sakit', 'alpa', 'belum']

export const LABEL_STATUS_SISWA: Record<string, string> = {
  hadir: 'Hadir',
  izin: 'Izin',
  sakit: 'Sakit',
  alpa: 'Alpa',
  belum: 'Belum absen',
  libur: 'Kelas tidak dilaksanakan',
}

export const LABEL_METODE_SISWA: Record<string, string> = {
  manual: 'Manual',
  qr: 'QR',
  web: 'Web',
  import: 'Impor',
}

export interface SiswaRef {
  sumber: SumberSiswa
  id: number
}

export interface SiswaInfo {
  sumber: SumberSiswa
  id: number
  nama: string
  nis: string
  kelasId: number | null
  kelasNama: string | null
  sudahDiKelas: boolean
}

export interface RosterSesi {
  sesiId: number
  tanggal: string
  jamMulai: string
  jamSelesai: string
  materi: string
  statusSesi: string
  kelasId: number | null
  kelasNama: string | null
  pengajarId: number | null
  pengajarNama: string | null
  libur: boolean
  catatan: string | null
  siswa: Array<{
    rosterId: number
    sumber: SumberSiswa
    siswaId: number
    nama: string
    nis: string
    status: StatusSiswa
    metode: string | null
    keterangan: string | null
    jamMasuk: string | null
    dicatatOleh: string | null
  }>
}

export interface RekapSesi {
  sesiId: number
  tanggal: string
  jamMulai: string
  jamSelesai: string
  materi: string
  pengajarNama: string | null
  kelasId: number | null
  kelasNama: string | null
  statusSesi: string
  libur: boolean
  labelSesi: string
  total: number
  hadir: number
  izin: number
  sakit: number
  alpa: number
  belum: number
}

export interface RekapSiswa {
  sumber: SumberSiswa
  siswaId: number
  nama: string
  nis: string
  kelasId: number | null
  kelasNama: string | null
  total: number
  hadir: number
  izin: number
  sakit: number
  alpa: number
  belum: number
  persenHadir: number
}

export interface RingkasanRekap {
  total: number
  hadir: number
  izin: number
  sakit: number
  alpa: number
  belum: number
  persenHadir: number
}

export interface HasilRekap {
  dari: Date
  sampai: Date
  sesi: RekapSesi[]
  siswa: RekapSiswa[]
  ringkasan: RingkasanRekap
}

export function parseTanggalSiswa(v: string | undefined | null): Date | null {
  if (!v) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v).trim())
  if (!m) return null
  const tahun = Number(m[1])
  const bulan = Number(m[2])
  const hari = Number(m[3])
  if (bulan < 1 || bulan > 12 || hari < 1 || hari > 31) return null
  const d = new Date(Date.UTC(tahun, bulan - 1, hari))
  if (Number.isNaN(d.getTime())) return null
  if (d.getUTCFullYear() !== tahun || d.getUTCMonth() !== bulan - 1 || d.getUTCDate() !== hari) {
    return null
  }
  return d
}

export function rentangBulanSiswa(bulan: string | undefined | null): { dari: Date; sampai: Date } {
  const m = /^(\d{4})-(\d{2})$/.exec(String(bulan ?? '').trim())
  if (m) {
    const tahun = Number(m[1])
    const bulanIdx = Number(m[2]) - 1
    return {
      dari: new Date(Date.UTC(tahun, bulanIdx, 1)),
      sampai: new Date(Date.UTC(tahun, bulanIdx + 1, 0)),
    }
  }
  const hariIni = tanggalHariIniWib()
  return {
    dari: new Date(Date.UTC(hariIni.getUTCFullYear(), hariIni.getUTCMonth(), 1)),
    sampai: new Date(Date.UTC(hariIni.getUTCFullYear(), hariIni.getUTCMonth() + 1, 0)),
  }
}

export function tanggalTeks(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function normalisasiStatusSiswa(v: unknown): StatusSiswa | null {
  const s = String(v ?? '').trim().toLowerCase()
  return (STATUS_SISWA as readonly string[]).includes(s) ? (s as StatusSiswa) : null
}

export function sumberDariRef(v: unknown): SumberSiswa | null {
  const s = String(v ?? '').trim().toLowerCase()
  if (s === 'santri' || s === 'hki') return 'santri'
  if (s === 'kias') return 'kias'
  return null
}

export const MINIMAL_KARAKTER_CARI = 2

export interface FilterCari {
  OR: Array<Record<string, { contains: string }>>
}

export function filterCariSantri(q: string): FilterCari {
  return {
    OR: [
      { nama: { contains: q } },
      { kodeRegistrasi: { contains: q } },
      { nik: { contains: q } },
    ],
  }
}

export function filterCariKias(q: string): FilterCari {
  return {
    OR: [
      { nama: { contains: q } },
      { kodeRegistrasi: { contains: q } },
      { nisn: { contains: q } },
      { noInduk: { contains: q } },
      { nik: { contains: q } },
    ],
  }
}

export interface AnggotaRoster {
  sumber: SumberSiswa
  siswaId: number
}

export interface GagalAnggotaRoster {
  sumber: string
  id: number
  alasan: string
}

export interface HasilSusunRoster {
  baru: AnggotaRoster[]
  gagal: GagalAnggotaRoster[]
}

export function susunAnggotaRoster(params: {
  mentah: Array<{ sumber?: unknown; id?: unknown }>
  sudahSantri: Set<number>
  sudahKias: Set<number>
  dikenalSantri: Set<number>
  dikenalKias: Set<number>
}): HasilSusunRoster {
  const baru: AnggotaRoster[] = []
  const gagal: GagalAnggotaRoster[] = []
  const dilihat = new Set<string>()

  for (const a of params.mentah) {
    const sumber = sumberDariRef(a.sumber)
    const siswaId = Number(a.id)
    if (!sumber) {
      gagal.push({
        sumber: String(a.sumber ?? ''),
        id: siswaId,
        alasan: 'Jenis siswa tidak dikenal.',
      })
      continue
    }
    if (!Number.isFinite(siswaId) || siswaId <= 0) {
      gagal.push({ sumber, id: siswaId, alasan: 'ID Santri tidak valid.' })
      continue
    }
    const kunci = `${sumber}:${siswaId}`
    if (dilihat.has(kunci)) {
      gagal.push({ sumber, id: siswaId, alasan: 'Siswa yang sama dipilih lebih dari sekali.' })
      continue
    }
    dilihat.add(kunci)

    if (sumber === 'santri') {
      if (!params.dikenalSantri.has(siswaId)) {
        gagal.push({
          sumber,
          id: siswaId,
          alasan: 'Data Santri tidak ditemukan di database.',
        })
        continue
      }
      if (params.sudahSantri.has(siswaId)) {
        gagal.push({ sumber, id: siswaId, alasan: 'Sudah ada di roster kelas ini.' })
        continue
      }
      baru.push({ sumber, siswaId })
    } else {
      if (!params.dikenalKias.has(siswaId)) {
        gagal.push({
          sumber,
          id: siswaId,
          alasan: 'Data KiasSantri tidak ditemukan di database.',
        })
        continue
      }
      if (params.sudahKias.has(siswaId)) {
        gagal.push({ sumber, id: siswaId, alasan: 'Sudah ada di roster kelas ini.' })
        continue
      }
      baru.push({ sumber, siswaId })
    }
  }

  return { baru, gagal }
}

export interface SesiRingkas {
  sesiId: number
  tanggal: Date
  jamMulai: string
  jamSelesai: string
  materi: string
  pengajarNama: string | null
  kelasId: number | null
  kelasNama: string | null
  statusSesi: string
}

export interface AbsensiRingkas {
  siswaId: number | null
  kiasSantriId: number | null
  status: string
}

export function normalisasiJenisImpor(v: string): SumberSiswa | null {
  const s = String(v ?? '').trim().toLowerCase()
  if (!s) return null
  if (s.startsWith('kias')) return 'kias'
  if (s.startsWith('santri') || s.startsWith('hki') || s.startsWith('mais')) return 'santri'
  return null
}

export interface KolomImpor {
  idxNama: number
  idxNis: number
  idxJenis: number
}

const HEADER_NAMA = ['nama', 'nama Santri', 'nama santri', 'nama peserta']
const HEADER_NIS = ['nis', 'nisn', 'no induk', 'no. induk', 'no_induk', 'kode registrasi', 'kode Registrasi']
const HEADER_JENIS = ['jenis', 'sistem', 'program', 'sumber']

export function cariKolomImpor(header: string[]): KolomImpor {
  const lower = header.map((h) => String(h ?? '').toLowerCase().trim())
  return {
    idxNama: lower.findIndex((l) => HEADER_NAMA.includes(l)),
    idxNis: lower.findIndex(
      (l) => HEADER_NIS.includes(l) || HEADER_NIS.some((a) => l.includes(a)),
    ),
    idxJenis: lower.findIndex(
      (l) => HEADER_JENIS.includes(l) || HEADER_JENIS.some((a) => l.includes(a)),
    ),
  }
}

export type KeputusanImpor =
  | { ok: true; sumber: SumberSiswa; siswaId: number }
  | { ok: false; alasan: string }

export function evaluasiBarisImpor(params: {
  nama: string
  nis: string
  jenisTeks: string
  kandidat: { sumber: SumberSiswa; id: number } | null
  sudahProses: Set<string>
  sudahSantri: Set<number>
  sudahKias: Set<number>
}): KeputusanImpor {
  const jenis = normalisasiJenisImpor(params.jenisTeks)
  if (params.jenisTeks && !jenis) {
    return {
      ok: false,
      alasan: `Jenis "${params.jenisTeks}" tidak dikenali (isi HKI atau KIAS).`,
    }
  }

  if (!params.kandidat) {
    return {
      ok: false,
      alasan: params.nis
        ? `Santri dengan NIS "${params.nis}" / nama "${params.nama}" tidak ditemukan di database.`
        : `Santri dengan nama "${params.nama}" tidak ditemukan di database.`,
    }
  }

  const { sumber, id } = params.kandidat
  const kunci = `${sumber}:${id}`
  if (params.sudahProses.has(kunci)) {
    return { ok: false, alasan: 'Siswa yang sama sudah muncul di baris sebelumnya.' }
  }

  if (sumber === 'santri') {
    if (params.sudahSantri.has(id)) return { ok: false, alasan: 'Sudah ada di roster kelas ini.' }
  } else if (params.sudahKias.has(id)) {
    return { ok: false, alasan: 'Sudah ada di roster kelas ini.' }
  }

  return { ok: true, sumber, siswaId: id }
}

export function hitungSesiRekap(params: {
  sesi: SesiRingkas
  roster: Array<{ sumber: SumberSiswa; siswaId: number; nama: string; nis: string }>
  absensi: AbsensiRingkas[]
  libur: boolean
}): HasilHitungSesiRekap {
  const peta = new Map<string, string>()
  for (const a of params.absensi) {
    const kunci = a.siswaId ? `santri:${a.siswaId}` : `kias:${a.kiasSantriId}`
    peta.set(kunci, a.status)
  }

  const hitung = { hadir: 0, izin: 0, sakit: 0, alpa: 0, belum: 0 }
  const perSiswa = new Map<string, RekapSiswa>()

  for (const r of params.roster) {
    const status = normalisasiStatusSiswa(peta.get(`${r.sumber}:${r.siswaId}`)) ?? 'belum'
    const kunci = `${r.sumber}:${r.siswaId}`
    let row = perSiswa.get(kunci)
    if (!row) {
      row = {
        sumber: r.sumber,
        siswaId: r.siswaId,
        nama: r.nama,
        nis: r.nis,
        kelasId: params.sesi.kelasId,
        kelasNama: params.sesi.kelasNama,
        total: 0,
        hadir: 0,
        izin: 0,
        sakit: 0,
        alpa: 0,
        belum: 0,
        persenHadir: 0,
      }
      perSiswa.set(kunci, row)
    }
    if (params.libur) continue
    row.total += 1
    row[status] += 1
    hitung[status] += 1
  }

  const rekap: RekapSesi = {
    sesiId: params.sesi.sesiId,
    tanggal: tanggalTeks(params.sesi.tanggal),
    jamMulai: params.sesi.jamMulai,
    jamSelesai: params.sesi.jamSelesai,
    materi: params.sesi.materi,
    pengajarNama: params.sesi.pengajarNama,
    kelasId: params.sesi.kelasId,
    kelasNama: params.sesi.kelasNama,
    statusSesi: params.sesi.statusSesi,
    libur: params.libur,
    labelSesi: params.libur ? 'Kelas tidak dilaksanakan' : params.sesi.materi,
    total: params.roster.length,
    ...hitung,
  }

  return { rekap, perSiswa }
}

export type HasilHitungSesiRekap = {
  rekap: RekapSesi
  perSiswa: Map<string, RekapSiswa>
}

export function persenHadirSiswa(total: number, hadir: number): number {
  return total > 0 ? Math.round((hadir / total) * 100) : 0
}

export function gabungRekapSiswa(
  perSiswa: Map<string, RekapSiswa>,
  perSesi: Map<string, RekapSiswa>,
): void {
  for (const [kunci, row] of perSesi) {
    const lama = perSiswa.get(kunci)
    if (!lama) {
      perSiswa.set(kunci, { ...row })
      continue
    }
    lama.total += row.total
    lama.hadir += row.hadir
    lama.izin += row.izin
    lama.sakit += row.sakit
    lama.alpa += row.alpa
    lama.belum += row.belum
  }
}

export function hitungRingkasanRekap(siswa: RekapSiswa[]): RingkasanRekap {
  const ringkasan = siswa.reduce<RingkasanRekap>(
    (acc, r) => ({
      total: acc.total + r.total,
      hadir: acc.hadir + r.hadir,
      izin: acc.izin + r.izin,
      sakit: acc.sakit + r.sakit,
      alpa: acc.alpa + r.alpa,
      belum: acc.belum + r.belum,
      persenHadir: 0,
    }),
    { total: 0, hadir: 0, izin: 0, sakit: 0, alpa: 0, belum: 0, persenHadir: 0 },
  )
  ringkasan.persenHadir = persenHadirSiswa(ringkasan.total, ringkasan.hadir)
  return ringkasan
}

export async function muatTanggalLibur(dari: Date, sampai: Date): Promise<Map<number, string>> {
  const liburs = await prisma.hariLibur.findMany({
    where: { tanggalMulai: { lte: sampai }, tanggalSelesai: { gte: dari } },
  })
  const hasil = new Map<number, string>()
  for (const l of liburs) {
    for (const t of daftarTanggalPeriode(l.tanggalMulai, l.tanggalSelesai)) {
      hasil.set(t.getTime(), l.nama)
    }
  }
  return hasil
}

export async function daftarKelas(options?: { aktifOnly?: boolean }): Promise<
  Array<{
    id: number
    kode: string
    nama: string
    prodi: string | null
    programId: number | null
    programNama: string | null
    kiasProgramId: number | null
    kiasProgramNama: string | null
    tahunPsb: string | null
    waliId: number | null
    waliNama: string | null
    isActive: boolean
    jumlahSiswa: number
    jumlahSesi: number
    createdAt: string
  }>
> {
  const kelas = await prisma.kelas.findMany({
    where: options?.aktifOnly ? { isActive: true } : {},
    include: {
      program: { select: { namaProgram: true } },
      kiasProgram: { select: { namaProgram: true } },
      wali: { select: { id: true, nama: true } },
      _count: { select: { roster: true, sesi: true } },
    },
    orderBy: [{ kode: 'asc' }, { id: 'asc' }],
  })
  return kelas.map((k) => ({
    id: k.id,
    kode: k.kode,
    nama: k.nama,
    prodi: k.prodi,
    programId: k.programId,
    programNama: k.program?.namaProgram ?? null,
    kiasProgramId: k.kiasProgramId,
    kiasProgramNama: k.kiasProgram?.namaProgram ?? null,
    tahunPsb: k.tahunPsb,
    waliId: k.waliId,
    waliNama: k.wali?.nama ?? null,
    isActive: k.isActive,
    jumlahSiswa: k._count.roster,
    jumlahSesi: k._count.sesi,
    createdAt: k.createdAt.toISOString(),
  }))
}

export interface RosterEntry {
  rosterId: number
  sumber: SumberSiswa
  siswaId: number
  nama: string
  nis: string
  status: string
  createdAt: string
}

export async function rosterKelas(kelasId: number): Promise<RosterEntry[]> {
  const roster = await prisma.kelasSantri.findMany({
    where: { kelasId },
    include: {
      siswa: { select: { nama: true, kodeRegistrasi: true, nik: true } },
      kiasSantri: { select: { nama: true, kodeRegistrasi: true, nisn: true, noInduk: true } },
    },
    orderBy: { id: 'asc' },
  })
  return roster.flatMap((r): RosterEntry[] => {
    if (r.siswaId && r.siswa) {
      return [
        {
          rosterId: r.id,
          sumber: 'santri',
          siswaId: r.siswaId,
          nama: r.siswa.nama,
          nis: r.siswa.kodeRegistrasi || r.siswa.nik || '',
          status: r.status,
          createdAt: r.createdAt.toISOString(),
        },
      ]
    }
    if (r.kiasSantriId && r.kiasSantri) {
      return [
        {
          rosterId: r.id,
          sumber: 'kias',
          siswaId: r.kiasSantriId,
          nama: r.kiasSantri.nama,
          nis: r.kiasSantri.nisn || r.kiasSantri.noInduk || r.kiasSantri.kodeRegistrasi || '',
          status: r.status,
          createdAt: r.createdAt.toISOString(),
        },
      ]
    }
    return []
  })
}

export async function cariSiswa(params: {
  q: string
  sumber?: SumberSiswa
  kelasId?: number
  limit?: number
}): Promise<SiswaInfo[]> {
  const q = params.q.trim()
  if (q.length < MINIMAL_KARAKTER_CARI) return []
  const limit = Math.min(Math.max(params.limit ?? 20, 1), 100)

  const whereSantri = filterCariSantri(q)
  const whereKias = filterCariKias(q)

  const mauSantri = params.sumber !== 'kias'
  const mauKias = params.sumber !== 'santri'

  const [santri, kias] = await Promise.all([
    mauSantri
      ? prisma.santri.findMany({
          where: whereSantri,
          select: { id: true, nama: true, kodeRegistrasi: true, nik: true },
          take: limit,
          orderBy: { nama: 'asc' },
        })
      : Promise.resolve([]),
    mauKias
      ? prisma.kiasSantri.findMany({
          where: whereKias,
          select: { id: true, nama: true, kodeRegistrasi: true, nisn: true, noInduk: true },
          take: limit,
          orderBy: { nama: 'asc' },
        })
      : Promise.resolve([]),
  ])

  const [rosterSantri, rosterKias] = await Promise.all([
    mauSantri
      ? prisma.kelasSantri.findMany({
          where: { siswaId: { in: santri.map((s) => s.id) } },
          select: { siswaId: true, kelasId: true, kelas: { select: { nama: true } } },
        })
      : Promise.resolve([]),
    mauKias
      ? prisma.kelasSantri.findMany({
          where: { kiasSantriId: { in: kias.map((s) => s.id) } },
          select: { kiasSantriId: true, kelasId: true, kelas: { select: { nama: true } } },
        })
      : Promise.resolve([]),
  ])

  const kelasSantri = new Map<number, { kelasId: number; kelasNama: string | null }>()
  for (const r of rosterSantri) {
    if (r.siswaId != null && !kelasSantri.has(r.siswaId)) {
      kelasSantri.set(r.siswaId, { kelasId: r.kelasId, kelasNama: r.kelas?.nama ?? null })
    }
  }
  const kelasKias = new Map<number, { kelasId: number; kelasNama: string | null }>()
  for (const r of rosterKias) {
    if (r.kiasSantriId != null && !kelasKias.has(r.kiasSantriId)) {
      kelasKias.set(r.kiasSantriId, { kelasId: r.kelasId, kelasNama: r.kelas?.nama ?? null })
    }
  }

  const hasil: SiswaInfo[] = [
    ...santri.map((s) => {
      const k = kelasSantri.get(s.id)
      return {
        sumber: 'santri' as const,
        id: s.id,
        nama: s.nama,
        nis: s.kodeRegistrasi || s.nik || '',
        kelasId: k?.kelasId ?? null,
        kelasNama: k?.kelasNama ?? null,
        sudahDiKelas: Boolean(k),
      }
    }),
    ...kias.map((s) => {
      const k = kelasKias.get(s.id)
      return {
        sumber: 'kias' as const,
        id: s.id,
        nama: s.nama,
        nis: s.nisn || s.noInduk || s.kodeRegistrasi || '',
        kelasId: k?.kelasId ?? null,
        kelasNama: k?.kelasNama ?? null,
        sudahDiKelas: Boolean(k),
      }
    }),
  ]

  return hasil.sort((a, b) => a.nama.localeCompare(b.nama, 'id')).slice(0, limit)
}

export async function rosterSesi(sesiId: number): Promise<RosterSesi | null> {
  const sesi = await prisma.sesiKelas.findUnique({
    where: { id: sesiId },
    include: {
      pengajar: { select: { id: true, nama: true } },
      kelasMaster: { select: { id: true, nama: true } },
    },
  })
  if (!sesi) return null

  const liburs = await muatTanggalLibur(sesi.tanggal, sesi.tanggal)
  const libur = liburs.has(sesi.tanggal.getTime())

  let roster: Awaited<ReturnType<typeof rosterKelas>> = []
  if (sesi.kelasId) roster = await rosterKelas(sesi.kelasId)

  const absensi = await prisma.absensiSiswa.findMany({
    where: { sesiId },
    include: { dicatatOleh: { select: { nama: true } } },
  })
  const peta = new Map<string, (typeof absensi)[number]>()
  for (const a of absensi) {
    const kunci = a.siswaId ? `santri:${a.siswaId}` : `kias:${a.kiasSantriId}`
    peta.set(kunci, a)
  }

  return {
    sesiId: sesi.id,
    tanggal: tanggalTeks(sesi.tanggal),
    jamMulai: sesi.jamMulai,
    jamSelesai: sesi.jamSelesai,
    materi: sesi.materi,
    statusSesi: sesi.status,
    kelasId: sesi.kelasId,
    kelasNama: sesi.kelasMaster?.nama ?? null,
    pengajarId: sesi.pengajarId,
    pengajarNama: sesi.pengajar?.nama ?? null,
    libur,
    catatan: sesi.catatan,
    siswa: roster.map((r) => {
      const a = peta.get(`${r.sumber}:${r.siswaId}`)
      return {
        rosterId: r.rosterId,
        sumber: r.sumber,
        siswaId: r.siswaId,
        nama: r.nama,
        nis: r.nis,
        status: (a ? normalisasiStatusSiswa(a.status) : null) ?? 'belum',
        metode: a?.metode ?? null,
        keterangan: a?.keterangan ?? null,
        jamMasuk: a?.jamMasuk ? a.jamMasuk.toISOString() : null,
        dicatatOleh: a?.dicatatOleh?.nama ?? null,
      }
    }),
  }
}

export interface CatatAbsensiItem {
  sumber: SumberSiswa
  siswaId: number
  status: StatusSiswa
  keterangan?: string | null
}

export interface HasilCatatAbsensi {
  tersimpan: number
  gagal: Array<{ sumber: SumberSiswa; siswaId: number; alasan: string }>
  baris: Array<{ sumber: SumberSiswa; siswaId: number; nama: string; status: StatusSiswa }>
}

export async function catatAbsensiSesi(params: {
  sesiId: number
  items: CatatAbsensiItem[]
  actorId: number | null
  actorNama?: string | null
  metode?: string
}): Promise<HasilCatatAbsensi> {
  const sesi = await prisma.sesiKelas.findUnique({
    where: { id: params.sesiId },
    select: { id: true, tanggal: true, kelasId: true, status: true },
  })
  if (!sesi) throw new Error('Sesi tidak ditemukan.')

  const roster = sesi.kelasId ? await rosterKelas(sesi.kelasId) : []
  const rosterKunci = new Set(roster.map((r) => `${r.sumber}:${r.siswaId}`))

  const gagal: HasilCatatAbsensi['gagal'] = []
  const tersimpan: Array<CatatAbsensiItem & { rosterId: number; nama: string }> = []

  for (const item of params.items) {
    const baris = roster.find((r) => r.sumber === item.sumber && r.siswaId === item.siswaId)
    if (!baris) {
      gagal.push({
        sumber: item.sumber,
        siswaId: item.siswaId,
        alasan: rosterKunci.size
          ? 'Siswa tidak ada di roster kelas sesi ini.'
          : 'Sesi ini belum punya kelas, roster kosong.',
      })
      continue
    }
    tersimpan.push({ ...item, rosterId: baris.rosterId, nama: baris.nama })
  }

  for (const item of tersimpan) {
    const keterangan = String(item.keterangan ?? '').trim() || null
    const data = {
      kelasId: sesi.kelasId,
      tanggal: sesi.tanggal,
      status: item.status,
      metode: params.metode ?? 'manual',
      dicatatOlehId: params.actorId,
      keterangan,
      jamMasuk: new Date(),
    }
    if (item.sumber === 'santri') {
      await prisma.absensiSiswa.upsert({
        where: { sesiId_siswaId: { sesiId: params.sesiId, siswaId: item.siswaId } },
        create: { sesiId: params.sesiId, siswaId: item.siswaId, ...data },
        update: data,
      })
    } else {
      await prisma.absensiSiswa.upsert({
        where: { sesiId_kiasSantriId: { sesiId: params.sesiId, kiasSantriId: item.siswaId } },
        create: { sesiId: params.sesiId, kiasSantriId: item.siswaId, ...data },
        update: data,
      })
    }
  }

  return {
    tersimpan: tersimpan.length,
    gagal,
    baris: tersimpan.map((t) => ({
      sumber: t.sumber,
      siswaId: t.siswaId,
      nama: t.nama,
      status: t.status,
    })),
  }
}

export async function rekapAbsensiSiswa(params: {
  kelasId?: number | null
  kelasIds?: number[] | null
  bulan?: string | null
  dari?: string | null
  sampai?: string | null
  siswaId?: number | null
  kiasSantriId?: number | null
}): Promise<HasilRekap> {
  let dari = parseTanggalSiswa(params.dari)
  let sampai = parseTanggalSiswa(params.sampai)
  if (!dari || !sampai) {
    const r = rentangBulanSiswa(params.bulan)
    dari = dari ?? r.dari
    sampai = sampai ?? r.sampai
  }
  if (dari.getTime() > sampai.getTime()) {
    const t = dari
    dari = sampai
    sampai = t
  }

  const liburs = await muatTanggalLibur(dari, sampai)

  const filterKelas = params.kelasIds?.length
    ? { kelasId: { in: params.kelasIds } }
    : params.kelasId
      ? { kelasId: params.kelasId }
      : {}

  const sesiDb = await prisma.sesiKelas.findMany({
    where: {
      tanggal: { gte: dari, lte: sampai },
      ...filterKelas,
      status: { not: 'batal' },
    },
    include: {
      pengajar: { select: { nama: true } },
      kelasMaster: { select: { id: true, nama: true } },
    },
    orderBy: [{ tanggal: 'asc' }, { jamMulai: 'asc' }],
  })

  const sesiIds = sesiDb.map((s) => s.id)
  const absensiDb = sesiIds.length
    ? await prisma.absensiSiswa.findMany({ where: { sesiId: { in: sesiIds } } })
    : []

  const absensiPerSesi = new Map<number, typeof absensiDb>()
  for (const a of absensiDb) {
    const arr = absensiPerSesi.get(a.sesiId)
    if (arr) arr.push(a)
    else absensiPerSesi.set(a.sesiId, [a])
  }

  const kelasIds = Array.from(
    new Set(sesiDb.map((s) => s.kelasId).filter((v): v is number => v != null)),
  )
  const rosterPerKelas = new Map<number, RosterEntry[]>()
  for (const kId of kelasIds) {
    rosterPerKelas.set(kId, await rosterKelas(kId))
  }

  const perSiswa = new Map<string, RekapSiswa>()

  const sesiHasil: RekapSesi[] = []

  for (const s of sesiDb) {
    const libur = liburs.has(s.tanggal.getTime())
    const roster = s.kelasId ? rosterPerKelas.get(s.kelasId) ?? [] : []
    const baris = absensiPerSesi.get(s.id) ?? []

    const hasil = hitungSesiRekap({
      sesi: {
        sesiId: s.id,
        tanggal: s.tanggal,
        jamMulai: s.jamMulai,
        jamSelesai: s.jamSelesai,
        materi: s.materi,
        pengajarNama: s.pengajar?.nama ?? null,
        kelasId: s.kelasId,
        kelasNama: s.kelasMaster?.nama ?? null,
        statusSesi: s.status,
      },
      roster: roster.map((r) => ({
        sumber: r.sumber,
        siswaId: r.siswaId,
        nama: r.nama,
        nis: r.nis,
      })),
      absensi: baris.map((a) => ({
        siswaId: a.siswaId,
        kiasSantriId: a.kiasSantriId,
        status: a.status,
      })),
      libur,
    })

    gabungRekapSiswa(perSiswa, hasil.perSiswa)

    sesiHasil.push(hasil.rekap)
  }

  if (params.siswaId || params.kiasSantriId) {
    for (const [kunci, row] of Array.from(perSiswa.entries())) {
      const cocok =
        (params.siswaId != null && row.sumber === 'santri' && row.siswaId === params.siswaId) ||
        (params.kiasSantriId != null && row.sumber === 'kias' && row.siswaId === params.kiasSantriId)
      if (!cocok) perSiswa.delete(kunci)
    }
  }

  const siswa = Array.from(perSiswa.values())
    .map((r) => ({
      ...r,
      persenHadir: persenHadirSiswa(r.total, r.hadir),
    }))
    .sort((a, b) => a.nama.localeCompare(b.nama, 'id'))

  const ringkasan = hitungRingkasanRekap(siswa)

  return { dari, sampai, sesi: sesiHasil, siswa, ringkasan }
}
