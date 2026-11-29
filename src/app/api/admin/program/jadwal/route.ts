import { NextRequest } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { ok, fail } from '@/types/api'
import { requireAdminApi } from '@/lib/kias-admin'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * PUT /api/admin/program/jadwal
 * Ubah jadwal kelas HKI (tempat, hari, waktu, durasi, persyaratan) + status buka/tutup.
 * Nama program tetap dikelola superadmin lewat /api/admin/program.
 */
export async function PUT(req: NextRequest) {
  if (!(await requireAdminApi(req))) return Response.json(fail('Akses ditolak'), { status: 401 })

  const body = z
    .object({
      id: z.coerce.number().int().positive(),
      statusPsb: z.enum(['Buka', 'Tutup']).optional(),
      hariBelajar: z.string().trim().max(191).optional().nullable(),
      waktuBelajar: z.string().trim().max(191).optional().nullable(),
      tempatBelajar: z.string().trim().max(191).optional().nullable(),
      durasiBelajar: z
        .union([z.literal(''), z.null(), z.coerce.number().int().min(0).max(20)])
        .optional()
        .transform((v) => (v === '' || v == null ? null : v)),
      persyaratan: z.string().trim().max(191).optional().nullable(),
    })
    .safeParse(await req.json().catch(() => ({})))

  if (!body.success) return Response.json(fail('Data tidak valid'), { status: 422 })

  const { id, ...sisa } = body.data
  const data: Record<string, unknown> = {}
  if (sisa.statusPsb !== undefined) data.statusPsb = sisa.statusPsb
  if (sisa.hariBelajar !== undefined) data.hariBelajar = sisa.hariBelajar || null
  if (sisa.waktuBelajar !== undefined) data.waktuBelajar = sisa.waktuBelajar || null
  if (sisa.tempatBelajar !== undefined) data.tempatBelajar = sisa.tempatBelajar || null
  if (sisa.durasiBelajar !== undefined) data.durasiBelajar = sisa.durasiBelajar
  if (sisa.persyaratan !== undefined) data.persyaratan = sisa.persyaratan || null

  const program = await prisma.program.update({ where: { id }, data })
  return Response.json(ok(program, 'Jadwal kelas diperbarui'))
}
