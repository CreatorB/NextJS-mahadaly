import prisma from '@/lib/prisma'

export const TIPE_PENGAJUAN_PEGAWAI = 'pengajuan_pegawai'
export const TIPE_HASIL_PENGAJUAN_PEGAWAI = 'hasil_pengajuan_pegawai'

export async function kirimNotifikasiPegawai(params: {
  pegawaiId: number
  type: string
  title: string
  message: string
}): Promise<boolean> {
  try {
    const pegawai = await prisma.pegawai.findUnique({
      where: { id: params.pegawaiId },
      select: { userId: true },
    })
    if (!pegawai?.userId) return false
    await prisma.notification.create({
      data: {
        userId: pegawai.userId,
        type: params.type,
        title: params.title,
        message: params.message,
      },
    })
    return true
  } catch (e) {
    console.error('Gagal mengirim notifikasi ke pegawai:', e)
    return false
  }
}
