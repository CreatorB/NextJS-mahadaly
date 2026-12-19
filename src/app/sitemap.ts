import type { MetadataRoute } from 'next'
import prisma from '@/lib/prisma'
import { getCatalogSlugs } from '@/lib/program-catalog'
import { KATEGORI_KIAS, KATEGORI_MAHADALY } from '@/lib/halaman-info-shared'

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://mahadaly.syathiby.id'

// Sitemap butuh data terbaru (katalog program, berita, event) → render per request,
// bukan saat build (build di CI tidak punya akses ke database).
export const dynamic = 'force-dynamic'

/**
 * Sitemap publik. Halaman yang butuh login / admin tidak ikut (robots.txt juga
 * memblokirnya), supaya crawler tidak.Index halaman kosong.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()

  const statis: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE_URL}/psb`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${BASE_URL}/profil`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/visi-misi`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/berita`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${BASE_URL}/events`, changeFrequency: 'weekly', priority: 0.8 },
    // CATATAN: /kias tidak ikut karena sudah 308-redirect ke /program/kias.
    // URL hasil redirect tidak boleh masuk sitemap (menyebar sinyal redirect).
  ]

  let programUrls: MetadataRoute.Sitemap = []
  try {
    const slugs = await getCatalogSlugs()
    programUrls = slugs.map((slug) => ({
      url: `${BASE_URL}/program/${slug}`,
      changeFrequency: 'weekly',
      priority: 0.9,
    }))
  } catch {
    // katalog belum terisi — sitemap tetap valid
  }

  let beritaUrls: MetadataRoute.Sitemap = []
  try {
    const posts = await prisma.post.findMany({
      // Artikel terjadwal belum boleh masuk sitemap; yang "tanpa index" juga.
      where: { status: 'published', publishedAt: { lte: now }, noindex: false },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 500,
    })
    beritaUrls = posts.map((p) => ({
      url: `${BASE_URL}/berita/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: 'monthly',
      priority: 0.6,
    }))
  } catch {
    // database belum siap
  }

  let arsipKategoriUrls: MetadataRoute.Sitemap = []
  try {
    const kategori = await prisma.postKategori.findMany({
      where: { tampil: true },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    })
    arsipKategoriUrls = kategori.map((k) => ({
      url: `${BASE_URL}/berita/kategori/${k.slug}`,
      lastModified: k.updatedAt,
      changeFrequency: 'weekly',
      priority: 0.7,
    }))
  } catch {
    // database belum siap
  }

  let arsipTagUrls: MetadataRoute.Sitemap = []
  try {
    const tag = await prisma.postTag.findMany({
      where: { posts: { some: { post: { status: 'published', publishedAt: { lte: now }, noindex: false } } } },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    })
    arsipTagUrls = tag.map((t) => ({
      url: `${BASE_URL}/berita/tag/${t.slug}`,
      lastModified: t.updatedAt,
      changeFrequency: 'monthly',
      priority: 0.5,
    }))
  } catch {
    // database belum siap
  }

  let eventUrls: MetadataRoute.Sitemap = []
  try {
    const events = await prisma.event.findMany({
      where: { status: 'published' },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    })
    eventUrls = events.map((e) => ({
      url: `${BASE_URL}/events/${e.slug}`,
      lastModified: e.updatedAt,
      changeFrequency: 'monthly',
      priority: 0.6,
    }))
  } catch {
    // database belum siap
  }

  let infoUrls: MetadataRoute.Sitemap = []
  try {
    const halPages = await prisma.halamanInfo.findMany({
      where: { kategori: { in: [KATEGORI_KIAS, KATEGORI_MAHADALY] }, tampil: true },
      select: { slug: true, kategori: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    })
    infoUrls = halPages.map((h) => ({
      url: `${BASE_URL}/${h.kategori === KATEGORI_MAHADALY ? 'program/mahadaly' : 'program/kias'}/${h.slug}`,
      lastModified: h.updatedAt,
      changeFrequency: 'monthly',
      priority: 0.6,
    }))
  } catch {
    // database belum siap
  }

  let kiasJenisUrls: MetadataRoute.Sitemap = []
  try {
    const jenisList = await prisma.kiasJenisProgram.findMany({
      where: { programs: { some: { statusPsb: 'Buka' } } },
      select: { slug: true, updatedAt: true },
      orderBy: [{ urutan: 'asc' }, { id: 'asc' }],
    })
    kiasJenisUrls = jenisList.map((j) => ({
      url: `${BASE_URL}/kias/${j.slug}`,
      lastModified: j.updatedAt,
      changeFrequency: 'monthly',
      priority: 0.7,
    }))
  } catch {
    // database belum siap
  }

  return [
    ...statis,
    ...programUrls,
    ...beritaUrls,
    ...arsipKategoriUrls,
    ...arsipTagUrls,
    ...eventUrls,
    ...infoUrls,
    ...kiasJenisUrls,
  ]
}
