import { daftarTanggalPeriode } from '@/lib/libur'

export interface PeriodeLibur {
  tanggalMulai: Date
  tanggalSelesai: Date
  nama: string
}

export interface HariJadwal<T> {
  hari: number
  tanggal: Date | null
  libur: string | null
  sesi: T[]
}

export function petaLiburPerTanggal(periode: PeriodeLibur[]): Map<number, string> {
  const peta = new Map<number, string>()
  for (const p of periode) {
    for (const t of daftarTanggalPeriode(p.tanggalMulai, p.tanggalSelesai)) {
      peta.set(t.getTime(), p.nama)
    }
  }
  return peta
}

export function susunHariJadwal<T extends { hari: number }>(opsi: {
  urutanHari: number[]
  baris: T[]
  liburPerTanggal: Map<number, string>
  tanggalUntukHari: (hari: number) => Date | null
}): HariJadwal<T>[] {
  const hasil: HariJadwal<T>[] = []
  for (const hari of opsi.urutanHari) {
    const tanggal = opsi.tanggalUntukHari(hari)
    const libur = tanggal ? (opsi.liburPerTanggal.get(tanggal.getTime()) ?? null) : null
    const sesi = libur ? [] : opsi.baris.filter((b) => b.hari === hari)
    if (!libur && sesi.length === 0) continue
    hasil.push({ hari, tanggal, libur, sesi })
  }
  return hasil
}
