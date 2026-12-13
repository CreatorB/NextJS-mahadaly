import 'dotenv/config'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  MINIMAL_KARAKTER_CARI,
  cariKolomImpor,
  evaluasiBarisImpor,
  filterCariKias,
  filterCariSantri,
  gabungRekapSiswa,
  hitungRingkasanRekap,
  hitungSesiRekap,
  normalisasiJenisImpor,
  normalisasiStatusSiswa,
  parseTanggalSiswa,
  persenHadirSiswa,
  rentangBulanSiswa,
  sumberDariRef,
  susunAnggotaRoster,
  type RekapSiswa,
  type SesiRingkas,
} from '../src/lib/absensi-siswa'

const tgl = (teks: string) => new Date(`${teks}T00:00:00Z`)

const schema = readFileSync(
  path.join(process.cwd(), 'prisma', 'schema.prisma'),
  'utf8',
)

function blokModel(nama: string): string {
  const awal = schema.indexOf(`model ${nama} {`)
  assert.ok(awal >= 0, `model ${nama} tidak ditemukan di schema.prisma`)
  const akhir = schema.indexOf('\n}', awal)
  return schema.slice(awal, akhir)
}

const sesiDasar: SesiRingkas = {
  sesiId: 7,
  tanggal: tgl('2026-12-10'),
  jamMulai: '07:30',
  jamSelesai: '08:45',
  materi: 'Ayat Ahkam',
  pengajarNama: 'Ust. Yasir',
  kelasId: 3,
  kelasNama: 'HKI-A',
  statusSesi: 'terjadwal',
}

const rosterContoh = [
  { sumber: 'santri' as const, siswaId: 11, nama: 'Ahmad', nis: 'HKI-001' },
  { sumber: 'santri' as const, siswaId: 12, nama: 'Budi', nis: 'HKI-002' },
  { sumber: 'kias' as const, siswaId: 21, nama: 'Siti', nis: 'KIAS-001' },
]

test('absensi siswa punya kunci unik per sesi', () => {
  const model = blokModel('AbsensiSiswa')
  assert.match(model, /@@unique\(\[sesiId, siswaId\]\)/)
  assert.match(model, /@@unique\(\[sesiId, kiasSantriId\]\)/)
  assert.match(model, /sesiId\s+Int\s+@map\("sesi_id"\)/)
})

test('roster kelas punya kunci unik per kelas dan siswa', () => {
  const model = blokModel('KelasSantri')
  assert.match(model, /@@unique\(\[kelasId, siswaId\]\)/)
  assert.match(model, /@@unique\(\[kelasId, kiasSantriId\]\)/)
})

test('sesi kelas terhubung ke kelas lewat kolom kelas_id', () => {
  const model = blokModel('SesiKelas')
  assert.match(model, /kelasId\s+Int\?\s+@map\("kelas_id"\)/)
})

test('rekap menghitung status per sesi dengan benar', () => {
  const hasil = hitungSesiRekap({
    sesi: sesiDasar,
    roster: rosterContoh,
    absensi: [
      { siswaId: 11, kiasSantriId: null, status: 'hadir' },
      { siswaId: 12, kiasSantriId: null, status: 'izin' },
    ],
    libur: false,
  })

  assert.equal(hasil.rekap.total, 3)
  assert.equal(hasil.rekap.hadir, 1)
  assert.equal(hasil.rekap.izin, 1)
  assert.equal(hasil.rekap.sakit, 0)
  assert.equal(hasil.rekap.alpa, 0)
  assert.equal(hasil.rekap.belum, 1)
  assert.equal(hasil.rekap.labelSesi, 'Ayat Ahkam')
  assert.equal(hasil.rekap.libur, false)

  const ahmad = hasil.perSiswa.get('santri:11')
  assert.equal(ahmad?.total, 1)
  assert.equal(ahmad?.hadir, 1)
  const siti = hasil.perSiswa.get('kias:21')
  assert.equal(siti?.belum, 1)
  assert.equal(siti?.total, 1)
})

