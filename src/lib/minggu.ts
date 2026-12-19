export const MAKS_PEKAN = 4

const NAMA_BULAN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

const NAMA_BULAN_PANJANG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

export interface MingguBulan {
  urutan: number
  pekan: number
  mulai: Date
  selesai: Date
  hari: Date[]
}

export interface RentangMinggu {
  mulai: Date
  selesai: Date
}

export interface RentangPekan {
  pekan: number
  kemunculan: RentangMinggu[]
}

export function tanggalAwalMinggu(tanggal: Date): Date {
  const hari = tanggal.getUTCDay()
  const mundur = hari === 0 ? 6 : hari - 1
  return new Date(
    Date.UTC(tanggal.getUTCFullYear(), tanggal.getUTCMonth(), tanggal.getUTCDate() - mundur),
  )
}

export function hitungMingguBulan(bulan: string): MingguBulan[] {
  const [tahun, bulanKe] = bulan.split('-').map((x) => Number.parseInt(x, 10))
  if (!Number.isFinite(tahun) || !Number.isFinite(bulanKe)) return []
  const awalBulan = new Date(Date.UTC(tahun, bulanKe - 1, 1))
  const akhirBulan = new Date(Date.UTC(tahun, bulanKe, 0))
  const hasil: MingguBulan[] = []
  let mulai = tanggalAwalMinggu(awalBulan)
  let urutan = 1
  while (mulai.getTime() <= akhirBulan.getTime()) {
    const selesai = new Date(mulai.getTime() + 6 * 86400000)
    const hari: Date[] = []
    for (let d = 0; d < 7; d++) {
      const t = new Date(mulai.getTime() + d * 86400000)
      if (t.getTime() >= awalBulan.getTime() && t.getTime() <= akhirBulan.getTime()) hari.push(t)
    }
    hasil.push({
      urutan,
      pekan: ((urutan - 1) % MAKS_PEKAN) + 1,
      mulai,
      selesai,
      hari,
    })
    urutan += 1
    mulai = new Date(mulai.getTime() + 7 * 86400000)
  }
  return hasil
}

export function bulanDariTanggal(tanggal: Date): string {
  return `${tanggal.getUTCFullYear()}-${String(tanggal.getUTCMonth() + 1).padStart(2, '0')}`
}

export function rentangPekan(bulan: string): RentangPekan[] {
  const minggu = hitungMingguBulan(bulan)
  const hasil: RentangPekan[] = []
  for (let pekan = 1; pekan <= MAKS_PEKAN; pekan++) {
    const kemunculan = minggu
      .filter((m) => m.pekan === pekan)
      .map((m) => ({ mulai: m.mulai, selesai: m.selesai }))
    hasil.push({ pekan, kemunculan })
  }
  return hasil
}

export function peekBerjalan(tanggal: Date): number | null {
  const bulan = bulanDariTanggal(tanggal)
  const minggu = hitungMingguBulan(bulan).find((m) =>
    m.hari.some((h) => h.getTime() === tanggal.getTime()),
  )
  return minggu ? minggu.pekan : null
}

export function formatTanggalPendek(tanggal: Date): string {
  return `${tanggal.getUTCDate()} ${NAMA_BULAN[tanggal.getUTCMonth()]}`
}

export function formatTanggalPanjang(tanggal: Date): string {
  return `${formatTanggalPendek(tanggal)} ${tanggal.getUTCFullYear()}`
}

export function formatBulan(bulan: string): string {
  const [tahun, bulanKe] = bulan.split('-').map((x) => Number.parseInt(x, 10))
  if (!Number.isFinite(tahun) || !Number.isFinite(bulanKe)) return bulan
  return `${NAMA_BULAN_PANJANG[bulanKe - 1]} ${tahun}`
}

export function labelRentang(rentang: RentangMinggu, panjang = false): string {
  const { mulai, selesai } = rentang
  const samaBulan =
    mulai.getUTCFullYear() === selesai.getUTCFullYear() &&
    mulai.getUTCMonth() === selesai.getUTCMonth()
  if (samaBulan) {
    const akhir = panjang
      ? formatTanggalPanjang(selesai)
      : formatTanggalPendek(selesai)
    return `${mulai.getUTCDate()}-${akhir}`
  }
  const awal = panjang ? formatTanggalPanjang(mulai) : formatTanggalPendek(mulai)
  const akhir = panjang ? formatTanggalPanjang(selesai) : formatTanggalPendek(selesai)
  return `${awal} - ${akhir}`
}

export function labelRentangPekan(
  pekan: number,
  bulan: string,
  panjang = false,
  ringkas = false,
): string {
  const data = rentangPekan(bulan).find((r) => r.pekan === pekan)
  if (!data || data.kemunculan.length === 0) return '-'
  const utama = labelRentang(data.kemunculan[0], panjang)
  const lain = data.kemunculan.slice(1)
  if (lain.length === 0 || ringkas) return utama
  return `${utama} (lagi ${lain.map((r) => labelRentang(r, panjang)).join(', ')})`
}

export function labelPekan(pekan: number, bulan: string, panjang = false): string {
  const data = rentangPekan(bulan).find((r) => r.pekan === pekan)
  if (!data || data.kemunculan.length === 0) return `Pekan ${pekan}`
  return `Pekan ${pekan} (${labelRentangPekan(pekan, bulan, panjang)})`
}
