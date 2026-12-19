function decodeEntitySederhana(teks: string): string {
  return teks
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&hellip;/g, '...')
}

/**
 * Nama tempat acara dari isi event. Memakai baris "Tempat di: ..." atau baris
 * berpenanda lokasi (Masjid/Auditorium/Ruang). Null kalau isi tidak menyebut tempat,
 * supaya pemanggil bisa memakai alamat default Ma'had.
 */
export function eventVenue(content: string | null | undefined): string | null {
  if (!content) return null
  const teks = decodeEntitySederhana(content.replace(/<[^>]+>/g, '\n'))
  const baris = teks
    .split(/\n+/)
    .map((b) => b.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  for (const b of baris) {
    const cocok = b.match(/tempat\s*(?:di\s*)?:?\s*(.+)$/i)
    if (cocok) {
      const nama = cocok[1].replace(/^[^A-Za-z0-9]+/, '').replace(/[.,;]\s*$/, '').trim()
      if (nama.length >= 4) return nama.slice(0, 120)
    }
  }
  for (const b of baris) {
    if (/^[^A-Za-z0-9]*(masjid|auditorium|ruang|aula|hall)/i.test(b)) {
      const nama = b.replace(/^[^A-Za-z0-9]+/, '').replace(/[.,;]\s*$/, '').trim()
      if (nama.length >= 4) return nama.slice(0, 120)
    }
  }
  return null
}
