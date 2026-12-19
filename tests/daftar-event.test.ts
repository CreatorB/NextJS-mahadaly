import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PESAN_AKUN_TERDAFTAR,
  PESAN_PASSWORD_SALAH,
  PESAN_PERCOBAAN_BANYAK,
  bolehCobaPassword,
  bersihkanPasswordGagal,
  catatPasswordGagal,
  tentukanAkunDaftar,
  type AkunDaftar,
} from '../src/lib/daftar-event'

const akun = (over: Partial<AkunDaftar> = {}): AkunDaftar => ({
  id: 7,
  password: 'hash-bismillah',
  isActive: true,
  roleId: 4,
  nama: 'Uji Akun',
  ...over,
})

const compareBenar = async (plain: string, hash: string) => plain === 'bismillah' && hash === 'hash-bismillah'

test('email belum terdaftar -> akun baru', async () => {
  const hasil = await tentukanAkunDaftar(null, 'passwordbaru', compareBenar)
  assert.equal(hasil.status, 'baru')
})

test('email terdaftar + password benar -> login sekalian', async () => {
  const hasil = await tentukanAkunDaftar(akun(), 'bismillah', compareBenar)
  assert.equal(hasil.status, 'login')
  if (hasil.status === 'login') {
    assert.equal(hasil.akun.id, 7)
    assert.equal(hasil.akun.roleId, 4)
  }
})

test('email terdaftar + password salah -> ditolak', async () => {
  const hasil = await tentukanAkunDaftar(akun(), 'salah', compareBenar)
  assert.equal(hasil.status, 'password-salah')
})

test('email terdaftar + password kosong -> minta password', async () => {
  const hasil = await tentukanAkunDaftar(akun(), undefined, compareBenar)
  assert.equal(hasil.status, 'password-kosong')
})

test('akun nonaktif tidak bisa login walau password benar', async () => {
  const hasil = await tentukanAkunDaftar(akun({ isActive: false }), 'bismillah', compareBenar)
  assert.equal(hasil.status, 'password-salah')
})

test('pesan memuat petunjuk reset', () => {
  assert.match(PESAN_AKUN_TERDAFTAR, /sudah terdaftar/i)
  assert.match(PESAN_AKUN_TERDAFTAR, /lupa-password/i)
  assert.match(PESAN_PASSWORD_SALAH, /password akun ini salah/i)
  assert.match(PESAN_PASSWORD_SALAH, /WhatsApp/i)
  assert.match(PESAN_PERCOBAAN_BANYAK, /lupa-password/i)
})

test('percobaan password dibatasi 5 kali per email', () => {
  bersihkanPasswordGagal('batas@uji.id')
  for (let i = 0; i < 5; i++) {
    assert.equal(bolehCobaPassword('batas@uji.id'), true)
    catatPasswordGagal('batas@uji.id')
  }
  assert.equal(bolehCobaPassword('batas@uji.id'), false)
  bersihkanPasswordGagal('batas@uji.id')
  assert.equal(bolehCobaPassword('batas@uji.id'), true)
})

test('email lain tidak terpengaruh batas percobaan', () => {
  bersihkanPasswordGagal('satu@uji.id')
  bersihkanPasswordGagal('dua@uji.id')
  for (let i = 0; i < 5; i++) catatPasswordGagal('satu@uji.id')
  assert.equal(bolehCobaPassword('satu@uji.id'), false)
  assert.equal(bolehCobaPassword('dua@uji.id'), true)
  bersihkanPasswordGagal('satu@uji.id')
})
