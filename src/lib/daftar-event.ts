export interface AkunDaftar {
  id: number
  email: string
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

export const PESAN_PERCOBAAN_BANYAK_IP =
  'Terlalu banyak percobaan pendaftaran dari jaringan ini. Tunggu 15 menit lalu coba lagi.'

const MAKS_PERCOBAAN_EMAIL = 5
const MAKS_PERCOBAAN_IP = 100
const JEDA_MS = 15 * 60 * 1000
const MAKS_KUNCI_DISIMPAN = 2000

const percobaanEmail = new Map<string, { jumlah: number; batas: number }>()
const percobaanIp = new Map<string, { jumlah: number; batas: number }>()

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

function MasihBoleh(map: Map<string, { jumlah: number; batas: number }>, kunci: string, maks: number): boolean {
  const data = map.get(kunci)
  if (!data) return true
  if (Date.now() > data.batas) {
    map.delete(kunci)
    return true
  }
  return data.jumlah < maks
}

function Tambah(map: Map<string, { jumlah: number; batas: number }>, kunci: string): void {
  const sekarang = Date.now()
  const data = map.get(kunci)
  if (!data || sekarang > data.batas) {
    if (map.size >= MAKS_KUNCI_DISIMPAN) {
      for (const [k, v] of map) {
        if (sekarang > v.batas) map.delete(k)
      }
      while (map.size >= MAKS_KUNCI_DISIMPAN) {
        const pertama = map.keys().next()
        if (pertama.done) break
        map.delete(pertama.value)
      }
    }
    map.set(kunci, { jumlah: 1, batas: sekarang + JEDA_MS })
    return
  }
  data.jumlah += 1
}

export function statusBatasPercobaan(email: string, ip: string | null): 'email' | 'ip' | null {
  if (!MasihBoleh(percobaanEmail, email, MAKS_PERCOBAAN_EMAIL)) return 'email'
  if (ip && !MasihBoleh(percobaanIp, ip, MAKS_PERCOBAAN_IP)) return 'ip'
  return null
}

export function catatPasswordGagal(email: string, ip: string | null): void {
  Tambah(percobaanEmail, email)
  if (ip) Tambah(percobaanIp, ip)
}

export function bersihkanPasswordGagal(email: string): void {
  percobaanEmail.delete(email)
}
