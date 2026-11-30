/**
 * Perkakas bersama untuk daftar admin: bangun file unduhan + baca file impor.
 *
 * Tanpa dependency baru:
 * - Excel pakai SpreadsheetML (.xls) dari `lib/export.ts`
 * - CSV pakai `lib/export.ts` (BOM UTF-8)
 * - Impor menerima .csv, .xls (SpreadsheetML), dan .xlsx (pembaca ZIP+XML di `lib/xlsx.ts`)
 */

import { csvText, excelXml, downloadHeaders, exportFileName, type ExportCell } from './export'
import { readXlsxRows } from './xlsx'

export type BarisTabel = ExportCell[][]

export type FormatUnduhan = 'xls' | 'csv'

/** Unduh tabel sebagai SpreadsheetML (.xls) atau CSV. */
export function responsUnduhan(opts: {
  header: string[]
  rows: BarisTabel
  namaBerkas: string
  format: FormatUnduhan
  sheetName?: string
}): Response {
  const { header, rows, namaBerkas, format, sheetName } = opts
  if (format === 'csv') {
    const body = csvText(header, rows)
    return new Response(body, {
      status: 200,
      headers: downloadHeaders(exportFileName(namaBerkas, 'csv'), 'text/csv; charset=utf-8'),
    })
  }
  const body = excelXml(sheetName ?? namaBerkas, header, rows)
  return new Response(body, {
    status: 200,
    headers: downloadHeaders(exportFileName(namaBerkas, 'xls'), 'application/vnd.ms-excel; charset=utf-8'),
  })
}

/* ------------------------------------------------------------------ Parsing */

/** CSV -> tabel. Kutip "", koma di dalam kutip, dan baris baru di dalam kutip ikut ditangani. */
export function parseCsvTable(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let sel = ''
  let diKutip = false

  const pushSel = () => {
    row.push(sel)
    sel = ''
  }
  const pushRow = () => {
    pushSel()
    rows.push(row)
    row = []
  }

  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (diKutip) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          sel += '"'
          i++
        } else {
          diKutip = false
        }
      } else {
        sel += c
      }
      continue
    }
    if (c === '"') {
      diKutip = true
    } else if (c === ',') {
      pushSel()
    } else if (c === '\r') {
      // diabaikan, \n yang menutup baris
    } else if (c === '\n') {
      pushRow()
    } else {
      sel += c
    }
  }
  if (sel.length || row.length) pushRow()

  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

/** SpreadsheetML 2003 XML (.xls) -> tabel. Satu worksheet, sel dibaca berurutan. */
export function parseXlsTable(xml: string): string[][] {
  const rows: string[][] = []
  const rowRe = /<Row\b[^>]*>([\s\S]*?)<\/Row>/g
  let rowMatch: RegExpExecArray | null
  while ((rowMatch = rowRe.exec(xml)) !== null) {
    const rowXml = rowMatch[1]
    const cells: string[] = []
    const cellRe = /<Cell\b[^>]*>([\s\S]*?)<\/Cell>/g
    let cellMatch: RegExpExecArray | null
    while ((cellMatch = cellRe.exec(rowXml)) !== null) {
      const dataMatch = /<Data[^>]*>([\s\S]*?)<\/Data>/.exec(cellMatch[1])
      cells.push(dataMatch ? decodeXml(dataMatch[1]).trim() : '')
    }
    rows.push(cells)
  }
  return rows
}

function decodeXml(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

/** File .csv / .xls / .xlsx -> tabel (baris pertama = header). */
export async function bacaTabelDariBerkas(file: File): Promise<string[][]> {
  const buffer = Buffer.from(await file.arrayBuffer())
  const nama = file.name.toLowerCase()

  if (nama.endsWith('.xlsx')) {
    return readXlsxRows(buffer)
  }
  if (nama.endsWith('.xls')) {
    return parseXlsTable(buffer.toString('utf8'))
  }
  if (nama.endsWith('.csv')) {
    return parseCsvTable(buffer.toString('utf8'))
  }

  // Tanpa ekstensi jelas: sniffing isi.
  const teks = buffer.toString('utf8')
  if (teks.includes('<Workbook')) return parseXlsTable(teks)
  if (teks.includes('<?xml') && teks.includes('<Worksheet')) return parseXlsTable(teks)
  return parseCsvTable(teks)
}

/* --------------------------------------------------------------- Pemetaan */

/** Indeks kolom pertama yang cocok persis atau memuat salah satu alias. */
export function indeksKolom(header: string[], alias: string[]): number {
  const lower = header.map((h) => (h ?? '').trim().toLowerCase())
  for (const a of alias) {
    const target = a.toLowerCase()
    const persis = lower.indexOf(target)
    if (persis >= 0) return persis
  }
  for (const a of alias) {
    const target = a.toLowerCase()
    const found = lower.findIndex((h) => h.includes(target))
    if (found >= 0) return found
  }
  return -1
}

/** Ambil nilai kolom per alias. Alias yang tidak ada menghasilkan string kosong. */
export function ambilKolom(
  header: string[],
  baris: string[],
  alias: string[],
): string {
  const idx = indeksKolom(header, alias)
  if (idx < 0) return ''
  return (baris[idx] ?? '').trim()
}

/** Buang BOM di awal header supaya pencocokan nama kolom tidak gagal. */
export function bersihkanHeader(header: string[]): string[] {
  const bersih = header.map((h) => (h ?? '').trim())
  if (bersih[0] && bersih[0].charCodeAt(0) === 0xfeff) bersih[0] = bersih[0].slice(1)
  return bersih
}
