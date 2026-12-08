import Image from 'next/image'
import { Image as ImageIcon, Link as LinkIcon } from 'lucide-react'
import { getKontenItems, getKontenMap } from '@/lib/konten'

/**
 * Section "Galeri Foto" untuk halaman program.
 *
 * Isi diambil dari panel admin (tabel `konten_item` grup `galeri`): tiap item
 * boleh memakai berkas gambar yang diunggah admin ATAU tautan foto eksternal.
 * Judul section disunting dari `konten` (grup `galeri`).
 */
export async function GaleriSection({ id = 'galeri' }: { id?: string }) {
  const [konten, foto] = await Promise.all([
    getKontenMap(),
    getKontenItems('galeri', { hanyaTampil: true }),
  ])

  const items = foto
    .map((f) => {
      const berkas = f.fileUrl?.trim() ? f.fileUrl.trim() : null
      const gambar = berkas && berkas.startsWith('/') ? berkas : null
      const tautanRaya = f.url?.trim() ? f.url.trim() : null
      const tautan =
        tautanRaya && /^(https?:\/\/|\/)/i.test(tautanRaya)
          ? tautanRaya
          : berkas && !gambar
            ? berkas
            : null
      return { id: f.id, judul: f.judul, deskripsi: f.deskripsi, gambar, tautan }
    })
    .filter((f) => f.gambar || f.tautan)

  if (!items.length) return null

  return (
    <section id={id} className="py-16 px-4 bg-white">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-3xl font-bold text-brand-primary text-center mb-3">
          {konten['galeri.judul']}
        </h2>
        <p className="text-slate-600 text-center mb-10">{konten['galeri.subjudul']}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((f) => (
            <figure
              key={f.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              {f.gambar ? (
                <div className="relative h-56 w-full">
                  <Image
                    src={f.gambar}
                    alt={f.judul}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-56 w-full items-center justify-center bg-brand-primary/5">
                  <ImageIcon className="h-10 w-10 text-brand-primary/40" />
                </div>
              )}
              <figcaption className="p-4">
                <p className="font-semibold text-brand-primary">{f.judul}</p>
                {f.deskripsi && <p className="mt-1 text-sm text-slate-600">{f.deskripsi}</p>}
                {f.tautan && (
                  <a
                    href={f.tautan}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-brand-primary hover:underline"
                  >
                    <LinkIcon className="h-4 w-4" />
                    Lihat foto
                  </a>
                )}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
