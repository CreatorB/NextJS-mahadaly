import 'dotenv/config'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  hitungPekanTanggal,
  kunciSesi,
  polaCocokKelas,
  susunRencanaSesi,
  type PolaSesi,
} from '../src/lib/generator-sesi'
import { batasAlpaTercapai } from '../src/lib/alpa-siswa'
import {
  bolehLihatRekapWali,
  bolehLihatSesiSiswa,
  filterKelasWali,
} from '../src/lib/hak-akses-siswa'
import { hitungMingguBulan } from '../src/lib/jadwal-slot'

const tgl = (teks: string) => new Date(`${teks}T00:00:00Z`)

const schema = readFileSync(path.join(process.cwd(), 'prisma', 'schema.prisma'), 'utf8')

function blokModel(nama: string): string {
  const awal = schema.indexOf(`model ${nama} {`)
  assert.ok(awal >= 0, `model ${nama} tidak ditemukan di schema.prisma`)
  const akhir = schema.indexOf('\n}', awal)
  return schema.slice(awal, akhir)
}

const polaSenin: PolaSesi = {
  id: 1,
  pekan: 1,
  hari: 1,
  jamMulai: '07:30',
  jamSelesai: '08:45',
  materi: 'Ayat Ahkam',
  pengajarId: 5,
  prodi: null,
  kelas: 'HKI-A',
}

const polaSemuaPekan: PolaSesi[] = [1, 2, 3, 4].map((pekan) => ({
  ...polaSenin,
  id: pekan,
  pekan,
}))

const kelasContoh = { id: 3, kode: 'HKI-A', nama: 'Hukum Keluarga Islam A', prodi: null }

function semuaSenin(dari: Date, sampai: Date): Date[] {
  const hasil: Date[] = []
  for (let t = dari.getTime(); t <= sampai.getTime(); t += 86400000) {
    const d = new Date(t)
    if (d.getUTCDay() === 1) hasil.push(d)
  }
  return hasil
}

test('pola jadwal hanya cocok untuk kelas yang sesuai', () => {
  assert.equal(
    polaCocokKelas({ pola: { kelas: 'HKI-A', prodi: null }, kelas: kelasContoh }),
    true,
  )
  assert.equal(
    polaCocokKelas({ pola: { kelas: 'hki-a', prodi: null }, kelas: kelasContoh }),
    true,
  )
  assert.equal(
    polaCocokKelas({ pola: { kelas: 'Hukum Keluarga Islam A', prodi: null }, kelas: kelasContoh }),
    true,
  )
  assert.equal(
    polaCocokKelas({ pola: { kelas: 'KIAS-B', prodi: null }, kelas: kelasContoh }),
    false,
  )
  assert.equal(polaCocokKelas({ pola: { kelas: null, prodi: null }, kelas: kelasContoh }), true)
  assert.equal(
    polaCocokKelas({ pola: { kelas: 'HKI-A', prodi: 'HKI' }, kelas: { ...kelasContoh, prodi: 'HKI' } }),
    true,
  )
  assert.equal(
    polaCocokKelas({ pola: { kelas: 'HKI-A', prodi: 'KIAS' }, kelas: { ...kelasContoh, prodi: 'HKI' } }),
    false,
  )
})

test('nomor pekan mengikuti kalender Senin awal minggu', () => {
  const desember = hitungMingguBulan('2026-12')
  assert.ok(desember.length >= 4)

  for (const minggu of desember) {
    for (const hari of minggu.hari) {
      assert.equal(hitungPekanTanggal(hari), minggu.pekan)
    }
  }

  const semuaPekan = new Set(desember.map((m) => m.pekan))
  for (const p of semuaPekan) assert.ok(p >= 1 && p <= 4)
})

test('generator sesi membuat sesi dari pola dan melewati hari libur', () => {
  const dari = tgl('2026-12-01')
  const sampai = tgl('2026-12-31')
  const libur = new Map<number, string>()

  const daftarSenin = semuaSenin(dari, sampai)
  assert.ok(daftarSenin.length >= 4)
  const hariLibur = daftarSenin[1]
  libur.set(hariLibur.getTime(), 'Hari libur nasional')

  const rencana = susunRencanaSesi({
    dari,
    sampai,
    pola: polaSemuaPekan,
    kelas: kelasContoh,
    libur,
    existing: [],
  })

  assert.equal(rencana.sesi.length, daftarSenin.length - 1)
  assert.equal(rencana.libur.length, 1)
  assert.equal(rencana.libur[0], hariLibur.toISOString().slice(0, 10))
  for (const s of rencana.sesi) {
    assert.equal(new Date(`${s.tanggal}T00:00:00Z`).getUTCDay(), 1)
    assert.equal(s.materi, 'Ayat Ahkam')
    assert.equal(s.jamMulai, '07:30')
  }
})

test('generator sesi idempoten: dijalankan dua kali tidak bikin sesi ganda', () => {
  const dari = tgl('2026-12-01')
  const sampai = tgl('2026-12-31')
  const libur = new Map<number, string>()

  const pertama = susunRencanaSesi({
    dari,
    sampai,
    pola: polaSemuaPekan,
    kelas: kelasContoh,
    libur,
    existing: [],
  })
  assert.ok(pertama.sesi.length > 0)

  const kedua = susunRencanaSesi({
    dari,
    sampai,
    pola: polaSemuaPekan,
    kelas: kelasContoh,
    libur,
    existing: pertama.sesi.map((s) => ({
      tanggal: tgl(s.tanggal),
      jamMulai: s.jamMulai,
      jamSelesai: s.jamSelesai,
      materi: s.materi,
    })),
  })

  assert.equal(kedua.sesi.length, 0)
  assert.equal(kedua.sudahAda.length, pertama.sesi.length)
})

