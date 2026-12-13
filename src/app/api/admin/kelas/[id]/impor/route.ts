import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdminApi } from '@/lib/kias-admin'
import { fail, ok } from '@/types/api'
import { catatRiwayat } from '@/lib/riwayat'
import { bacaTabelDariBerkas, bersihkanHeader } from '@/lib/daftar-tools'
import { evaluasiBarisImpor, normalisasiJenisImpor } from '@/lib/absensi-siswa'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 120

type Ctx = { params: Promise<{ id: string }> }

const MAKS_UKURAN = 5 * 1024 * 1024

const HEADER_NAMA = ['nama', 'nama Santri', 'nama santri', 'nama peserta']
const HEADER_NIS = ['nis', 'nisn', 'no induk', 'no. induk', 'no_induk', 'kode registrasi', 'kode Registrasi']
const HEADER_JENIS = ['jenis', 'sistem', 'program', 'sumber']

export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const session = await requireAdminApi(req)
    if (!session) return Response.json(fail('Akses ditolak'), { status: 401 })

    const kelasId = Number((await params).id)
    const kelas = await prisma.kelas.findUnique({ where: { id: kelasId }, select: { id: true, kode: true } })
    if (!kelas) return Response.json(fail('Kelas tidak ditemukan.'), { status: 404 })

    let form: FormData
    try {
      form = await req.formData()
    } catch {
      return Response.json(fail('File Excel belum dipilih.'), { status: 400 })
    }
    const file = form.get('file')
    if (!file || typeof file === 'string') {
      return Response.json(fail('File Excel belum dipilih.'), { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    if (buffer.length === 0) return Response.json(fail('File kosong.'), { status: 400 })
    if (buffer.length > MAKS_UKURAN) {
      return Response.json(fail('Ukuran file maksimal 5 MB.'), { status: 400 })
    }

    const tabel = await bacaTabelDariBerkas(file as File)
    if (tabel.length < 2) {
      return Response.json(fail('File tidak punya baris data. Baris pertama dipakai sebagai header.'), {
        status: 400,
      })
    }

    const header = bersihkanHeader(tabel[0])
    const idxNama = header.findIndex((h) => {
      const l = h.toLowerCase().trim()
      return HEADER_NAMA.includes(l) || HEADER_NAMA.some((a) => l === a)
    })
    if (idxNama < 0) {
      return Response.json(
        fail('Kolom "Nama" tidak ditemukan. Unduh template lalu isi kolom Nama dan NIS.'),
        { status: 400 },
      )
    }

    const idxNis = header.findIndex((h) => {
      const l = h.toLowerCase().trim()
      return HEADER_NIS.includes(l) || HEADER_NIS.some((a) => l.includes(a))
    })
    const idxJenis = header.findIndex((h) => {
      const l = h.toLowerCase().trim()
      return HEADER_JENIS.includes(l) || HEADER_JENIS.some((a) => l.includes(a))
    })

    const adaDiKelas = await prisma.kelasSantri.findMany({
      where: { kelasId },
      select: { siswaId: true, kiasSantriId: true },
    })
    const sudahSantri = new Set<number>(
      adaDiKelas.filter((r) => r.siswaId != null).map((r) => r.siswaId as number),
    )
    const sudahKias = new Set<number>(
      adaDiKelas.filter((r) => r.kiasSantriId != null).map((r) => r.kiasSantriId as number),
    )

    const sudahProses = new Set<string>()
    const berhasil: Array<{ baris: number; nama: string; nis: string }> = []
    const gagal: Array<{ baris: number; nama: string; nis: string; alasan: string }> = []
    const baru: Array<{ siswaId?: number; kiasSantriId?: number }> = []

    for (let i = 1; i < tabel.length; i++) {
      const baris = tabel[i]
      const nomor = i + 1
      const nama = (baris[idxNama] ?? '').trim()
      const nis = idxNis >= 0 ? (baris[idxNis] ?? '').trim() : ''
      const jenisTeks = idxJenis >= 0 ? (baris[idxJenis] ?? '').trim() : ''

      if (!nama && !nis) continue

      const jenis = normalisasiJenisImpor(jenisTeks)
      const targets: Array<'santri' | 'kias'> = jenis ? [jenis] : ['santri', 'kias']
      let ketemu: { sumber: 'santri' | 'kias'; id: number } | null = null

      for (const t of targets) {
        const where = t === 'santri'
          ? {
              OR: [
                ...(nis ? [{ kodeRegistrasi: nis }] : []),
                ...(nis ? [{ nik: nis }] : []),
                { nama },
              ],
            }
          : {
              OR: [
                ...(nis ? [{ nisn: nis }] : []),
                ...(nis ? [{ noInduk: nis }] : []),
                ...(nis ? [{ kodeRegistrasi: nis }] : []),
                { nama },
              ],
            }
        const data = await (t === 'santri'
          ? prisma.santri.findFirst({ where, select: { id: true, nama: true } })
          : prisma.kiasSantri.findFirst({ where, select: { id: true, nama: true } }))
        if (data) {
          ketemu = { sumber: t, id: data.id }
          break
        }
      }

      const keputusan = evaluasiBarisImpor({
        nama,
        nis,
        jenisTeks,
        kandidat: ketemu,
        sudahProses,
        sudahSantri,
        sudahKias,
      })

      if (!keputusan.ok) {
        gagal.push({ baris: nomor, nama, nis, alasan: keputusan.alasan })
        continue
      }

      sudahProses.add(`${keputusan.sumber}:${keputusan.siswaId}`)
      if (keputusan.sumber === 'santri') {
        sudahSantri.add(keputusan.siswaId)
        baru.push({ siswaId: keputusan.siswaId })
      } else {
        sudahKias.add(keputusan.siswaId)
        baru.push({ kiasSantriId: keputusan.siswaId })
      }
      berhasil.push({ baris: nomor, nama, nis })
    }

    if (baru.length) {
      await prisma.kelasSantri.createMany({
        data: baru.map((b) => ({ kelasId, ...b, status: 'aktif' })),
        skipDuplicates: true,
      })
    }

    await catatRiwayat({
      aksi: 'impor-anggota-kelas',
      entitas: 'kelas',
      entitasId: kelasId,
      sesudah: { berhasil: berhasil.length, gagal: gagal.length },
      keterangan: `Impor anggota kelas "${kelas.kode}": ${berhasil.length} berhasil, ${gagal.length} gagal`,
      actorId: session.userId,
      actorNama: session.nama,
    })

    return Response.json(
      ok(
        { berhasil, gagal, namaBerkas: (file as File).name },
        `${berhasil.length} baris berhasil, ${gagal.length} baris gagal.`,
      ),
    )
  } catch (e) {
    console.error(e)
    return Response.json(fail('Terjadi kesalahan saat mengimpor anggota kelas.'), { status: 500 })
  }
}
