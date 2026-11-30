/**
 * Penerapan umum untuk impor tabel (hasil unduhan -> diedit -> diunggah ulang).
 *
 * Alur: admin mengunduh daftar (Excel/CSV), mengubah kolom yang boleh diubah,
 * lalu mengunggah ulang. Baris dicocokkan lewat satu kolom kunci (mis. Kode
 * Registrasi, Slug, atau Email) sehingga data yang tidak dikenal tidak ikut
 * berubah.
 */

import { ambilKolom, bersihkanHeader, indeksKolom } from './daftar-tools'

export type DefinisiKolom = {
  /** Nama kolom yang dikenali di berkas (persis dulu, lalu memuat). */
  alias: string[]
  /** Nama field yang diterima fungsi perbarui. */
  field: string
  /** Ubah teks dari berkas menjadi nilai yang disimpan. */
  parse?: (nilai: string) => unknown
}

export type HasilImpor = {
  total: number
  cocok: number
  diperbarui: number
  tidakCocok: string[]
  gagal: string[]
  catatan: string[]
}

export type PermintaanImpor = {
  header: string[]
  baris: string[][]
  /** Kolom yang dipakai mencocokkan baris berkas dengan data yang ada. */
  kunci: { alias: string[]; label: string }
  /** Kolom yang boleh diubah. */
  kolom: DefinisiKolom[]
  /** Cari data berdasarkan nilai kunci. */
  cari: (nilai: string) => Promise<{ id: number } | null>
  /** Simpan perubahan untuk satu data. */
  perbarui: (id: number, nilai: Record<string, unknown>) => Promise<void>
}

export async function terapkanImpor(params: PermintaanImpor): Promise<HasilImpor> {
  const header = bersihkanHeader(params.header)
  const idxKunci = indeksKolom(header, params.kunci.alias)
  const hasil: HasilImpor = {
    total: params.baris.length,
    cocok: 0,
    diperbarui: 0,
    tidakCocok: [],
    gagal: [],
    catatan: [],
  }

  if (idxKunci < 0) {
    hasil.catatan.push(
      `Kolom kunci "${params.kunci.alias[0]}" tidak ditemukan di berkas. Pastikan header baris pertama tidak berubah.`,
    )
    return hasil
  }

  const kolomDipakai = params.kolom
    .map((k) => ({ definisi: k, idx: indeksKolom(header, k.alias) }))
    .filter((k) => k.idx >= 0)

  if (kolomDipakai.length === 0) {
    hasil.catatan.push('Tidak ada kolom yang bisa diperbarui dari berkas ini.')
    return hasil
  }

  for (const baris of params.baris) {
    const nilaiKunci = (baris[idxKunci] ?? '').trim()
    if (!nilaiKunci) continue

    const data = await params.cari(nilaiKunci)
    if (!data) {
      hasil.tidakCocok.push(nilaiKunci)
      continue
    }
    hasil.cocok++

    const nilai: Record<string, unknown> = {}
    for (const { definisi, idx } of kolomDipakai) {
      const mentah = (baris[idx] ?? '').trim()
      nilai[definisi.field] = definisi.parse ? definisi.parse(mentah) : mentah
    }

    try {
      await params.perbarui(data.id, nilai)
      hasil.diperbarui++
    } catch (e) {
      console.error('[import-daftar] gagal perbarui', data.id, e)
      hasil.gagal.push(nilaiKunci)
    }
  }

  return hasil
}

/** Parser boolean untuk impor: "ya", "true", "1", "aktif" -> true. */
export function parseYaTidak(nilai: string): boolean {
  const n = nilai.trim().toLowerCase()
  return n === 'ya' || n === 'true' || n === '1' || n === 'aktif' || n === 'tampil'
}

/** Ambil kolom tunggal dari baris berkas (dipakai registri sederhana). */
export function nilaiKolom(header: string[], baris: string[], alias: string[]): string {
  return ambilKolom(header, baris, alias)
}
