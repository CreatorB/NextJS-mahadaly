import prisma from '@/lib/prisma'

export interface KelasWali {
  id: number
  kode: string
  nama: string
  prodi: string | null
}

export async function ambilPegawaiDariAkun(userId: number) {
  return prisma.pegawai.findUnique({
    where: { userId },
    select: { id: true, nama: true, jabatan: true },
  })
}

export async function kelasUntukWali(pegawaiId: number): Promise<KelasWali[]> {
  const kelas = await prisma.kelas.findMany({
    where: { waliId: pegawaiId },
    select: { id: true, kode: true, nama: true, prodi: true },
    orderBy: [{ kode: 'asc' }, { id: 'asc' }],
  })
  return kelas
}

export async function kelasIdsUntukWali(pegawaiId: number): Promise<number[]> {
  const kelas = await kelasUntukWali(pegawaiId)
  return kelas.map((k) => k.id)
}
