import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { rekapAbsensiSiswa, rentangBulanSiswa } from '@/lib/absensi-siswa'
import { ChevronLeft, ChevronRight, ClipboardCheck, CalendarCheck } from 'lucide-react'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Absensi Saya — Ma\'had Aly Syathiby' }

type Ctx = { searchParams: Promise<{ bulan?: string }> }

function bulanSebelumnya(bulan: string): string {
  const { dari } = rentangBulanSiswa(bulan)
  const d = new Date(dari.getTime())
  d.setUTCMonth(d.getUTCMonth() - 1)
  return d.toISOString().slice(0, 7)
}

function bulanBerikutnya(bulan: string): string {
  const { dari } = rentangBulanSiswa(bulan)
  const d = new Date(dari.getTime())
  d.setUTCMonth(d.getUTCMonth() + 1)
  return d.toISOString().slice(0, 7)
}

const NAMA_BULAN = [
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

export default async function DashboardAbsensiPage({ searchParams }: Ctx) {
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
        <ClipboardCheck className="mx-auto h-10 w-10 text-gray-400" />
        <h1 className="mt-3 text-xl font-bold text-brand-primary">Rekap absensi belum tersedia</h1>
        <p className="mt-2 text-sm text-gray-600">
          Akun ini belum terhubung ke data Santri. Hubungi admin ma&apos;had untuk penautan akun.
        </p>
      </div>
    )
  }

  const param = await searchParams
  const bulan = /^\d{4}-\d{2}$/.test(param.bulan ?? '') ? (param.bulan as string) : rentangBulanSiswa(null).dari.toISOString().slice(0, 7)

  const rekap = await rekapAbsensiSiswa({
    bulan,
    siswaId: user.siswaId ?? null,
    kiasSantriId: user.kiasSantriId ?? null,
  })

  const [tahun, nomorBulan] = bulan.split('-')
  const labelBulan = `${NAMA_BULAN[Number(nomorBulan) - 1]} ${tahun}`

  const kartu = [
    { label: 'Hadir', nilai: rekap.ringkasan.hadir, warna: 'text-green-700' },
    { label: 'Izin', nilai: rekap.ringkasan.izin, warna: 'text-blue-700' },
    { label: 'Sakit', nilai: rekap.ringkasan.sakit, warna: 'text-amber-700' },
    { label: 'Alpa', nilai: rekap.ringkasan.alpa, warna: 'text-red-700' },
    { label: 'Belum absen', nilai: rekap.ringkasan.belum, warna: 'text-gray-600' },
  ]

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <div>
        <h1 className="text-xl font-bold text-brand-primary">Rekap Absensi Saya</h1>
        <p className="text-sm text-gray-600">Kehadiran kelas Anda per bulan.</p>
      </div>

      <Link
        href="/dashboard/absensi/sesi"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-sm font-medium text-white transition hover:opacity-90"
      >
        <CalendarCheck className="h-4 w-4" />
        Sesi Hari Ini dan Pengajuan Izin
      </Link>

      <div className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white p-3">
        <Link
          href={`/dashboard/absensi?bulan=${bulanSebelumnya(bulan)}`}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <ChevronLeft className="h-4 w-4" />
          Bulan lalu
        </Link>
        <span className="text-sm font-semibold text-gray-800">{labelBulan}</span>
        <Link
          href={`/dashboard/absensi?bulan=${bulanBerikutnya(bulan)}`}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          Bulan depan
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {kartu.map((k) => (
          <div key={k.label} className="rounded-xl border border-gray-200 bg-white p-3 text-center">
            <p className={`text-lg font-bold ${k.warna}`}>{k.nilai}</p>
            <p className="text-xs text-gray-600">{k.label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="mb-3 font-semibold text-gray-800">Rekap per sesi ({rekap.sesi.length})</h2>
        {rekap.sesi.length === 0 ? (
          <p className="text-sm text-gray-600">Belum ada sesi kelas tercatat pada bulan ini.</p>
        ) : (
          <ul className="divide-y divide-gray-200">
            {rekap.sesi.map((s) => (
              <li key={s.sesiId} className="py-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900">{s.labelSesi}</p>
                    <p className="truncate text-xs text-gray-600">
                      {s.tanggal} · {s.jamMulai}-{s.jamSelesai}
                      {s.kelasNama ? ` · ${s.kelasNama}` : ''}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      s.libur
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-green-100 text-green-700'
                    }`}
                  >
                    {s.libur ? 'tidak dilaksanakan' : 'terjadwal'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="mb-3 font-semibold text-gray-800">Rincian per Santri</h2>
        {rekap.siswa.length === 0 ? (
          <p className="text-sm text-gray-600">Belum ada data absensi Anda pada bulan ini.</p>
        ) : (
          rekap.siswa.map((s) => (
            <div key={`${s.sumber}-${s.siswaId}`} className="rounded-lg bg-brand-surface p-3">
              <p className="text-sm font-semibold text-gray-900">{s.nama}</p>
              <p className="text-xs text-gray-600">
                {s.kelasNama ?? '-'} · Hadir {s.hadir} dari {s.total} sesi ({s.persenHadir}%)
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
