import type { SumberSiswa } from '@/lib/absensi-siswa'

export interface IdentitasSiswa {
  sumber: SumberSiswa
  id: number | null
}

export interface RosterSederhana {
  sumber: SumberSiswa
  siswaId: number
}

export function bolehLihatSesiSiswa(params: {
  siswa: IdentitasSiswa
  roster: RosterSederhana[]
}): boolean {
  if (params.siswa.id == null) return false
  return params.roster.some(
    (r) => r.sumber === params.siswa.sumber && r.siswaId === params.siswa.id,
  )
}

export function bolehLihatRekapWali(params: {
  roleId: number
  kelasId: number | null
  kelasWaliIds: number[]
}): boolean {
  if (params.roleId <= 2) return true
  if (params.roleId !== 5) return false
  if (params.kelasId == null) return true
  return params.kelasWaliIds.includes(params.kelasId)
}

export function filterKelasWali(kelasId: number | null, kelasWaliIds: number[]): number[] | null {
  if (kelasId == null) return kelasWaliIds
  return kelasWaliIds.includes(kelasId) ? [kelasId] : []
}
