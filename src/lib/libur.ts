/**
 * Hari libur / tanggal merah: format periode, rentang tanggal, dan validasinya.
 *
 * Modul terpisah dari `jadwal.ts` karena file itu memakai Prisma, sedangkan
 * helper ini dipakai juga di client component.
 */

export const NAMA_BULAN_LIBUR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

export const MAKS_RENTANG_LIBUR_HARI = 90
export const MAKS_PANJANG_NAMA_LIBUR = 120

export const LABEL_LIBUR_SESI = 'Kelas tidak dilaksanakan'

/** Parse tanggal 'YYYY-MM-DD' secara ketat (tolak 31 Feb dan sejenis). */
export function parseTanggalLibur(nilai: string | null | undefined): Date | null {
  if (!nilai) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(nilai).trim())
  if (!m) return null
  const tahun = Number(m[1])
  const bulan = Number(m[2])
  const hari = Number(m[3])
  if (bulan < 1 || bulan > 12 || hari < 1 || hari > 31) return null
  const d = new Date(Date.UTC(tahun, bulan - 1, hari))
  if (
    d.getUTCFullYear() !== tahun ||
    d.getUTCMonth() !== bulan - 1 ||
    d.getUTCDate() !== hari
  ) {
    return null
  }
  return d
}

/** Jumlah hari dalam rentang (tanggal awal dan akhir ikut dihitung). */
export function jumlahHariRentang(mulai: Date, selesai: Date): number {
  return Math.floor((selesai.getTime() - mulai.getTime()) / 86400000) + 1
}

/** Daftar tanggal (UTC tengah malam) yang dicakup satu periode libur. */
export function daftarTanggalPeriode(mulai: Date, selesai: Date): Date[] {
  const hasil: Date[] = []
  for (let t = mulai.getTime(); t <= selesai.getTime(); t += 86400000) {
    hasil.push(new Date(t))
  }
  return hasil
}

/** Format satu tanggal libur: '12 Des 2026'. */
export function formatTanggalLibur(tanggal: Date): string {
  return `${tanggal.getUTCDate()} ${NAMA_BULAN_LIBUR[tanggal.getUTCMonth()]} ${tanggal.getUTCFullYear()}`
}

/** Format periode libur: '12 Des 2026' atau '12-15 Des 2026'. */
export function formatPeriodeLibur(mulai: Date, selesai: Date): string {
  if (mulai.getTime() === selesai.getTime()) return formatTanggalLibur(mulai)
  const bulanSama =
    mulai.getUTCMonth() === selesai.getUTCMonth() &&
    mulai.getUTCFullYear() === selesai.getUTCFullYear()
  if (bulanSama) {
    return `${mulai.getUTCDate()}-${selesai.getUTCDate()} ${NAMA_BULAN_LIBUR[selesai.getUTCMonth()]} ${selesai.getUTCFullYear()}`
  }
  const tahunSama = mulai.getUTCFullYear() === selesai.getUTCFullYear()
  if (tahunSama) {
    return `${mulai.getUTCDate()} ${NAMA_BULAN_LIBUR[mulai.getUTCMonth()]} - ${selesai.getUTCDate()} ${NAMA_BULAN_LIBUR[selesai.getUTCMonth()]} ${selesai.getUTCFullYear()}`
  }
  return `${formatTanggalLibur(mulai)} - ${formatTanggalLibur(selesai)}`
}

/** Format periode libur dari teks 'YYYY-MM-DD'. */
export function formatPeriodeLiburTeks(mulai: string, selesai: string): string {
  const a = parseTanggalLibur(mulai)
  const b = parseTanggalLibur(selesai)
  if (!a || !b) return mulai
  return formatPeriodeLibur(a, b)
}

export interface MasukanValidasiLibur {
  nama?: string | null
  tanggalMulai?: string | null
  tanggalSelesai?: string | null
}

export interface HasilValidasiLibur {
  ok: boolean
  pesan: string
  nama: string
  tanggalMulai: Date | null
  tanggalSelesai: Date | null
}

/** Periksa nama dan rentang tanggal libur sebelum disimpan. */
export function validasiPeriodeLibur(masukan: MasukanValidasiLibur): HasilValidasiLibur {
  const kosong: HasilValidasiLibur = {
    ok: false,
    pesan: '',
    nama: '',
    tanggalMulai: null,
    tanggalSelesai: null,
  }

  const nama = String(masukan.nama ?? '').trim()
  if (!nama) return { ...kosong, pesan: 'Nama hari libur wajib diisi.' }
  if (nama.length > MAKS_PANJANG_NAMA_LIBUR) {
    return { ...kosong, pesan: `Nama hari libur maksimal ${MAKS_PANJANG_NAMA_LIBUR} karakter.` }
  }

  const mulai = parseTanggalLibur(masukan.tanggalMulai)
  if (!mulai) return { ...kosong, pesan: 'Tanggal mulai tidak valid.' }

  const selesai = masukan.tanggalSelesai ? parseTanggalLibur(masukan.tanggalSelesai) : null
  if (masukan.tanggalSelesai && !selesai) {
    return { ...kosong, pesan: 'Tanggal selesai tidak valid.' }
  }
  const akhir = selesai ?? mulai
  if (akhir.getTime() < mulai.getTime()) {
    return {
      ...kosong,
      pesan: 'Tanggal selesai harus sama dengan atau setelah tanggal mulai.',
    }
  }

  const panjang = jumlahHariRentang(mulai, akhir)
  if (panjang > MAKS_RENTANG_LIBUR_HARI) {
    return {
      ...kosong,
      pesan: `Rentang hari libur maksimal ${MAKS_RENTANG_LIBUR_HARI} hari.`,
    }
  }

  return { ok: true, pesan: '', nama, tanggalMulai: mulai, tanggalSelesai: akhir }
}
