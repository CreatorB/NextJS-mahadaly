import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { Bell } from 'lucide-react'
import { TandaiDibacaButton } from './TandaiDibacaButton'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Notifikasi — Admin' }

export default async function AdminNotifikasiPage() {
  const session = await getSession()
  if (!session || session.roleId > 2) redirect('/login')

  const daftar = await prisma.notification.findMany({
    where: { userId: session.userId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
  const belum = daftar.filter((n) => !n.isRead).length

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-brand-primary">
            <Bell className="h-5 w-5" />
            Notifikasi
          </h1>
          <p className="text-sm text-gray-600">Pemberitahuan absensi siswa dan pengajuan izin.</p>
        </div>
        {belum > 0 && <TandaiDibacaButton />}
      </div>

      {daftar.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-center">
          <p className="text-sm text-gray-600">Belum ada notifikasi.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {daftar.map((n) => (
            <li
              key={n.id}
              className={`rounded-xl border p-3 text-sm ${
                n.isRead ? 'border-gray-200 bg-white' : 'border-brand-secondary/40 bg-brand-surface'
              }`}
            >
              <p className="font-semibold text-gray-900">{n.title}</p>
              <p className="text-gray-700">{n.message}</p>
              <p className="mt-1 text-xs text-gray-500">
                {new Date(n.createdAt).toLocaleString('id-ID', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
            </li>
          ))}
        </ul>
      )}

      <Link href="/admin/absensi-siswa" className="inline-block text-sm font-medium text-brand-primary">
        Lihat rekap absensi siswa
      </Link>
    </div>
  )
}
