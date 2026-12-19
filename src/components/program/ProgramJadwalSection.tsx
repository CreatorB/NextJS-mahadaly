import { CalendarDays, CalendarOff, Clock, MapPin, Video } from 'lucide-react'
import prisma from '@/lib/prisma'
import { hitungMingguBulan } from '@/lib/jadwal-slot'
import { getKontenMap } from '@/lib/konten'
import { NAMA_HARI } from '@/lib/hari'
import { LABEL_LIBUR_SESI } from '@/lib/libur'
import { petaLiburPerTanggal, susunHariJadwal } from '@/lib/program-jadwal'
import { tanggalHariIniWib, tanggalStringWib } from '@/lib/wib'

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
/** Urutan tampilan hari: Senin sampai Minggu. */
const URUTAN_HARI = [1, 2, 3, 4, 5, 6, 0]
/** Kode program pada kolom `prodi`; baris tanpa prodi tetap ditampilkan. */
const KODE_PRODI = 'HKI'

type Baris = {
  id: number
  pekan: number
  hari: number
  jamMulai: string
  jamSelesai: string
  materi: string
  prodi: string | null
  kelas: string | null
  daring: boolean
  catatan: string | null
  pengajar: { id: number; nama: string } | null
}

const tanggalPanjang = (d: Date) =>
  `${d.getUTCDate()} ${NAMA_BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`

/**
 * Section "Jadwal Perkuliahan" untuk halaman program.
 *
 * Sumber data: tabel `jadwal_materi_pekan` (pola mingguan per pekan) yang diisi
 * dari panel admin tab "Pola Jadwal". Pekan berjalan ditampilkan lebih dulu,
 * pola pekan lain ada di tabel ringkas.
 */
