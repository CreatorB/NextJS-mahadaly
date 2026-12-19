import test from 'node:test'
import assert from 'node:assert/strict'
import {
  bulanDariTanggal,
  formatBulan,
  hitungMingguBulan,
  labelRentangPekan,
  peekBerjalan,
  rentangPekan,
} from '../src/lib/minggu'

const tgl = (teks: string) => new Date(`${teks}T00:00:00Z`)

test('Des 2026: 18 dan 19 Des masuk pekan 3', () => {
  const desember = hitungMingguBulan('2026-12')
  const minggu18 = desember.find((m) => m.hari.some((h) => h.getTime() === tgl('2026-12-18').getTime()))
  const minggu19 = desember.find((m) => m.hari.some((h) => h.getTime() === tgl('2026-12-19').getTime()))
  assert.equal(minggu18?.pekan, 3)
  assert.equal(minggu19?.pekan, 3)
  assert.equal(minggu18?.mulai.toISOString().slice(0, 10), '2026-12-14')
  assert.equal(minggu18?.selesai.toISOString().slice(0, 10), '2026-12-20')
})

test('peekBerjalan mengikuti tanggal hari ini', () => {
  assert.equal(peekBerjalan(tgl('2026-12-19')), 3)
  assert.equal(peekBerjalan(tgl('2026-12-01')), 1)
  assert.equal(peekBerjalan(tgl('2026-12-31')), 1)
})

test('rentangPekan Des 2026 memuat dua kemunculan untuk pekan 1', () => {
  const daftar = rentangPekan('2026-12')
  assert.equal(daftar.length, 4)
  assert.equal(daftar.find((r) => r.pekan === 1)?.kemunculan.length, 2)
  assert.equal(daftar.find((r) => r.pekan === 3)?.kemunculan.length, 1)
})

test('labelRentangPekan menyebut rentang tanggal yang bisa dibaca admin', () => {
  assert.equal(labelRentangPekan(3, '2026-12'), '14-20 Des')
  assert.equal(labelRentangPekan(1, '2026-12'), '30 Nov - 6 Des (lagi 28 Des - 3 Jan)')
  assert.equal(labelRentangPekan(1, '2026-12', false, true), '30 Nov - 6 Des')
  assert.equal(labelRentangPekan(3, '2026-12', true), '14-20 Des 2026')
})

test('bulanDariTanggal dan formatBulan', () => {
  assert.equal(bulanDariTanggal(tgl('2026-12-19')), '2026-12')
  assert.equal(formatBulan('2026-12'), 'Desember 2026')
})
