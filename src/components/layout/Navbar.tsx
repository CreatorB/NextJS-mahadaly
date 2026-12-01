import { getSession } from '@/lib/auth'
import { ROLE_ID_PEGAWAI } from '@/lib/pegawai'
import { NavbarClient } from './NavbarClient'

/**
 * Navbar situs.
 *
 * Komponen ini server component supaya bisa membaca sesi: kalau user sudah
 * login, tombol "Masuk" / "Daftar" disembunyikan supaya header tidak
 * bertentangan dengan bar identitas di halaman absen (dan halaman lain).
 * Sebagai gantinya muncul tombol akun yang menautkan ke beranda sesuai peran.
 *
 * Semua halaman yang memakainya adalah server component, jadi aman.
 */
export async function Navbar() {
  const session = await getSession()
  const roleId = session?.roleId ?? 0

  let tujuanAkun: string | null = null
  let labelAkun = 'Dashboard'
  if (session) {
    if (roleId <= 2) {
      tujuanAkun = '/admin/dashboard'
      labelAkun = 'Panel Admin'
    } else if (roleId === ROLE_ID_PEGAWAI) {
      tujuanAkun = '/absen'
      labelAkun = 'Absen'
    } else {
      tujuanAkun = '/dashboard'
      labelAkun = 'Dashboard'
    }
  }

  return <NavbarClient sudahLogin={Boolean(session)} tujuanAkun={tujuanAkun} labelAkun={labelAkun} />
}