test('alpa tidak berlaku pada hari libur', () => {
  const hasil = hitungSesiRekap({
    sesi: { ...sesiDasar, tanggal: tgl('2026-12-11') },
    roster: rosterContoh,
    absensi: [
      { siswaId: 11, kiasSantriId: null, status: 'alpa' },
      { siswaId: 12, kiasSantriId: null, status: 'alpa' },
    ],
    libur: true,
  })

  assert.equal(hasil.rekap.libur, true)
  assert.equal(hasil.rekap.labelSesi, 'Kelas tidak dilaksanakan')
  assert.equal(hasil.rekap.alpa, 0)
  assert.equal(hasil.rekap.hadir, 0)
  assert.equal(hasil.rekap.total, 3)

  for (const row of hasil.perSiswa.values()) {
    assert.equal(row.total, 0)
    assert.equal(row.alpa, 0)
  }
})

test('siswa tanpa catatan dihitung belum, bukan alpa', () => {
  const hasil = hitungSesiRekap({
    sesi: sesiDasar,
    roster: rosterContoh,
    absensi: [],
    libur: false,
  })
  assert.equal(hasil.rekap.belum, 3)
  assert.equal(hasil.rekap.alpa, 0)
})

test('status absensi hanya menerima nilai yang dikenal', () => {
  assert.equal(normalisasiStatusSiswa('hadir'), 'hadir')
  assert.equal(normalisasiStatusSiswa('izin'), 'izin')
  assert.equal(normalisasiStatusSiswa('sakit'), 'sakit')
  assert.equal(normalisasiStatusSiswa('alpa'), 'alpa')
  assert.equal(normalisasiStatusSiswa('belum'), 'belum')
  assert.equal(normalisasiStatusSiswa('HADIR'), 'hadir')
  assert.equal(normalisasiStatusSiswa('cuti'), null)
  assert.equal(normalisasiStatusSiswa(''), null)
  assert.equal(normalisasiStatusSiswa(null), null)
})

test('bulk select roster menolak duplikat danID tak dikenal', () => {
  const hasil = susunAnggotaRoster({
    mentah: [
      { sumber: 'santri', id: 11 },
      { sumber: 'santri', id: 11 },
      { sumber: 'kias', id: 21 },
      { sumber: 'santri', id: 99 },
      { sumber: 'santri', id: 12 },
      { sumber: 'santri', id: 12 },
      { sumber: 'bogus', id: 5 },
    ],
    sudahSantri: new Set([12]),
    sudahKias: new Set(),
    dikenalSantri: new Set([11, 12]),
    dikenalKias: new Set([21]),
  })

  assert.equal(hasil.baru.length, 2)
  assert.deepEqual(hasil.baru[0], { sumber: 'santri', siswaId: 11 })
  assert.deepEqual(hasil.baru[1], { sumber: 'kias', siswaId: 21 })
  assert.equal(hasil.gagal.length, 5)
  assert.match(hasil.gagal[0].alasan, /lebih dari sekali/)
  assert.match(hasil.gagal[1].alasan, /tidak ditemukan di database/)
  assert.match(hasil.gagal[2].alasan, /Sudah ada di roster/)
  assert.match(hasil.gagal[3].alasan, /lebih dari sekali/)
  assert.match(hasil.gagal[4].alasan, /Jenis siswa tidak dikenal/)
})

