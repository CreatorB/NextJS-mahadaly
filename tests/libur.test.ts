import 'dotenv/config'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  LABEL_LIBUR_SESI,
  daftarTanggalPeriode,
  formatPeriodeLibur,
  formatPeriodeLiburTeks,
  jumlahHariRentang,
  parseTanggalLibur,
  validasiPeriodeLibur,
} from '../src/lib/libur'
import { namaHariLibur, slotUntukTanggal, type KonteksJadwal } from '../src/lib/jadwal'

const tgl = (teks: string) => new Date(`${teks}T00:00:00Z`)

test('parse tanggal ketat', () => {
  assert.equal(parseTanggalLibur('2026-12-12')?.toISOString(), '2026-12-12T00:00:00.000Z')
  assert.equal(parseTanggalLibur('2026-02-30'), null)
  assert.equal(parseTanggalLibur('2026-13-01'), null)
  assert.equal(parseTanggalLibur('2025-02-29'), null)
  assert.equal(parseTanggalLibur('2024-02-29')?.toISOString(), '2024-02-29T00:00:00.000Z')
  assert.equal(parseTanggalLibur('nonsense'), null)
  assert.equal(parseTanggalLibur(''), null)
  assert.equal(parseTanggalLibur(12345 as unknown as string), null)
  assert.equal(parseTanggalLibur({} as unknown as string), null)
})

test('format periode libur', () => {
  assert.equal(formatPeriodeLibur(tgl('2026-12-12'), tgl('2026-12-12')), '12 Des 2026')
  assert.equal(formatPeriodeLibur(tgl('2026-12-12'), tgl('2026-12-15')), '12-15 Des 2026')
  assert.equal(formatPeriodeLibur(tgl('2026-11-30'), tgl('2026-12-02')), '30 Nov - 2 Des 2026')
  assert.equal(formatPeriodeLibur(tgl('2026-12-31'), tgl('2027-01-02')), '31 Des 2026 - 2 Jan 2027')
  assert.equal(formatPeriodeLiburTeks('2026-12-12', '2026-12-15'), '12-15 Des 2026')
})

test('periode libur dipecah menjadi daftar tanggal', () => {
  assert.equal(daftarTanggalPeriode(tgl('2026-12-12'), tgl('2026-12-15')).length, 4)
  assert.equal(daftarTanggalPeriode(tgl('2026-12-12'), tgl('2026-12-12')).length, 1)
  assert.equal(
    daftarTanggalPeriode(tgl('2026-12-12'), tgl('2026-12-15'))
      .map((d) => d.getUTCDate())
      .join(','),
    '12,13,14,15',
  )
  assert.equal(jumlahHariRentang(tgl('2026-12-12'), tgl('2026-12-15')), 4)
  assert.equal(jumlahHariRentang(tgl('2026-12-12'), tgl('2026-12-12')), 1)
})

test('validasi periode libur', () => {
  const namaKosong = validasiPeriodeLibur({ nama: '  ', tanggalMulai: '2026-12-12' })
  assert.equal(namaKosong.ok, false)
  assert.equal(namaKosong.pesan, 'Nama hari libur wajib diisi.')

  assert.equal(validasiPeriodeLibur({ nama: 'x'.repeat(121), tanggalMulai: '2026-12-12' }).ok, false)
  assert.equal(validasiPeriodeLibur({ nama: 'Libur', tanggalMulai: '2026-12-32' }).ok, false)

  const selesaiLebihAwal = validasiPeriodeLibur({
    nama: 'Libur',
    tanggalMulai: '2026-12-15',
    tanggalSelesai: '2026-12-12',
  })
  assert.equal(selesaiLebihAwal.ok, false)
  assert.equal(
    selesaiLebihAwal.pesan,
    'Tanggal selesai harus sama dengan atau setelah tanggal mulai.',
  )

  const kepanjangan = validasiPeriodeLibur({
    nama: 'Libur',
    tanggalMulai: '2026-01-01',
    tanggalSelesai: '2026-12-31',
  })
  assert.equal(kepanjangan.ok, false)
  assert.equal(kepanjangan.pesan, 'Rentang hari libur maksimal 90 hari.')

  const tepat90 = validasiPeriodeLibur({
    nama: 'Libur',
    tanggalMulai: '2026-01-01',
    tanggalSelesai: '2026-03-31',
  })
  assert.equal(tepat90.ok, true)

  const satuHari = validasiPeriodeLibur({ nama: 'Libur', tanggalMulai: '2026-12-12' })
  assert.equal(satuHari.ok, true)
  assert.equal(satuHari.tanggalSelesai?.toISOString(), '2026-12-12T00:00:00.000Z')

  const valid = validasiPeriodeLibur({
    nama: '  Tahun Baru Islam  ',
    tanggalMulai: '2026-12-12',
    tanggalSelesai: '2026-12-15',
  })
  assert.equal(valid.ok, true)
  assert.equal(valid.nama, 'Tahun Baru Islam')
})

const tanggalLibur = tgl('2026-12-02')
const kelompok = [{ id: 1, kode: 'pegawai', nama: 'Pegawai', keterangan: null, isActive: true }]
const slot = {
  id: 1,
  kode: 'SL1',
  nama: 'Jam ke 1',
  kelompokId: 1,
  kelompokNama: 'Pegawai',
  hari: null,
  jamMulai: '07:30',
  jamSelesai: '08:45',
  urutan: 1,
  tipe: 'reguler',
  isActive: true,
}

function konteksDasar(libur: Map<number, string>): KonteksJadwal {
  return {
    pengaturan: {
      jamMasuk: '07:00',
      jamPulang: '15:00',
      toleransiMenit: 5,
      latitude: 0,
      longitude: 0,
      radiusMeter: 100,
      wifiIps: [],
      hariKerja: [1, 2, 3, 4, 5, 6],
      batasTelatMenit: 0,
      batasAlpaHari: 1,
      autoSimpanAlpa: false,
      defaultShiftId: null,
    },
    shiftDefault: null,
    shiftById: new Map(),
    jadwalByPegawai: new Map(),
    hariLibur: libur,
    kelompok,
    slotById: new Map([[1, slot]]),
    jadwalSlot: [
      {
        id: 1,
        pegawaiId: 7,
        pekan: 1,
        slotId: 1,
        tanggalEfektif: tgl('2026-01-01'),
        tanggalBerakhir: null,
        isActive: true,
      },
    ],
    slotCache: new Map(),
  }
}

const pegawai = {
  id: 7,
  jamMasuk: null,
  jamPulang: null,
  toleransiMenit: null,
  kelompokId: 1,
}

test('slot jadwal kosong pada hari libur', () => {
  const normal = slotUntukTanggal(konteksDasar(new Map()), pegawai, tanggalLibur)
  assert.equal(normal.length, 1)
  const libur = slotUntukTanggal(
    konteksDasar(new Map([[tanggalLibur.getTime(), 'Hari Libur']])),
    pegawai,
    tanggalLibur,
  )
  assert.equal(libur.length, 0)
})

test('nama hari libur terbaca dari konteks', () => {
  const nama = namaHariLibur(
    konteksDasar(new Map([[tanggalLibur.getTime(), 'Hari Libur']])),
    tanggalLibur,
  )
  assert.equal(nama, 'Hari Libur')
})

test('label badge sesi pada hari libur', () => {
  assert.equal(LABEL_LIBUR_SESI, 'Kelas tidak dilaksanakan')
})
