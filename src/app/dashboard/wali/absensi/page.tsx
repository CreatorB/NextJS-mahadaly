import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { rekapAbsensiSiswa, rentangBulanSiswa } from '@/lib/absensi-siswa'
import { bolehLihatRekapWali, filterKelasWali } from '@/lib/hak-akses-siswa'
import { kelasUntukWali } from '@/lib/wali-kelas'
import { ChevronLeft, ChevronRight, FolderTree } from 'lucide-react'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Rekap Kelas Wali — Ma\'had Aly Syathiby' }

const KARTU = 'rounded-xl border border-gray-200 bg-white p-4'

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

type Ctx = { searchParams: Promise<{ bulan?: string; kelasId?: string }> }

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

export default async function WaliAbsensiPage({ searchParams }: Ctx) {
  const session = await getSession()
  if (!session) redirect('/login')

  const param = await searchParams
  const bulan = /^\d{4}-\d{2}$/.test(param.bulan ?? '')
    ? (param.bulan as string)
    : rentangBulanSiswa(null).dari.toISOString().slice(0, 7)

  const pegawai = await prisma.pegawai.findUnique({
    where: { userId: session.userId },
    select: { id: true, nama: true },
  })

  const kelas = pegawai ? await kelasUntukWali(pegawai.id) : []
  const kelasWaliIds = kelas.map((k) => k.id)

  const kelasIdParam = param.kelasId ? Number(param.kelasId) : null
  const kelasId =
    kelasIdParam && bolehLihatRekapWali({ roleId: session.roleId, kelasId: kelasIdParam, kelasWaliIds })
      ? kelasIdParam
      : null

  const daftarKelas = filterKelasWali(kelasId, kelasWaliIds) ?? []

  if (session.roleId > 2 && (!pegawai || kelasWaliIds.length === 0)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <FolderTree className="mx-auto h-10 w-10 text-gray-400" />
        <h1 className="mt-3 text-xl font-bold text-brand-primary">Belum ada kelas yang diampu</h1>
        <p className="mt-2 text-sm text-gray-600">
          Halaman ini untuk wali kelas. Hubungi admin ma&apos;had bila ada kelas yang perlu diampu.
        </p>
      </div>
    )
  }

  const rekap = await rekapAbsensiSiswa({ bulan, kelasIds: daftarKelas })

  const [tahun, nomorBulan] = bulan.split('-')
  const labelBulan = `${NAMA_BULAN[Number(nomorBulan) - 1]} ${tahun}`

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <div>
        <h1 className="text-xl font-bold text-brand-primary">Rekap Absensi Kelas Saya</h1>
        <p className="text-sm text-gray-600">
          Hanya kelas yang diampu{pegawai ? ` (${kelas.length} kelas)` : ''}. Halaman baca saja.
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white p-3">
        <Link
          href={`/dashboard/wali/absensi?bulan=${bulanSebelumnya(bulan)}`}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <ChevronLeft className="h-4 w-4" />
          Bulan lalu
        </Link>
        <span className="text-sm font-semibold text-gray-800">{labelBulan}</span>
        <Link
          href={`/dashboard/wali/absensi?bulan=${bulanBerikutnya(bulan)}`}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          Bulan depan
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      {kelas.length > 1 && (
        <div className={KARTU}>
          <h2 className="mb-2 font-semibold text-gray-800">Pilih kelas</h2>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/dashboard/wali/absensi?bulan=${bulan}`}
              className={`inline-flex min-h-11 items-center rounded-lg border px-3 py-2 text-sm ${
                kelasId === null
                  ? 'border-brand-primary bg-brand-primary text-white'
                  : 'border-gray-300 bg-white text-gray-700'
              }`}
            >
              Semua kelas
            </Link>
            {kelas.map((k) => (
              <Link
                key={k.id}
                href={`/dashboard/wali/absensi?bulan=${bulan}&kelasId=${k.id}`}
                className={`inline-flex min-h-11 items-center rounded-lg border px-3 py-2 text-sm ${
                  kelasId === k.id
                    ? 'border-brand-primary bg-brand-primary text-white'
                    : 'border-gray-300 bg-white text-gray-700'
                }`}
              >
                {k.kode}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[
          ['Hadir', rekap.ringkasan.hadir, 'text-green-700'],
          ['Izin', rekap.ringkasan.izin, 'text-blue-700'],
          ['Sakit', rekap.ringkasan.sakit, 'text-amber-700'],
          ['Alpa', rekap.ringkasan.alpa, 'text-red-700'],
          ['Belum absen', rekap.ringkasan.belum, 'text-gray-600'],
        ].map(([label, nilai, warna]) => (
          <div key={String(label)} className={`${KARTU} text-center`}>
            <p className={`text-lg font-bold ${warna}`}>{nilai}</p>
            <p className="text-xs text-gray-600">{label}</p>
          </div>
        ))}
      </div>

      <div className={KARTU}>
        <h2 className="mb-3 font-semibold text-gray-800">Per Santri ({rekap.siswa.length})</h2>
        {rekap.siswa.length === 0 ? (
          <p className="text-sm text-gray-600">Belum ada data absensi pada bulan ini.</p>
        ) : (
          <ul className="divide-y divide-gray-200">
            {rekap.siswa.map((s) => (
              <li key={`${s.sumber}-${s.siswaId}`} className="py-2">
                <p className="truncate text-sm font-semibold text-gray-900">{s.nama}</p>
                <p className="text-xs text-gray-600">
                  {s.kelasNama ?? '-'} · Hadir {s.hadir} dari {s.total} sesi ({s.persenHadir}%) · izin{' '}
                  {s.izin} · sakit {s.sakit} · alpa {s.alpa} · belum {s.belum}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={KARTU}>
        <h2 className="mb-3 font-semibold text-gray-800">Per sesi ({rekap.sesi.length})</h2>
        {rekap.sesi.length === 0 ? (
          <p className="text-sm text-gray-600">Belum ada sesi kelas pada bulan ini.</p>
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
                  <span className="shrink-0 text-xs text-gray-600">
                    {s.hadir}/{s.total} hadir
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
