import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import { rosterKelas, sumberDariRef, susunAnggotaRoster } from '@/lib/absensi-siswa'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Ctx = { params: Promise<{ id: string }> }

interface Body {
  anggota?: Array<{ sumber?: string; id?: number }>
  sumber?: string
  siswaId?: number
}

export async function GET(req: NextRequest, { params }: Ctx) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const id = Number((await params).id)
    const kelas = await prisma.kelas.findUnique({ where: { id }, select: { id: true, kode: true } })
    if (!kelas) return Response.json(fail('Kelas tidak ditemukan.'), { status: 404 })

    const roster = await rosterKelas(id)
    return Response.json(ok({ roster }))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat memuat roster.'), { status: 500 })
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const kelasId = Number((await params).id)
    const kelas = await prisma.kelas.findUnique({ where: { id: kelasId }, select: { id: true, kode: true } })
    if (!kelas) return Response.json(fail('Kelas tidak ditemukan.'), { status: 404 })

    const body = (await req.json().catch(() => ({}))) as Body
    const mentah = Array.isArray(body.anggota) && body.anggota.length
      ? body.anggota
      : body.siswaId
        ? [{ sumber: body.sumber, id: body.siswaId }]
        : []

    if (!mentah.length) {
      return Response.json(fail('Pilih minimal satu Santri untuk ditambahkan.'), { status: 400 })
    }

    const sudah = await prisma.kelasSantri.findMany({
      where: { kelasId },
      select: { id: true, siswaId: true, kiasSantriId: true },
    })
    const sudahSantri = new Set<number>(
      sudah.filter((r) => r.siswaId != null).map((r) => r.siswaId as number),
    )
    const sudahKias = new Set<number>(
      sudah.filter((r) => r.kiasSantriId != null).map((r) => r.kiasSantriId as number),
    )

    const idSantri = mentah
      .filter((a) => sumberDariRef(a.sumber) === 'santri')
      .map((a) => Number(a.id))
      .filter((n) => Number.isFinite(n) && n > 0)
    const idKias = mentah
      .filter((a) => sumberDariRef(a.sumber) === 'kias')
      .map((a) => Number(a.id))
      .filter((n) => Number.isFinite(n) && n > 0)

    const [adaSantri, adaKias] = await Promise.all([
      idSantri.length
        ? prisma.santri.findMany({ where: { id: { in: idSantri } }, select: { id: true } })
        : Promise.resolve([]),
      idKias.length
        ? prisma.kiasSantri.findMany({ where: { id: { in: idKias } }, select: { id: true } })
        : Promise.resolve([]),
    ])

    const hasil = susunAnggotaRoster({
      mentah,
      sudahSantri,
      sudahKias,
      dikenalSantri: new Set(adaSantri.map((s) => s.id)),
      dikenalKias: new Set(adaKias.map((s) => s.id)),
    })

    const baru = hasil.baru.map((b) =>
      b.sumber === 'santri' ? { siswaId: b.siswaId } : { kiasSantriId: b.siswaId },
    )

    if (baru.length) {
      await prisma.kelasSantri.createMany({
        data: baru.map((b) => ({ kelasId, ...b, status: 'aktif' })),
        skipDuplicates: true,
      })
    }

    await catatRiwayat({
      aksi: 'tambah-anggota-kelas',
      entitas: 'kelas',
      entitasId: kelasId,
      sesudah: { jumlah: baru.length, gagal: hasil.gagal.length },
      keterangan: `${baru.length} Santri ditambahkan ke kelas "${kelas.kode}"`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    const pesan = baru.length
      ? `${baru.length} Santri ditambahkan ke kelas "${kelas.kode}".`
      : 'Tidak ada Santri baru yang ditambahkan.'
    return Response.json(ok({ ditambah: baru.length, gagal: hasil.gagal }, pesan))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menambah anggota kelas.'), { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const { id } = await params
    const kelasId = Number(id)
    const rosterId = Number(req.nextUrl.searchParams.get('rosterId'))

    if (!Number.isFinite(kelasId) || !Number.isFinite(rosterId)) {
      return Response.json(fail('Anggota kelas tidak ditemukan.'), { status: 404 })
    }

    const baris = await prisma.kelasSantri.findFirst({ where: { id: rosterId, kelasId } })
    if (!baris) return Response.json(fail('Anggota kelas tidak ditemukan.'), { status: 404 })

    await prisma.kelasSantri.delete({ where: { id: rosterId } })

    await catatRiwayat({
      aksi: 'hapus-anggota-kelas',
      entitas: 'kelas',
      entitasId: kelasId,
      sebelum: { rosterId, siswaId: baris.siswaId, kiasSantriId: baris.kiasSantriId },
      keterangan: 'Anggota kelas dihapus dari roster',
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(ok({ rosterId }, 'Santri dihapus dari roster kelas.'))
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat menghapus anggota kelas.'), { status: 500 })
  }
}
