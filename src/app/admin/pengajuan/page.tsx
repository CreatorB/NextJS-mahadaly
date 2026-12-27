import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { PengajuanClient } from './PengajuanClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Pengajuan Izin — Admin' }

export default async function AdminPengajuanPage() {
  const session = await getSession()
  if (!session || session.roleId > 2) redirect('/login')

  const totalPending = await prisma.pengajuan.count({ where: { status: 'menunggu' } })

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-primary">Pengajuan Izin / Sakit / Cuti</h1>
          <p className="text-sm text-gray-500">
            Antrean persetujuan pengajuan dari pegawai.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/absen"
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Absen Kerja
          </Link>
          <Link
            href="/admin/dashboard"
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Dashboard
          </Link>
        </div>
      </div>

      <PengajuanClient totalPendingAwal={totalPending} />
    </div>
  )
}
