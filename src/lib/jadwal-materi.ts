import { MAKS_PEKAN } from '@/lib/jadwal-slot'

export const JAM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/

export interface PolaMateri {
  pekan: number
  hari: number
  jamMulai: string
  jamSelesai: string
  materi: string
  pengajarId: number | null
  prodi: string | null
  kelas: string | null
  daring: boolean
  catatan: string | null
  tampil: boolean
}

const bersihkan = (v: unknown) => (v == null ? '' : String(v).trim())

/**
 * Validasi & normalisasi isi pola jadwal per pekan.
 *
 * `lama` dipakai saat mengubah data yang sudah ada: field yang tidak dikirim
 * memakai nilai lama, jadi hasil cek tetap sah untuk data gabungan.
 */
export function normalisasiPola(
  body: Record<string, unknown>,
  lama?: PolaMateri,
): { nilai: PolaMateri } | { error: string } {
  const ambil = (key: keyof PolaMateri, bawaan: unknown) =>
    body[key] !== undefined ? body[key] : bawaan

  const pekan = Number(ambil('pekan', lama?.pekan ?? 0))
  const hari = Number(ambil('hari', lama?.hari ?? -1))
  const jamMulai = bersihkan(ambil('jamMulai', lama?.jamMulai))
  const jamSelesai = bersihkan(ambil('jamSelesai', lama?.jamSelesai))
  const materi = bersihkan(ambil('materi', lama?.materi))
  const pengajarIdRaw = ambil('pengajarId', lama?.pengajarId ?? null)
  const pengajarId = pengajarIdRaw === null || pengajarIdRaw === '' ? null : Number(pengajarIdRaw)

  if (!Number.isFinite(pekan) || pekan < 1 || pekan > MAKS_PEKAN) {
    return { error: `Pekan harus 1-${MAKS_PEKAN}.` }
  }
  if (!Number.isFinite(hari) || hari < 0 || hari > 6) {
    return { error: 'Hari tidak valid.' }
  }
  if (!JAM_REGEX.test(jamMulai) || !JAM_REGEX.test(jamSelesai)) {
    return { error: 'Format jam harus HH:MM (mis. 07:30).' }
  }
  if (jamMulai >= jamSelesai) {
    return { error: 'Jam selesai harus lebih besar dari jam mulai.' }
  }
  if (!materi) return { error: 'Materi wajib diisi.' }
  if (materi.length > 191) return { error: 'Materi maksimal 191 karakter.' }
  if (pengajarId !== null && (!Number.isFinite(pengajarId) || pengajarId <= 0)) {
    return { error: 'Pengajar tidak valid.' }
  }

  const prodi = bersihkan(ambil('prodi', lama?.prodi ?? null)) || null
  const kelas = bersihkan(ambil('kelas', lama?.kelas ?? null)) || null
  const catatan = bersihkan(ambil('catatan', lama?.catatan ?? null)) || null

  return {
    nilai: {
      pekan,
      hari,
      jamMulai,
      jamSelesai,
      materi,
      pengajarId,
      prodi,
      kelas,
      daring: Boolean(ambil('daring', lama?.daring ?? false)),
      catatan,
      tampil: Boolean(ambil('tampil', lama?.tampil ?? true)),
    },
  }
}