test('import excel melaporkan baris gagal dengan alasannya', () => {
  const sudahProses = new Set<string>()
  const sudahSantri = new Set<number>()
  const sudahKias = new Set<number>()

  const sukses = evaluasiBarisImpor({
    nama: 'Ahmad',
    nis: 'HKI-001',
    jenisTeks: 'HKI',
    kandidat: { sumber: 'santri', id: 11 },
    sudahProses,
    sudahSantri,
    sudahKias,
  })
  assert.equal(sukses.ok, true)
  if (sukses.ok) {
    assert.equal(sukses.sumber, 'santri')
    assert.equal(sukses.siswaId, 11)
  }

  const duplikatBaris = evaluasiBarisImpor({
    nama: 'Ahmad',
    nis: 'HKI-001',
    jenisTeks: '',
    kandidat: { sumber: 'santri', id: 11 },
    sudahProses: new Set(['santri:11']),
    sudahSantri,
    sudahKias,
  })
  assert.equal(duplikatBaris.ok, false)
  if (!duplikatBaris.ok) assert.match(duplikatBaris.alasan, /baris sebelumnya/)

  const tidakDitemukan = evaluasiBarisImpor({
    nama: 'Hantu',
    nis: 'HKI-999',
    jenisTeks: '',
    kandidat: null,
    sudahProses,
    sudahSantri,
    sudahKias,
  })
  assert.equal(tidakDitemukan.ok, false)
  if (!tidakDitemukan.ok) assert.match(tidakDitemukan.alasan, /tidak ditemukan di database/)

  const jenisSalah = evaluasiBarisImpor({
    nama: 'Ahmad',
    nis: 'HKI-001',
    jenisTeks: 'ABC',
    kandidat: { sumber: 'santri', id: 11 },
    sudahProses,
    sudahSantri,
    sudahKias,
  })
  assert.equal(jenisSalah.ok, false)
  if (!jenisSalah.ok) assert.match(jenisSalah.alasan, /tidak dikenali/)

  const sudahAda = evaluasiBarisImpor({
    nama: 'Siti',
    nis: 'KIAS-001',
    jenisTeks: 'KIAS',
    kandidat: { sumber: 'kias', id: 21 },
    sudahProses,
    sudahSantri,
    sudahKias: new Set([21]),
  })
  assert.equal(sudahAda.ok, false)
  if (!sudahAda.ok) assert.match(sudahAda.alasan, /Sudah ada di roster/)
})

test('normalisasi jenis impor dan sumber siswa', () => {
  assert.equal(normalisasiJenisImpor('HKI'), 'santri')
  assert.equal(normalisasiJenisImpor('santri'), 'santri')
  assert.equal(normalisasiJenisImpor('KIAS'), 'kias')
  assert.equal(normalisasiJenisImpor(''), null)
  assert.equal(normalisasiJenisImpor('abc'), null)
  assert.equal(sumberDariRef('santri'), 'santri')
  assert.equal(sumberDariRef('HKI'), 'santri')
  assert.equal(sumberDariRef('kias'), 'kias')
  assert.equal(sumberDariRef('lain'), null)
})

test('pencarian Santri memakai nama dan NIS', () => {
  assert.equal(MINIMAL_KARAKTER_CARI, 2)

  const filterSantri = filterCariSantri('ali')
  const kunciSantri = filterSantri.OR.flatMap((o) => Object.keys(o))
  assert.ok(kunciSantri.includes('nama'))
  assert.ok(kunciSantri.includes('kodeRegistrasi'))
  assert.ok(kunciSantri.includes('nik'))
  assert.equal(filterSantri.OR.length, 3)

  const kias = filterCariKias('ali')
  const kunciKias = kias.OR.flatMap((o) => Object.keys(o))
  assert.ok(kunciKias.includes('nama'))
  assert.ok(kunciKias.includes('nisn'))
  assert.ok(kunciKias.includes('noInduk'))
  assert.ok(kunciKias.includes('kodeRegistrasi'))
})

test('rentang bulan rekap mengikuti kalender', () => {
  const des = rentangBulanSiswa('2026-12')
  assert.equal(des.dari.toISOString().slice(0, 10), '2026-12-01')
  assert.equal(des.sampai.toISOString().slice(0, 10), '2026-12-31')

  const feb = rentangBulanSiswa('2028-02')
  assert.equal(feb.sampai.toISOString().slice(0, 10), '2028-02-29')
})

