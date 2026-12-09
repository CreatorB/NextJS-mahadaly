import { CalendarDays, Clock, MapPin, Video } from 'lucide-react'
import prisma from '@/lib/prisma'
import { hitungMingguBulan } from '@/lib/jadwal-slot'
import { getKontenMap } from '@/lib/konten'
import { tanggalHariIniWib, tanggalStringWib } from '@/lib/wib'

const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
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
export async function ProgramJadwalSection({ slug }: { slug: 'kias' | 'hki' }) {
  const [konten, semua] = await Promise.all([
    getKontenMap(),
    prisma.jadwalMateriPekan.findMany({
      where: { tampil: true },
      include: { pengajar: { select: { id: true, nama: true } } },
      orderBy: [{ pekan: 'asc' }, { hari: 'asc' }, { jamMulai: 'asc' }, { id: 'asc' }],
    }),
  ])

  const judul = konten[`program.${slug}.jadwal.judul`]
  const subjudul = konten[`program.${slug}.jadwal.subjudul`]

  const baris = semua as Baris[]
  if (!judul || !baris.length) return null

  const bulan = tanggalStringWib().slice(0, 7)
  const hariIni = tanggalHariIniWib()
  const mingguList = hitungMingguBulan(bulan)
  const mingguIni = mingguList.find((m) =>
    m.hari.some((h) => h.getTime() === hariIni.getTime()),
  )
  const pekanBerjalan = mingguIni?.pekan ?? 1

  const rangePerPekan = new Map<number, string[]>()
  for (const m of mingguList) {
    const list = rangePerPekan.get(m.pekan) ?? []
    list.push(`${tanggalPanjang(m.mulai)} - ${tanggalPanjang(m.selesai)}`)
    rangePerPekan.set(m.pekan, list)
  }
  const rentangPekan = (pekan: number) => (rangePerPekan.get(pekan) ?? []).join(', ')

  const barisPekanBerjalan = baris.filter((b) => b.pekan === pekanBerjalan)

  const perHari = URUTAN_HARI.map((hari) => ({
    hari,
    sesi: barisPekanBerjalan.filter((b) => b.hari === hari),
  })).filter((g) => g.sesi.length > 0)

  const kolomPekan = [...new Set(baris.map((b) => b.pekan))].sort((a, b) => a - b)

  return (
    <section id="jadwal-program" className="py-16 px-4 bg-brand-surface">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-brand-primary mb-3">{judul}</h2>
          {subjudul && <p className="text-slate-600">{subjudul}</p>}
          {perHari.length > 0 && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-brand-primary/15 bg-white px-4 py-1.5 text-xs font-semibold text-brand-secondary">
              <CalendarDays className="h-4 w-4" />
              {`Pekan ${pekanBerjalan}${rentangPekan(pekanBerjalan) ? ` - ${rentangPekan(pekanBerjalan)}` : ''}`}
            </p>
          )}
        </div>

        {perHari.length > 0 && (
          <div className="space-y-4">
            {perHari.map(({ hari, sesi }) => (
              <div key={hari} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="font-bold text-brand-primary mb-3">{NAMA_HARI[hari]}</h3>
                <ul className="space-y-2">
                  {sesi.map((s) => (
                    <li
                      key={s.id}
                      className="flex flex-col gap-1 rounded-xl bg-brand-surface/70 px-4 py-3 sm:flex-row sm:items-center sm:gap-4"
                    >
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-800 sm:w-40">
                        <Clock className="h-4 w-4 text-brand-primary" />
                        {`${s.jamMulai} - ${s.jamSelesai}`}
                      </span>
                      <span className="text-sm font-medium text-gray-800">{s.materi}</span>
                      {s.pengajar && <span className="text-sm text-slate-600">{s.pengajar.nama}</span>}
                      <span className="sm:ml-auto inline-flex items-center gap-1.5 rounded-full border border-brand-primary/20 bg-white px-3 py-1 text-xs font-semibold text-brand-secondary">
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
                      {s.catatan && (
                        <span className="text-xs text-slate-500 sm:w-full sm:pl-40">{s.catatan}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {kolomPekan.length > 0 && (
          <details className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <summary className="cursor-pointer text-sm font-semibold text-brand-primary">
              Lihat pola jadwal bulan ini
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
                      <td className="px-3 py-2">Pekan {s.pekan}</td>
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
