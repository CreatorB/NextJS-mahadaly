import prisma from '@/lib/prisma'
import type { SumberSiswa } from '@/lib/absensi-siswa'

export const TIPE_ABSENSI_SISWA = 'absensi_siswa'
export const TIPE_PENGAJUJAN_SISWA = 'pengajuan_siswa'

export interface IsiNotifikasi {
  type: string
  title: string
  message: string
}

export async function kirimNotifikasiSiswa(params: {
  sumber: SumberSiswa
  siswaId: number
  type: string
  title: string
  message: string
}): Promise<boolean> {
  try {
    if (params.sumber === 'santri') {
      const user = await prisma.user.findUnique({
        where: { siswaId: params.siswaId },
        select: { id: true },
      })
      await prisma.notification.create({
        data: {
          siswaId: params.siswaId,
          userId: user?.id ?? null,
          type: params.type,
          title: params.title,
          message: params.message,
        },
      })
      return true
    }

    const user = await prisma.user.findUnique({
      where: { kiasSantriId: params.siswaId },
      select: { id: true },
    })
    if (!user) return false
    await prisma.kiasNotification.create({
      data: {
        userId: user.id,
        kiasSantriId: params.siswaId,
        type: params.type,
        title: params.title,
        message: params.message,
      },
    })
    return true
  } catch (e) {
    console.error('Gagal mengirim notifikasi ke siswa:', e)
    return false
  }
}

export async function kirimNotifikasiAdmin(params: {
  type: string
  title: string
  message: string
}): Promise<number> {
  try {
    const admin = await prisma.user.findMany({
      where: { roleId: { lte: 2 }, isActive: true },
      select: { id: true },
    })
    if (!admin.length) return 0
    await prisma.notification.createMany({
      data: admin.map((a) => ({
        userId: a.id,
        type: params.type,
        title: params.title,
        message: params.message,
      })),
    })
    return admin.length
  } catch (e) {
    console.error('Gagal mengirim notifikasi ke admin:', e)
    return 0
  }
}

export async function jumlahNotifikasiBelumDibaca(userId: number): Promise<number> {
  return prisma.notification.count({ where: { userId, isRead: false } })
}
