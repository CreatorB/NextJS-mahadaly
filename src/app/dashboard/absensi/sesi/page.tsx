import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { sesiUntukSiswa } from '@/lib/sesi-siswa'
import { tanggalHariIniWib } from '@/lib/wib'
import { LABEL_STATUS_SISWA } from '@/lib/absensi-siswa'
import { ArrowLeft, CalendarCheck } from 'lucide-react'
import { AjukanIzinClient } from './AjukanIzinClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Sesi Hari Ini — Ma\'had Aly Syathiby' }

const KARTU = 'rounded-xl border border-gray-200 bg-white p-4'

const WARNA_STATUS: Record<string, string> = {
  hadir: 'bg-green-100 text-green-700',
  izin: 'bg-blue-100 text-blue-700',
  sakit: 'bg-amber-100 text-amber-700',
  alpa: 'bg-red-100 text-red-700',
  belum: 'bg-gray-100 text-gray-600',
}

export default async function DashboardSesiSiswaPage() {
  const session = await getSession()
  if (!session) redirect('/login')

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, nama: true, siswaId: true, kiasSantriId: true },
  })
  if (!user) redirect('/login')

  if (!user.siswaId && !user.kiasSantriId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <CalendarCheck className="mx-auto h-10 w-10 text-gray-400" />
        <h1 className="mt-3 text-xl font-bold text-brand-primary">Sesi kelas belum tersedia</h1>
        <p className="mt-2 text-sm text-gray-600">
          Akun ini belum terhubung ke data Santri. Hubungi admin ma&apos;had untuk penautan akun.
        </p>
      </div>
    )
  }

  const sumber = user.siswaId ? 'santri' : 'kias'
  const siswaId = (user.siswaId ?? user.kiasSantriId) as number

  const hariIni = tanggalHariIniWib()
  const tujuhHariLalu = new Date(hariIni.getTime() - 7 * 86400000)

  const sesi = await sesiUntukSiswa({
    sumber,
    siswaId,
    dari: tujuhHariLalu,
    sampai: hariIni,
  })

  const hariIniTeks = hariIni.toISOString().slice(0, 10)
  const sesiHariIni = sesi.filter((s) => s.tanggal === hariIniTeks)
  const sesiLalu = sesi.filter((s) => s.tanggal !== hariIniTeks).reverse()

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <Link
        href="/dashboard/absensi"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Rekap absensi
      </Link>

      <div>
        <h1 className="text-xl font-bold text-brand-primary">Sesi Kelas Saya</h1>
        <p className="text-sm text-gray-600">
          Lihat sesi hari ini dan ajukan izin atau sakit bila tidak bisa hadir.
        </p>
      </div>

      <div className={KARTU}>
        <h2 className="mb-3 font-semibold text-gray-800">Sesi hari ini ({sesiHariIni.length})</h2>
        {sesiHariIni.length === 0 ? (
          <p className="text-sm text-gray-600">Tidak ada sesi kelas hari ini.</p>
        ) : (
          <ul className="space-y-3">
            {sesiHariIni.map((s) => (
              <li key={s.sesiId} className="rounded-lg border border-gray-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">{s.materi}</p>
                    <p className="truncate text-xs text-gray-600">
                      {s.jamMulai}-{s.jamSelesai}
                      {s.kelasNama ? ` · ${s.kelasNama}` : ''}
                      {s.pengajarNama ? ` · ${s.pengajarNama}` : ''}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      WARNA_STATUS[s.status] ?? WARNA_STATUS.belum
                    }`}
                  >
                    {LABEL_STATUS_SISWA[s.status] ?? s.status}
                  </span>
                </div>
                {s.keterangan && <p className="mt-1 text-xs text-gray-600">Keterangan: {s.keterangan}</p>}
                <AjukanIzinClient sesiId={s.sesiId} statusSaatIni={s.status} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={KARTU}>
        <h2 className="mb-3 font-semibold text-gray-800">Sesi 7 hari terakhir ({sesiLalu.length})</h2>
        {sesiLalu.length === 0 ? (
          <p className="text-sm text-gray-600">Belum ada sesi dalam 7 hari terakhir.</p>
        ) : (
          <ul className="divide-y divide-gray-200">
            {sesiLalu.map((s) => (
              <li key={s.sesiId} className="flex items-start justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-900">{s.materi}</p>
                  <p className="truncate text-xs text-gray-600">
                    {s.tanggal} · {s.jamMulai}-{s.jamSelesai}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    WARNA_STATUS[s.status] ?? WARNA_STATUS.belum
                  }`}
                >
                  {LABEL_STATUS_SISWA[s.status] ?? s.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
