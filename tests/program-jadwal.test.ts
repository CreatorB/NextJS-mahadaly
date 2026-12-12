import test from 'node:test'
import assert from 'node:assert/strict'
import { petaLiburPerTanggal, susunHariJadwal } from '../src/lib/program-jadwal'

const tgl = (teks: string) => new Date(`${teks}T00:00:00Z`)

const baris = [
  { id: 1, hari: 1, materi: 'Tafsir' },
  { id: 2, hari: 3, materi: 'Hadits' },
  { id: 3, hari: 5, materi: 'Fiqih' },
]

const urutanHari = [1, 2, 3, 4, 5, 6, 0]

const mulaiMinggu = tgl('2026-12-14')
const tanggalUntukHari = (hari: number) =>
  new Date(mulaiMinggu.getTime() + ((hari + 6) % 7) * 86400000)

test('peta libur memuat seluruh tanggal dalam satu periode', () => {
  const peta = petaLiburPerTanggal([
    {
      tanggalMulai: tgl('2026-12-16'),
      tanggalSelesai: tgl('2026-12-17'),
      nama: 'Libur Celeste 25 Des',
    },
  ])
  assert.equal(peta.size, 2)
  assert.equal(peta.get(tgl('2026-12-16').getTime()), 'Libur Celeste 25 Des')
  assert.equal(peta.get(tgl('2026-12-17').getTime()), 'Libur Celeste 25 Des')
  assert.equal(peta.get(tgl('2026-12-18').getTime()), undefined)
})

test('jadwal tanpa libur menampilkan semua sesi', () => {
  const perHari = susunHariJadwal({
    urutanHari,
    baris,
    liburPerTanggal: new Map(),
    tanggalUntukHari,
  })
  assert.equal(perHari.length, 3)
  assert.equal(
    perHari.reduce((n, g) => n + g.sesi.length, 0),
    3,
  )
  assert.equal(perHari.some((g) => g.libur), false)
})

test('sesi pada hari libur tidak ditampilkan sebagai kelas', () => {
  const liburPerTanggal = petaLiburPerTanggal([
    {
      tanggalMulai: tgl('2026-12-16'),
      tanggalSelesai: tgl('2026-12-16'),
      nama: 'Libur Celeste 25 Des',
    },
  ])
  const perHari = susunHariJadwal({
    urutanHari,
    baris,
    liburPerTanggal,
    tanggalUntukHari,
  })

  const hariLibur = perHari.find((g) => g.libur)
  assert.ok(hariLibur)
  assert.equal(hariLibur.libur, 'Libur Celeste 25 Des')
  assert.equal(hariLibur.sesi.length, 0)
  assert.equal(
    perHari.reduce((n, g) => n + g.sesi.length, 0),
    2,
  )
  assert.equal(
    perHari.some((g) => g.sesi.some((s) => s.materi === 'Hadits')),
    false,
  )
})

test('hari tanpa sesi dan tanpa libur tidak ditampilkan', () => {
  const perHari = susunHariJadwal({
    urutanHari,
    baris: [{ id: 9, hari: 2, materi: 'Tajwid' }],
    liburPerTanggal: new Map(),
    tanggalUntukHari,
  })
  assert.equal(perHari.length, 1)
  assert.equal(perHari[0].hari, 2)
})
