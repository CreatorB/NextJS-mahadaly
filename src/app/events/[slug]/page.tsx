import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import prisma from '@/lib/prisma'
import { toPlainText } from '@/lib/berita'
import { APP_BASE_URL, SITE_NAME } from '@/lib/berita-seo'
import { eventImages, eventImageUrl, eventVenue, isEventRegistrationOpen } from '@/lib/events'
import { EventDetail } from '@/components/events/EventDetail'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

const getEvent = (slug: string) => prisma.event.findFirst({ where: { slug, status: { in: ['published', 'closed'] } } })

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = await getEvent((await params).slug)
  if (!e) return { title: 'Event tidak ditemukan' }
  const img = eventImages(e.images)[0]
  const description = toPlainText(e.content).slice(0, 160)
  return {
    title: e.title,
    description,
    alternates: { canonical: `/events/${e.slug}` },
    openGraph: {
      title: e.title,
      description,
      url: `/events/${e.slug}`,
      siteName: SITE_NAME,
      images: img ? [eventImageUrl(img)] : undefined,
    },
  }
}

export default async function EventPage({ params }: Props) {
  const event = await getEvent((await params).slug)
  if (!event) notFound()
  const open = isEventRegistrationOpen(event)

  const gambar = eventImages(event.images)[0]
  const deskripsi = toPlainText(event.content).slice(0, 300)
  const url = `${APP_BASE_URL}/events/${event.slug}`
  const regStart = event.registrationStart ?? new Date(event.startDate.getTime() - 30 * 86400000)
  const venue = eventVenue(event.content)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: deskripsi,
    url,
    startDate: event.startDate.toISOString(),
    endDate: event.endDate.toISOString(),
    eventStatus: event.endDate < new Date()
      ? 'https://schema.org/EventCompleted'
      : 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    inLanguage: 'id-ID',
    ...(gambar ? { image: [`${APP_BASE_URL}${eventImageUrl(gambar)}`] } : {}),
    location: venue
      ? {
          '@type': 'Place',
          name: venue,
          address: {
            '@type': 'PostalAddress',
            addressLocality: 'Cileungsi',
            addressRegion: 'Jawa Barat',
            addressCountry: 'ID',
          },
        }
      : {
          '@type': 'Place',
          name: SITE_NAME,
          address: {
            '@type': 'PostalAddress',
            streetAddress: 'Kp. Tengah RT 001 RW 005 (Komplek Mahad Imam Syathiby)',
            addressLocality: 'Cileungsi',
            addressRegion: 'Jawa Barat',
            postalCode: '16820',
            addressCountry: 'ID',
          },
        },
    organizer: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: APP_BASE_URL,
    },
    offers: {
      '@type': 'Offer',
      url,
      price: event.isPaid ? event.price : 0,
      priceCurrency: 'IDR',
      availability: open
        ? 'https://schema.org/InStock'
        : new Date() < regStart
          ? 'https://schema.org/PreOrder'
          : 'https://schema.org/SoldOut',
      validFrom: regStart.toISOString(),
    },
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <EventDetail event={event} open={open} />
    </>
  )
}