export async function ProgramJadwalSection({ slug }: { slug: 'hki' }) {
  const bulan = tanggalStringWib().slice(0, 7)
  const hariIni = tanggalHariIniWib()
  const mingguIni = hitungMingguBulan(bulan).find((m) =>
    m.hari.some((h) => h.getTime() === hariIni.getTime()),
  )

  const [konten, semua, hariLibur] = await Promise.all([
    getKontenMap(),
    prisma.jadwalMateriPekan.findMany({
      where: { tampil: true },
      include: { pengajar: { select: { id: true, nama: true } } },
      orderBy: [{ pekan: 'asc' }, { hari: 'asc' }, { jamMulai: 'asc' }, { id: 'asc' }],
    }),
    mingguIni
      ? prisma.hariLibur.findMany({
          where: {
            tanggalMulai: { lte: mingguIni.selesai },
            tanggalSelesai: { gte: mingguIni.mulai },
          },
          select: { tanggalMulai: true, tanggalSelesai: true, nama: true },
        })
      : Promise.resolve([]),
  ])

  const judul = konten[`program.${slug}.jadwal.judul`]
  const subjudul = konten[`program.${slug}.jadwal.subjudul`]

  const baris = (semua as Baris[]).filter(
    (b) => !b.prodi || b.prodi.toUpperCase() === KODE_PRODI,
  )
  if (!judul || !baris.length) return null

  const liburPerTanggal = petaLiburPerTanggal(hariLibur)

  const pekanBerjalan = mingguIni?.pekan ?? 1
  const rentangMingguIni = mingguIni
    ? `${tanggalPanjang(mingguIni.mulai)} - ${tanggalPanjang(mingguIni.selesai)}`
    : ''

  const barisPekanBerjalan = baris.filter((b) => b.pekan === pekanBerjalan)

  const rentangPerPekan = new Map<number, string[]>()
  for (const m of hitungMingguBulan(bulan)) {
    const daftar = rentangPerPekan.get(m.pekan) ?? []
    daftar.push(`${tanggalPanjang(m.mulai)} - ${tanggalPanjang(m.selesai)}`)
    rentangPerPekan.set(m.pekan, daftar)
  }

  const perHari = susunHariJadwal({
    urutanHari: URUTAN_HARI,
    baris: barisPekanBerjalan,
    liburPerTanggal,
    tanggalUntukHari: (hari) =>
      mingguIni
        ? new Date(mingguIni.mulai.getTime() + ((hari + 6) % 7) * 86400000)
        : null,
  })

  return (
    <section id="jadwal-program" className="py-16 px-4 bg-brand-surface">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-brand-primary mb-3">{judul}</h2>
          {subjudul && <p className="text-slate-600">{subjudul}</p>}
          {perHari.length > 0 && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-brand-primary/15 bg-white px-4 py-1.5 text-xs font-semibold text-brand-secondary">
              <CalendarDays className="h-4 w-4" />
              {`Pekan ${pekanBerjalan}${rentangMingguIni ? ` - ${rentangMingguIni}` : ''}`}
            </p>
          )}
          {perHari.length === 0 && (
            <p className="mt-3 text-sm text-slate-500">
              Jadwal pekan ini belum diumumkan. Pola jadwal lain bisa dilihat di bawah.
            </p>
          )}
        </div>

        {perHari.length > 0 && (
          <div className="space-y-4">
            {perHari.map(({ hari, tanggal, libur, sesi }) => (
              <div key={hari} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-brand-primary">
                    {NAMA_HARI[hari]}
                    {tanggal && (
                      <span className="ml-2 text-sm font-normal text-slate-500">
                        {tanggalPanjang(tanggal)}
                      </span>
                    )}
                  </h3>
                  {libur && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                      <CalendarOff className="h-3.5 w-3.5" />
                      {LABEL_LIBUR_SESI}
                    </span>
                  )}
                </div>
                {libur && (
                  <p className="mb-2 text-xs text-slate-600">
                    Hari libur: {libur}.
                  </p>
                )}
                {sesi.length > 0 && (
                  <ul className="space-y-2">
                    {sesi.map((s) => (
                      <li key={s.id} className="rounded-xl bg-brand-surface/70 px-4 py-3">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-800 sm:w-36 sm:shrink-0">
                            <Clock className="h-4 w-4 text-brand-primary" />
                            {`${s.jamMulai} - ${s.jamSelesai}`}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-gray-800">{s.materi}</span>
                            {s.pengajar && (
                              <span className="block text-xs text-slate-600">{s.pengajar.nama}</span>
                            )}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-brand-primary/20 bg-white px-3 py-1 text-xs font-semibold text-brand-secondary sm:ml-auto sm:self-center">
                            {s.daring ? (
                              <>
                                <Video className="h-3.5 w-3.5" />
                                Online
                              </>
                            ) : (
                              <>
                                <MapPin className="h-3.5 w-3.5" />
                                Tatap muka
                              </>
                            )}
                          </span>
                        </div>
                        {s.catatan && (
                          <p className="mt-1 text-xs text-slate-500 sm:pl-40">{s.catatan}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        {baris.length > 0 && (
          <details className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <summary className="cursor-pointer text-sm font-semibold text-brand-primary">
              Lihat pola jadwal seluruh pekan
            </summary>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-3 py-2">Pekan</th>
                    <th className="px-3 py-2">Hari</th>
                    <th className="px-3 py-2">Jam</th>
                    <th className="px-3 py-2">Materi</th>
                    <th className="px-3 py-2">Pengajar</th>
                    <th className="px-3 py-2">Mode</th>
                  </tr>
                </thead>
                <tbody>
                  {baris.map((s) => (
                    <tr key={s.id} className="border-b border-gray-100">
                      <td className="px-3 py-2">
                        Pekan {s.pekan}
                        <span className="block text-xs text-gray-500">
                          {(rentangPerPekan.get(s.pekan) ?? ['-']).join(' dan ')}
                        </span>
                      </td>
                      <td className="px-3 py-2">{NAMA_HARI[s.hari]}</td>
                      <td className="px-3 py-2">
                        {`${s.jamMulai} - ${s.jamSelesai}`}
                      </td>
                      <td className="px-3 py-2">{s.materi}</td>
                      <td className="px-3 py-2">{s.pengajar?.nama ?? '-'}</td>
                      <td className="px-3 py-2">{s.daring ? 'Online' : 'Tatap muka'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}

        <p className="mt-6 text-center text-xs text-gray-500">
          Pola jadwal berlaku berulang setiap bulan. Jadwal terbaru dapat berubah, silakan konfirmasi
          ke bagian pendaftaran.
        </p>
      </div>
    </section>
  )
}
