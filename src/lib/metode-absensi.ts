/**
 * Metode absen kerja + label tampilannya.
 *
 * Modul ini tidak meng-import Prisma sehingga aman dipakai di client
 * component maupun route handler.
 */

export const METODE_GPS = 'gps'
export const METODE_WIFI = 'wifi'
export const METODE_DARING = 'daring'

export type MetodeAbsen = typeof METODE_GPS | typeof METODE_WIFI | typeof METODE_DARING

export const LABEL_METODE: Record<string, string> = {
  gps: 'GPS',
  wifi: 'Wi-Fi',
  daring: 'Daring',
  manual: 'Manual',
  otomatis: 'Otomatis',
  pengajuan: 'Pengajuan',
}
