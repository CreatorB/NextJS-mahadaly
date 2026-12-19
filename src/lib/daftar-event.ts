export interface AkunDaftar {
  id: number
  password: string
  isActive: boolean
  roleId: number
  nama: string
}

export type HasilCekAkun =
  | { status: 'baru' }
  | { status: 'login'; akun: AkunDaftar }
  | { status: 'password-kosong' }
  | { status: 'password-salah' }

export const PESAN_AKUN_TERDAFTAR =
  'Email sudah terdaftar. Masukkan password akun Anda di bawah untuk daftar sekaligus, atau ajukan reset password di /lupa-password.'

export const PESAN_PASSWORD_SALAH =
  'Password akun ini salah. Kalau lupa password, ajukan reset di /lupa-password (admin menghubungi via WhatsApp).'

export const PESAN_PERCOBAAN_BANYAK =
  'Terlalu banyak percobaan password untuk email ini. Tunggu 15 menit lagi atau ajukan reset password di /lupa-password.'

const MAKS_PERCOBAAN = 5
const JEDA_MS = 15 * 60 * 1000
const MAKS_EMAIL_DISIMPAN = 2000

const percobaanGagal = new Map<string, { jumlah: number; batas: number }>()

/**
 * Endpoint pendaftaran jadi tempat mencoba password akun yang sudah ada, jadi
 * jumlah percobaan dibatasi per email supaya tidak dipakai menebak password.
 */
export function bolehCobaPassword(email: string): boolean {
  const data = percobaanGagal.get(email)
  if (!data) return true
  if (Date.now() > data.batas) {
    percobaanGagal.delete(email)
    return true
  }
  return data.jumlah < MAKS_PERCOBAAN
}

export function catatPasswordGagal(email: string): void {
  const sekarang = Date.now()
  const data = percobaanGagal.get(email)
  if (!data || sekarang > data.batas) {
    if (percobaanGagal.size >= MAKS_EMAIL_DISIMPAN) {
      for (const [k, v] of percobaanGagal) if (sekarang > v.batas) percobaanGagal.delete(k)
    }
    percobaanGagal.set(email, { jumlah: 1, batas: sekarang + JEDA_MS })
    return
  }
  data.jumlah += 1
}

export function bersihkanPasswordGagal(email: string): void {
  percobaanGagal.delete(email)
}

/**
 * Email yang sudah punya akun tidak otomatis ditolak: password yang diisi dicek,
 * kalau benar peserta langsung login + daftar event sekaligus.
 */
export async function tentukanAkunDaftar(
  akun: AkunDaftar | null,
  password: string | undefined,
  compare: (plain: string, hash: string) => Promise<boolean>,
): Promise<HasilCekAkun> {
  if (!akun) return { status: 'baru' }
  if (!password) return { status: 'password-kosong' }
  if (!akun.isActive) return { status: 'password-salah' }
  const benar = await compare(password, akun.password)
  if (!benar) return { status: 'password-salah' }
  return { status: 'login', akun }
}