test('kunci sesi membedakan tanggal, jam, dan materi', () => {
  const dasar = { tanggal: '2026-12-07', jamMulai: '07:30', jamSelesai: '08:45', materi: 'Ayat Ahkam' }
  assert.equal(kunciSesi(dasar), kunciSesi({ ...dasar }))
  assert.notEqual(kunciSesi(dasar), kunciSesi({ ...dasar, tanggal: '2026-12-14' }))
  assert.notEqual(kunciSesi(dasar), kunciSesi({ ...dasar, jamMulai: '09:00' }))
  assert.notEqual(kunciSesi(dasar), kunciSesi({ ...dasar, materi: 'Tafsir' }))
  assert.equal(kunciSesi({ ...dasar, materi: 'AYAT AHKAM' }), kunciSesi(dasar))
})

test('batas alpa memakai aturan H+1 setelah tanggal sesi', () => {
  const hariIni = tgl('2026-12-15')
  assert.equal(
    batasAlpaTercapai({ tanggalSesi: tgl('2026-12-15'), batasAlpaHari: 1, hariIni }),
    false,
  )
  assert.equal(
    batasAlpaTercapai({ tanggalSesi: tgl('2026-12-14'), batasAlpaHari: 1, hariIni }),
    true,
  )
  assert.equal(
    batasAlpaTercapai({ tanggalSesi: tgl('2026-12-13'), batasAlpaHari: 1, hariIni }),
    true,
  )
  assert.equal(
    batasAlpaTercapai({ tanggalSesi: tgl('2026-12-15'), batasAlpaHari: 0, hariIni }),
    true,
  )
  assert.equal(
    batasAlpaTercapai({ tanggalSesi: tgl('2026-12-12'), batasAlpaHari: 3, hariIni }),
    true,
  )
  assert.equal(
    batasAlpaTercapai({ tanggalSesi: tgl('2026-12-13'), batasAlpaHari: 3, hariIni }),
    false,
  )
})

test('siswa hanya boleh melihat sesi kelasnya sendiri', () => {
  const roster = [
    { sumber: 'santri' as const, siswaId: 11 },
    { sumber: 'santri' as const, siswaId: 12 },
    { sumber: 'kias' as const, siswaId: 21 },
  ]

  assert.equal(bolehLihatSesiSiswa({ siswa: { sumber: 'santri', id: 11 }, roster }), true)
  assert.equal(bolehLihatSesiSiswa({ siswa: { sumber: 'santri', id: 12 }, roster }), true)
  assert.equal(bolehLihatSesiSiswa({ siswa: { sumber: 'santri', id: 99 }, roster }), false)
  assert.equal(bolehLihatSesiSiswa({ siswa: { sumber: 'kias', id: 11 }, roster }), false)
  assert.equal(bolehLihatSesiSiswa({ siswa: { sumber: 'kias', id: 21 }, roster }), true)
  assert.equal(bolehLihatSesiSiswa({ siswa: { sumber: 'santri', id: null }, roster }), false)
})

test('wali kelas hanya boleh melihat rekap kelasnya sendiri', () => {
  assert.equal(bolehLihatRekapWali({ roleId: 5, kelasId: 3, kelasWaliIds: [3, 4] }), true)
  assert.equal(bolehLihatRekapWali({ roleId: 5, kelasId: 5, kelasWaliIds: [3, 4] }), false)
  assert.equal(bolehLihatRekapWali({ roleId: 5, kelasId: null, kelasWaliIds: [3, 4] }), true)
  assert.equal(bolehLihatRekapWali({ roleId: 2, kelasId: 5, kelasWaliIds: [3] }), true)
  assert.equal(bolehLihatRekapWali({ roleId: 1, kelasId: 5, kelasWaliIds: [] }), true)
  assert.equal(bolehLihatRekapWali({ roleId: 3, kelasId: 3, kelasWaliIds: [3] }), false)
  assert.equal(bolehLihatRekapWali({ roleId: 4, kelasId: null, kelasWaliIds: [3] }), false)
})

test('filter kelas wali membuang kelas yang bukan diampu', () => {
  assert.deepEqual(filterKelasWali(null, [3, 4]), [3, 4])
  assert.deepEqual(filterKelasWali(3, [3, 4]), [3])
  assert.deepEqual(filterKelasWali(9, [3, 4]), [])
})

test('pengaturan alpa siswa punya batas hari dan simpan otomatis', () => {
  const model = blokModel('PengaturanAbsensiSiswa')
  assert.match(model, /batasAlpaHari\s+Int\s+@default\(1\)\s+@map\("batas_alpa_hari"\)/)
  assert.match(model, /autoSimpanAlpa\s+Boolean\s+@default\(false\)\s+@map\("auto_simpan_alpa"\)/)
  assert.match(model, /@@map\("pengaturan_absensi_siswa"\)/)
})

test('tabel notifications bisa dipakai untuk admin lewat user_id', () => {
  const model = blokModel('Notification')
  assert.match(model, /siswaId\s+Int\?\s+@map\("santri_id"\)/)
  assert.match(model, /userId\s+Int\?\s+@map\("user_id"\)/)
  assert.match(model, /@@index\(\[userId, isRead\]\)/)
})
