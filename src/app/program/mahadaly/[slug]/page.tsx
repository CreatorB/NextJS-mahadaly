import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight, FileText } from 'lucide-react'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import {
  KATEGORI_MAHADALY,
  getHalamanInfoBySlug,
  getHalamanInfoList,
  sanitizeHalamanInfo,
} from '@/lib/halaman-info'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

/**
 * Halaman informasi Ma'had Aly (isi disunting dari panel admin).
 *
 * Contoh URL: /program/mahadaly/profil-mahadaly.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const halaman = await getHalamanInfoBySlug(slug)
  if (!halaman) return { title: 'Halaman tidak ditemukan' }

  const description =
    halaman.ringkasan ?? `Informasi ${halaman.judul} Ma'had Aly Al-Imam Asy-Syathiby.`

  return {
    title: `${halaman.judul} | Ma'had Aly`,
    description,
    alternates: { canonical: `/program/mahadaly/${halaman.slug}` },
    openGraph: {
      title: `${halaman.judul} | Ma'had Aly — Asy-Syathiby`,
      description,
      url: `/program/mahadaly/${halaman.slug}`,
      type: 'article',
      locale: 'id_ID',
      images: [
        {
          url: '/images/mahadalysyathiby-logo-landscape-name-color-trim.png',
          width: 4361,
          height: 1496,
          alt: "Ma'had Aly Al-Imam Asy-Syathiby",
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${halaman.judul} | Ma'had Aly`,
      description,
      images: ['/images/mahadalysyathiby-logo-landscape-name-color-trim.png'],
    },
  }
}

export default async function HalamanInfoMahadalyPage({ params }: Props) {
  const { slug } = await params
  const [halaman, semua] = await Promise.all([
    getHalamanInfoBySlug(slug),
    getHalamanInfoList({ kategori: KATEGORI_MAHADALY, hanyaTampil: true }),
  ])
  if (!halaman || halaman.kategori !== KATEGORI_MAHADALY) notFound()

  const lainnya = semua.filter((h) => h.id !== halaman.id)

  return (
    <>
      <Navbar />
      <main className="bg-white">
        <section className="relative overflow-hidden bg-brand-primary text-white py-12 px-4">
          <div className="absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-brand-accent/20 blur-3xl" />
          <div className="relative max-w-4xl mx-auto">
            <Link
              href="/program/hki#profil-program"
              className="inline-flex items-center gap-2 text-sm text-blue-100 hover:text-white mb-4"
            >
              <ArrowLeft className="h-4 w-4" /> Semua info Ma&apos;had Aly
            </Link>
            <h1 className="text-3xl md:text-4xl font-bold leading-tight">{halaman.judul}</h1>
            {halaman.ringkasan && <p className="mt-3 text-blue-100 max-w-2xl">{halaman.ringkasan}</p>}
          </div>
        </section>

        <section className="py-12 px-4 bg-white">
          <div className="max-w-3xl mx-auto">
            <div
              className="prose-berita"
              dangerouslySetInnerHTML={{ __html: sanitizeHalamanInfo(halaman.konten) }}
            />

            {halaman.updatedAt && (
              <p className="mt-10 border-t border-gray-100 pt-4 text-xs text-gray-400">
                Terakhir diperbarui:{' '}
                {halaman.updatedAt.toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            )}

            {lainnya.length > 0 && (
              <div className="mt-10">
                <h2 className="flex items-center gap-2 text-lg font-bold text-brand-primary mb-4">
                  <FileText className="h-5 w-5" /> Info lain
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {lainnya.map((h) => (
                    <Link
                      key={h.id}
                      href={`/program/mahadaly/${h.slug}`}
                      className="group flex flex-col rounded-xl border border-slate-200 p-4 transition hover:border-brand-secondary hover:shadow-sm"
                    >
                      <span className="font-semibold text-brand-primary text-sm">{h.judul}</span>
                      {h.ringkasan && <span className="mt-1 text-xs text-slate-600">{h.ringkasan}</span>}
                      <span className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-brand-primary">
                        Baca selengkapnya
                        <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