test('kolom impor excel dikenali dari beberapa nama header', () => {
  const template = cariKolomImpor(['Nama', 'NIS', 'Jenis'])
  assert.equal(template.idxNama, 0)
  assert.equal(template.idxNis, 1)
  assert.equal(template.idxJenis, 2)

  const campuran = cariKolomImpor(['No. Induk', 'Nama Santri', 'Program'])
  assert.equal(campuran.idxNama, 1)
  assert.equal(campuran.idxNis, 0)
  assert.equal(campuran.idxJenis, 2)

  const nisn = cariKolomImpor(['NISN', 'nama peserta'])
  assert.equal(nisn.idxNis, 0)
  assert.equal(nisn.idxNama, 1)

  const tanpaJenis = cariKolomImpor(['Nama', 'Kode Registrasi'])
  assert.equal(tanpaJenis.idxJenis, -1)
  assert.equal(tanpaJenis.idxNis, 1)

  const tanpaNama = cariKolomImpor(['NIS', 'Jenis'])
  assert.equal(tanpaNama.idxNama, -1)
})

test('rekap bulanan menjumlahkan beberapa sesi untuk satu Santri', () => {
  const perSiswa = new Map<string, RekapSiswa>()
  const sesiPertama = hitungSesiRekap({
    sesi: sesiDasar,
    roster: rosterContoh,
    absensi: [
      { siswaId: 11, kiasSantriId: null, status: 'hadir' },
      { siswaId: 12, kiasSantriId: null, status: 'izin' },
    ],
    libur: false,
  })
  gabungRekapSiswa(perSiswa, sesiPertama.perSiswa)

  const sesiKedua = hitungSesiRekap({
    sesi: { ...sesiDasar, sesiId: 8, tanggal: tgl('2026-12-12') },
    roster: rosterContoh,
    absensi: [
      { siswaId: 11, kiasSantriId: null, status: 'hadir' },
      { siswaId: 12, kiasSantriId: null, status: 'sakit' },
    ],
    libur: false,
  })
  gabungRekapSiswa(perSiswa, sesiKedua.perSiswa)

  const ahmad = perSiswa.get('santri:11')
  assert.equal(ahmad?.total, 2)
  assert.equal(ahmad?.hadir, 2)
  assert.equal(ahmad?.izin, 0)

  const budi = perSiswa.get('santri:12')
  assert.equal(budi?.total, 2)
  assert.equal(budi?.izin, 1)
  assert.equal(budi?.sakit, 1)
  assert.equal(budi?.hadir, 0)

  const ringkasan = hitungRingkasanRekap(Array.from(perSiswa.values()))
  assert.equal(ringkasan.total, 6)
  assert.equal(ringkasan.hadir, 2)
  assert.equal(ringkasan.izin, 1)
  assert.equal(ringkasan.sakit, 1)
  assert.equal(ringkasan.belum, 2)
  assert.equal(ringkasan.persenHadir, 33)
})

test('persen kehadiran dihitung bulat dan aman saat tanpa sesi', () => {
  assert.equal(persenHadirSiswa(4, 3), 75)
  assert.equal(persenHadirSiswa(3, 2), 67)
  assert.equal(persenHadirSiswa(0, 0), 0)
})

test('tanggal rekap hanya menerima format yyyy-mm-dd yang valid', () => {
  assert.equal(parseTanggalSiswa('2026-12-10')?.toISOString().slice(0, 10), '2026-12-10')
  assert.equal(parseTanggalSiswa('10/12/2026'), null)
  assert.equal(parseTanggalSiswa('2026-13-01'), null)
  assert.equal(parseTanggalSiswa('2026-02-30'), null)
  assert.equal(parseTanggalSiswa('2026-02-28')?.toISOString().slice(0, 10), '2026-02-28')
  assert.equal(parseTanggalSiswa(''), null)
  assert.equal(parseTanggalSiswa(null), null)
})
