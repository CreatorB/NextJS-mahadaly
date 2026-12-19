import test from 'node:test'
import assert from 'node:assert/strict'
import { eventVenue } from '../src/lib/event-teks'

test('tempat diambil dari baris "Tempat di:"', () => {
  const isi =
    '<p><strong>DAURAH PERSIAPAN RAMADAN</strong></p><p>🕌 Tempat di: Masjid Jami’ Al-Barkah Cileungsi</p>'
  assert.equal(eventVenue(isi), "Masjid Jami’ Al-Barkah Cileungsi")
})

test('tempat diambil dari baris penanda lokasi', () => {
  const isi = '<p>📍 Auditorium Masjid Jami’ Al-Barkah, Cileungsi, Bogor</p>'
  assert.equal(eventVenue(isi), 'Auditorium Masjid Jami’ Al-Barkah, Cileungsi, Bogor')
})

test('entity html diterjemahkan', () => {
  const isi = '<p>Tempat: Masjid Jami&rsquo; Al-Barkah &amp; friends</p>'
  assert.equal(eventVenue(isi), "Masjid Jami' Al-Barkah & friends")
})

test('isi tanpa tempat menghasilkan null', () => {
  assert.equal(eventVenue('<p>Yuk ikuti kuliah umum bersama Ustadz</p>'), null)
  assert.equal(eventVenue(''), null)
  assert.equal(eventVenue(null), null)
  assert.equal(eventVenue(undefined), null)
})

test('tempat terlalu pendek diabaikan', () => {
  assert.equal(eventVenue('<p>Tempat: -</p>'), null)
})
