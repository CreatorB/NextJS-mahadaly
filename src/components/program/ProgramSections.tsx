import Link from 'next/link'
import { ArrowRight, FileText, GraduationCap } from 'lucide-react'
import { getKontenItems, getKontenMap } from '@/lib/konten'
import { getHalamanInfoList } from '@/lib/halaman-info'

/**
 * Section "Profil Program": judul, ringkasan, dan tautan ke halaman info lengkap.
 *
 * Judul & ringkasan disunting dari panel admin (tabel `konten`, grup `program`).
 * Daftar halaman info lengkap diambil dari tabel `halaman_info` (kategori KIAS
 * atau MAHADALY) dan bisa disunting di `/admin/info`.
 */
export async function ProgramRingkasanSection({
  slug,
  kategori,
  basePath,
  withCards = true,
}: {
  slug: 'kias' | 'hki'
  kategori: string
  basePath: string
  /** Tampilkan kartu halaman info lengkap (halaman KIAS sudah punya section sendiri). */
  withCards?: boolean
}) {
  const [konten, halamanInfo] = await Promise.all([
    getKontenMap(),
    withCards ? getHalamanInfoList({ kategori, hanyaTampil: true }) : Promise.resolve([]),
  ])

  const judul = konten[`program.${slug}.judul`]
  const ringkasan = konten[`program.${slug}.ringkasan`]
  if (!judul && !ringkasan && (!withCards || !halamanInfo.length)) return null

  return (
    <section id="profil-program" className="py-16 px-4 bg-white">
      <div className="max-w-4xl mx-auto">
        <h2 className="text-3xl font-bold text-brand-primary text-center mb-3">{judul}</h2>
        {ringkasan && (
          <p className="text-slate-600 text-center text-lg max-w-3xl mx-auto mb-10">{ringkasan}</p>
        )}

        {withCards && halamanInfo.length > 0 && (
          <>
            <h3 className="text-xl font-bold text-brand-primary text-center mb-2">
              {konten[`program.${slug}.info.judul`]}
            </h3>
            <p className="text-slate-600 text-center text-sm mb-8">
              {konten[`program.${slug}.info.subjudul`]}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {halamanInfo.map((h) => (
              <Link
                key={h.id}
                href={`${basePath}/${h.slug}`}
                className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-secondary hover:shadow-md"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-primary/10 mb-4">
                  <FileText className="h-5 w-5 text-brand-primary" />
                </span>
                <h3 className="font-bold text-brand-primary mb-2">{h.judul}</h3>
                {h.ringkasan && <p className="text-sm text-slate-600 flex-1">{h.ringkasan}</p>}
                <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand-primary">
                  Baca selengkapnya
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            ))}
            </div>
          </>
        )}
      </div>
    </section>
  )
}

/**
 * Section "Tenaga Pengajar" untuk halaman program.
 *
 * Daftar diambil dari panel admin (tabel `konten_item` grup `pengajar`); kolom
 * jabatan/posisi diisi dari susunan pengurus ma'had.
 */
export async function ProgramPengajarSection({ slug }: { slug: 'kias' | 'hki' }) {
  const [konten, pengajar] = await Promise.all([
    getKontenMap(),
    getKontenItems('pengajar', { hanyaTampil: true }),
  ])

  const judul = konten[`program.${slug}.pengajar.judul`]
  const subjudul = konten[`program.${slug}.pengajar.subjudul`]
  if (!judul || !pengajar.length) return null

  return (
    <section id="pengajar-program" className="py-16 px-4 bg-brand-surface">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-brand-primary mb-3">{judul}</h2>
          <p className="text-slate-600">{subjudul}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {pengajar.map((p, i) => (
            <div
              key={p.id}
              className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm flex items-center gap-3"
            >
              <div className="bg-brand-primary/10 rounded-full w-10 h-10 flex items-center justify-center shrink-0">
                <GraduationCap className="h-5 w-5 text-brand-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-800">{p.judul}</p>
                {p.deskripsi && <p className="text-xs text-slate-500">{p.deskripsi}</p>}
              </div>
              <span className="sr-only">{i + 1}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
