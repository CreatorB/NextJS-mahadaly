import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { verifyTokenFromRequest } from '@/lib/auth'
import { fail, ok } from '@/types/api'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  try {
    const session = await verifyTokenFromRequest(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const daftar = await prisma.notification.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    })
    const belum = daftar.filter((n) => !n.isRead).length

    return Response.json(
      ok({
        belum,
        daftar: daftar.map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          type: n.type,
          isRead: n.isRead,
          createdAt: n.createdAt.toISOString(),
        })),
      }),
    )
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat memuat notifikasi.'), { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await verifyTokenFromRequest(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const body = (await req.json().catch(() => ({}))) as { id?: number }
    await prisma.notification.updateMany({
      where: { userId: session.userId, isRead: false, ...(body.id ? { id: Number(body.id) } : {}) },
      data: { isRead: true },
    })
    return Response.json(ok(null, 'Notifikasi ditandai dibaca.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menandai notifikasi.'), { status: 500 })
  }
}
