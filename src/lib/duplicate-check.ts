import prisma from '@/lib/prisma'

export async function isDuplicateApplicant(params: {
  nama: string
  noHp: string
  nik?: string | null
  tahunPsb: string
  programId: number
}): Promise<boolean> {
  const nik = params.nik?.trim() || null
  const existing = await prisma.santri.findFirst({
    where: {
      tahunPsb: params.tahunPsb,
      OR: [
        ...(nik ? [{ nik }] : []),
        { nama: params.nama, noHp: params.noHp, programId: params.programId },
      ],
    },
  })
  return existing !== null
}
