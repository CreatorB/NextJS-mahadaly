import 'dotenv/config'
import test from 'node:test'
import assert from 'node:assert/strict'
import { nomorWa } from '../src/lib/phone'

test('nomor WhatsApp untuk tautan wa.me', () => {
  assert.equal(nomorWa('081234567890'), '6281234567890')
  assert.equal(nomorWa('+62 812-3456-7890'), '6281234567890')
  assert.equal(nomorWa('6281234567890'), '6281234567890')
  assert.equal(nomorWa('81234567890'), '6281234567890')
  assert.equal(nomorWa('0812 3456 7890'), '6281234567890')
})

test('nomor WhatsApp kosong atau bukan nomor', () => {
  assert.equal(nomorWa(null), null)
  assert.equal(nomorWa(undefined), null)
  assert.equal(nomorWa(''), null)
  assert.equal(nomorWa('   '), null)
  assert.equal(nomorWa('bukan nomor'), null)
})
