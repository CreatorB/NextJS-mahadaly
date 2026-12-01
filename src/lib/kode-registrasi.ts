import prisma from '@/lib/prisma'

export async function generateKodeRegistrasi(tahunPsb: string): Promise<string> {
  const now = new Date()
  const yy = String(now.getFullYear()).slice(-2)
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  const count = await prisma.santri.count({ where: { tahunPsb } })
  let urutan = count + 1
  for (;;) {
    const rand = String(Math.floor(Math.random() * 900) + 100) // 100-999, mencegah benturan berbaris
    const kode = `${yy}${mm}${dd}${String(urutan).padStart(3, '0')}${rand}`
    const ada = await prisma.santri.findUnique({
      where: { kodeRegistrasi: kode },
      select: { id: true },
    })
    if (!ada) return kode
    urutan++
    if (urutan > count + 999) return kode
  }
}
