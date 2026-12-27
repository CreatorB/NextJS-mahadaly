'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { MapPin, Wifi, Video, CheckCircle2, Clock, LogIn, LogOut, CalendarOff, Loader2, TriangleAlert, Bell } from 'lucide-react'
import { LABEL_METODE } from '@/lib/metode-absensi'
import { LABEL_LIBUR_SESI } from '@/lib/libur'
import { tanggalStringWib } from '@/lib/wib'

export interface BarisAbsensi {
  id: number
  tanggal: string
  jamMasuk: string | null
  jamPulang: string | null
  metode: string | null
  jarakMeter: number | null
  status: string
  keterangan: string | null
}

export interface PengaturanView {
  jamMasuk: string
  jamPulang: string
  toleransiMenit: number
  radiusMeter: number
  namaShift?: string | null
}

export interface PengajuanView {
  id: number
  jenis: string
  tanggalMulai: string
  tanggalSelesai: string
  keterangan: string
  status: string
  alasanVerifikasi: string | null
}

export interface JadwalView {
  jamMulai: string
  jamSelesai: string
  judul: string
  sub: string | null
  daring: boolean
}

export interface NotifikasiView {
  id: number
  title: string
  message: string
  type: string
}

interface Props {
  nama: string
  jabatan: string | null
  pengaturan: PengaturanView
  hariIni: BarisAbsensi | null
  riwayat: BarisAbsensi[]
  pengajuan: PengajuanView[]
  notifikasi: NotifikasiView[]
  absenDaring: boolean
  jadwal: JadwalView[]
  libur: string | null
}

type Metode = 'gps' | 'wifi' | 'daring'
type JenisPengajuan = 'izin' | 'sakit' | 'cuti'

const STATUS_LABEL: Record<string, string> = {
  hadir: 'Hadir',
  telat: 'Telat',
  izin: 'Izin',
  sakit: 'Sakit',
  cuti: 'Cuti',
  alpa: 'Alpa',
}

const JENIS_LABEL: Record<string, string> = {
  izin: 'Izin',
  sakit: 'Sakit',
  cuti: 'Cuti',
}

const STATUS_PENGAJUAN_LABEL: Record<string, string> = {
  menunggu: 'Menunggu persetujuan',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
  dibatalkan: 'Dibatalkan',
}

/** Status yang menandai hari ini sudah diizinkan (tidak bisa absen / ajukan lagi). */
const STATUS_TERTUTUP = ['izin', 'sakit', 'cuti']

const TIPE_HASIL_PENGAJUAN = 'hasil_pengajuan_pegawai'

function warnaNotifikasi(n: NotifikasiView): string {
  if (n.type !== TIPE_HASIL_PENGAJUAN) {
    return 'border-gray-100 bg-white text-gray-800'
  }
  return n.title.toLowerCase().includes('ditolak')
    ? 'border-rose-100 bg-rose-50 text-rose-900'
    : 'border-emerald-100 bg-emerald-50 text-emerald-900'
}

function jamWib(iso: string | null): string {
  if (!iso) return '-'
  return new Date(iso).toLocaleTimeString('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function tanggalPanjang(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function AbsenClient({
  nama,
  jabatan,
  pengaturan,
  hariIni,
  riwayat,
  pengajuan,
  notifikasi,
  absenDaring,
  jadwal,
  libur,
}: Props) {
  const router = useRouter()
  const [metode, setMetode] = useState<Metode>('gps')
  const [loading, setLoading] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [jenis, setJenis] = useState<JenisPengajuan>('izin')
  const [tanggalMulai, setTanggalMulai] = useState(tanggalStringWib())
  const [tanggalSelesai, setTanggalSelesai] = useState(tanggalStringWib())
  const [alasan, setAlasan] = useState('')
  const [daftarPengajuan, setDaftarPengajuan] = useState<PengajuanView[]>(pengajuan)
  const [propPengajuan, setPropPengajuan] = useState(pengajuan)
  const statusRef = useRef<Record<number, string>>(
    Object.fromEntries(pengajuan.map((p) => [p.id, p.status])),
  )
  const sedangMemuat = useRef(false)

  if (propPengajuan !== pengajuan) {
    setPropPengajuan(pengajuan)
    setDaftarPengajuan(pengajuan)
  }

  const sudahMasuk = Boolean(hariIni?.jamMasuk)
  const sudahPulang = Boolean(hariIni?.jamPulang)
  const hariTertutup = STATUS_TERTUTUP.includes(hariIni?.status ?? '')
  const [konfirmasi, setKonfirmasi] = useState<{ jam: string; metode: Metode } | null>(null)
  const labelTombol = useMemo(() => {
    if (!sudahMasuk) return 'Absen Masuk'
    if (!sudahPulang) return 'Absen Pulang'
    return 'Absen Hari Ini Selesai'
  }, [sudahMasuk, sudahPulang])
  const warnaTombol = !sudahMasuk
    ? 'bg-emerald-600 text-emerald-950 hover:bg-emerald-500'
    : 'bg-amber-500 text-amber-950 hover:bg-amber-400'

  const muatStatusPengajuan = useCallback(async () => {
    if (sedangMemuat.current) return
    if (document.visibilityState === 'hidden') return
    sedangMemuat.current = true
    try {
      const res = await fetch('/api/absen/pengajuan', { cache: 'no-store' })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success) return
      const daftar: PengajuanView[] = (json.data?.pengajuan ?? []).map(
        (p: {
          id: number
          jenis: string
          tanggalMulai: string
          tanggalSelesai: string
          keterangan: string
          status: string
          alasanVerifikasi: string | null
        }) => ({
          id: p.id,
          jenis: p.jenis,
          tanggalMulai: p.tanggalMulai,
          tanggalSelesai: p.tanggalSelesai,
          keterangan: p.keterangan,
          status: p.status,
          alasanVerifikasi: p.alasanVerifikasi,
        }),
      )
      const berubah = daftar.find(
        (p) => statusRef.current[p.id] && statusRef.current[p.id] !== p.status,
      )
      daftar.forEach((p) => {
        statusRef.current[p.id] = p.status
      })
      setDaftarPengajuan(daftar)
      if (berubah) {
        toast.success(
          `Pengajuan Anda ${STATUS_PENGAJUAN_LABEL[berubah.status] ?? berubah.status}.`,
        )
        router.refresh()
      }
    } catch {
      return
    } finally {
      sedangMemuat.current = false
    }
  }, [router])

  useEffect(() => {
    const timer = setInterval(() => void muatStatusPengajuan(), 60000)
    const saatTerlihat = () => {
      if (document.visibilityState === 'visible') void muatStatusPengajuan()
    }
    document.addEventListener('visibilitychange', saatTerlihat)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', saatTerlihat)
    }
  }, [muatStatusPengajuan])

  const tandaiDibaca = async () => {
    const ids = notifikasi.map((n) => n.id)
    if (ids.length === 0) return
    try {
      const res = await fetch('/api/admin/notifikasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success) {
        toast.error(json?.message ?? 'Notifikasi tidak bisa ditandai dibaca.')
        return
      }
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Terjadi kesalahan jaringan.')
    }
  }

  const ambilGps = (): Promise<{ lat: number; lon: number }> =>
    new Promise((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        reject(new Error('Perangkat ini tidak mendukung GPS. Pilih metode Wi-Fi.'))
        return
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        (err) => {
          const pesan =
            err.code === err.PERMISSION_DENIED
              ? 'Izin lokasi ditolak. Aktifkan izin lokasi browser lalu coba lagi.'
              : err.code === err.TIMEOUT
                ? 'GPS tidak merespons. Coba lagi di area terbuka.'
                : 'Lokasi tidak bisa dibaca. Pastikan GPS perangkat aktif.'
          reject(new Error(pesan))
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      )
    })

  const ambilIp = async (): Promise<string> => {
    const res = await fetch('https://api.ipify.org?format=json', { cache: 'no-store' })
    if (!res.ok) throw new Error('Gagal membaca IP publik.')
    const data = (await res.json()) as { ip?: string }
    if (!data.ip) throw new Error('Gagal membaca IP publik.')
    return data.ip
  }

  const kirim = async (payload: { metode: Metode; latitude?: number; longitude?: number; ip?: string }) => {
    setLoading(true)
    try {
      const res = await fetch('/api/absen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        toast.error(data?.message ?? 'Absen gagal disimpan.')
        return
      }
      toast.success(data.message ?? 'Absen tersimpan.')
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Terjadi kesalahan jaringan.')
    } finally {
      setLoading(false)
    }
  }

  const handleAbsen = async () => {
    if (loading || sudahPulang) return
    setLoading(true)
    try {
      if (metode === 'gps') {
        const { lat, lon } = await ambilGps()
        await kirim({ metode: 'gps', latitude: lat, longitude: lon })
      } else if (metode === 'wifi') {
        const ip = await ambilIp()
        await kirim({ metode: 'wifi', ip })
      } else {
        await kirim({ metode: 'daring' })
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Terjadi kesalahan.')
      setLoading(false)
    }
  }

  const handlePengajuan = async () => {
    if (alasan.trim().length < 3) {
      toast.error('Tuliskan keterangan (minimal 3 karakter).')
      return
    }
    if (tanggalSelesai < tanggalMulai) {
      toast.error('Tanggal selesai tidak boleh sebelum tanggal mulai.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/absen/pengajuan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jenis,
          tanggalMulai,
          tanggalSelesai,
          keterangan: alasan.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        toast.error(data?.message ?? 'Pengajuan gagal dikirim.')
        return
      }
      toast.success(data.message ?? 'Pengajuan terkirim.')
      setFormOpen(false)
      setAlasan('')
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Terjadi kesalahan jaringan.')
    } finally {
      setLoading(false)
    }
  }

  const batalkan = async (id: number) => {
    if (!confirm('Batalkan pengajuan ini?')) return
    setLoading(true)
    try {
      const res = await fetch('/api/absen/pengajuan', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        toast.error(data?.message ?? 'Pengajuan tidak bisa dibatalkan.')
        return
      }
      toast.success(data.message ?? 'Pengajuan dibatalkan.')
      statusRef.current[id] = 'dibatalkan'
      setDaftarPengajuan((d) => d.map((p) => (p.id === id ? { ...p, status: 'dibatalkan' } : p)))
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Terjadi kesalahan jaringan.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-brand-primary">Absen Kerja</h1>
        <p className="text-sm text-gray-500">
          {nama}
          {jabatan ? ` · ${jabatan}` : ''}
        </p>
      </div>

      {notifikasi.length > 0 && (
        <div className="space-y-2">
          {notifikasi.map((n) => (
            <div
              key={n.id}
              className={`flex items-start gap-3 rounded-2xl border p-4 shadow-sm ${warnaNotifikasi(n)}`}
            >
              <Bell className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{n.title}</p>
                <p className="text-sm">{n.message}</p>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => void tandaiDibaca()}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Tandai sudah dibaca
          </button>
        </div>
      )}

      {/* Kartu status hari ini */}
      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-gray-500">{tanggalPanjang(hariIni?.tanggal ?? tanggalStringWib())}</p>
            {libur && (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1.5 text-sm font-medium text-rose-800">
                <CalendarOff className="h-4 w-4" />
                {LABEL_LIBUR_SESI}
              </span>
            )}
            <p className="mt-1 text-lg font-semibold text-gray-900">
              Jam kerja: {pengaturan.jamMasuk.slice(0, 5)} - {pengaturan.jamPulang.slice(0, 5)} WIB
              <span className="ml-2 text-sm font-normal text-gray-500">
                (toleransi telat {pengaturan.toleransiMenit} menit)
              </span>
              {pengaturan.namaShift && (
                <span className="ml-2 text-sm font-normal text-brand-primary">{pengaturan.namaShift}</span>
              )}
            </p>
          </div>
          {hariIni ? (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${
                hariIni.status === 'telat'
                  ? 'bg-amber-100 text-amber-800'
                  : STATUS_TERTUTUP.includes(hariIni.status)
                    ? 'bg-blue-100 text-blue-800'
                    : hariIni.status === 'alpa'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {STATUS_TERTUTUP.includes(hariIni.status) ? (
                <CalendarOff className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {STATUS_LABEL[hariIni.status] ?? hariIni.status}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-600">
              <Clock className="h-4 w-4" />
              Belum absen
            </span>
          )}
        </div>

        {(sudahMasuk || sudahPulang) && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-emerald-50 p-3">
              <p className="text-xs text-emerald-700">Jam Masuk</p>
              <p className="text-lg font-semibold text-emerald-900">{jamWib(hariIni?.jamMasuk ?? null)}</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-3">
              <p className="text-xs text-amber-700">Jam Pulang</p>
              <p className="text-lg font-semibold text-amber-900">{jamWib(hariIni?.jamPulang ?? null)}</p>
            </div>
            <div className="rounded-xl bg-brand-surface p-3">
              <p className="text-xs text-gray-500">Metode</p>
              <p className="text-lg font-semibold text-gray-900">
                {hariIni?.metode ? (LABEL_METODE[hariIni.metode] ?? '-') : '-'}
              </p>
            </div>
            <div className="rounded-xl bg-brand-surface p-3">
              <p className="text-xs text-gray-500">Jarak ke Ma&apos;had</p>
              <p className="text-lg font-semibold text-gray-900">
                {hariIni?.jarakMeter != null ? `${hariIni.jarakMeter} m` : '-'}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-gray-900">Jadwal hari ini</h2>
          {libur && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1.5 text-sm font-medium text-rose-800">
              <CalendarOff className="h-4 w-4" />
              {LABEL_LIBUR_SESI}
            </span>
          )}
        </div>
        {libur ? (
          <p className="mt-2 text-sm text-gray-600">
            Hari libur: {libur}. Sesi hari ini tidak dijalankan.
          </p>
        ) : jadwal.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">Tidak ada jadwal hari ini.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {jadwal.map((j, i) => (
              <li
                key={`${j.jamMulai}-${j.judul}-${i}`}
                className="flex flex-wrap items-center gap-3 rounded-xl bg-brand-surface px-3 py-2"
              >
                <span className="text-sm font-semibold text-gray-900">
                  {j.jamMulai}-{j.jamSelesai}
                </span>
                <span className="text-sm text-gray-800">{j.judul}</span>
                {j.sub ? <span className="text-xs text-gray-500">{j.sub}</span> : null}
                {j.daring ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-primary/10 px-2 py-0.5 text-xs font-medium text-brand-primary">
                    <Video className="h-3 w-3" /> Daring
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Metode absen */}
      {!sudahPulang && !hariTertutup && (
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm space-y-4">
          <div>
            <h2 className="font-semibold text-gray-900">Metode absen</h2>
            <p className="text-sm text-gray-500">
              Pilih salah satu. GPS memakai lokasi perangkat, Wi-Fi memakai jaringan ma&apos;had
              {absenDaring ? ', Daring untuk pengajar online tanpa pengecekan lokasi.' : '.'}
            </p>
          </div>

          <div className={`grid gap-3 ${absenDaring ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            <button
              type="button"
              onClick={() => setMetode('gps')}
              className={`flex items-start gap-3 rounded-xl border-2 p-4 text-left transition ${
                metode === 'gps'
                  ? 'border-brand-primary bg-brand-surface'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <MapPin className="mt-0.5 h-5 w-5 text-brand-primary" />
              <span>
                <span className="block font-medium text-gray-900">GPS</span>
                <span className="block text-sm text-gray-500">
                  Harus dalam radius {pengaturan.radiusMeter} meter dari titik ma&apos;had.
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMetode('wifi')}
              className={`flex items-start gap-3 rounded-xl border-2 p-4 text-left transition ${
                metode === 'wifi'
                  ? 'border-brand-primary bg-brand-surface'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <Wifi className="mt-0.5 h-5 w-5 text-brand-primary" />
              <span>
                <span className="block font-medium text-gray-900">Wi-Fi Ma&apos;had</span>
                <span className="block text-sm text-gray-500">
                  Harus terhubung ke jaringan Wi-Fi ma&apos;had.
                </span>
              </span>
            </button>

            {absenDaring && (
              <button
                type="button"
                onClick={() => setMetode('daring')}
                className={`flex items-start gap-3 rounded-xl border-2 p-4 text-left transition ${
                  metode === 'daring'
                    ? 'border-brand-primary bg-brand-surface'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <Video className="mt-0.5 h-5 w-5 text-brand-primary" />
                <span>
                  <span className="block font-medium text-gray-900">Daring (Online)</span>
                  <span className="block text-sm text-gray-500">
                    Untuk pengajar online. Tanpa pengecekan lokasi.
                  </span>
                </span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="w-full">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${
                  sudahMasuk ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {sudahMasuk ? (
                  <>
                    <LogOut className="h-4 w-4" /> Langkah 2 dari 2 - absen pulang
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" /> Langkah 1 dari 2 - absen masuk
                  </>
                )}
              </span>
            </div>
            <button
              onClick={() =>
                setKonfirmasi({
                  jam: jamWib(new Date().toISOString()),
                  metode,
                })
              }
              disabled={loading}
              className={`inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold transition disabled:opacity-60 ${warnaTombol}`}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : sudahMasuk ? (
                <LogOut className="h-4 w-4" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              {labelTombol}
            </button>
            <p className="w-full text-xs text-gray-500">
              {sudahMasuk
                ? 'Tombol oranye untuk absen pulang. Setelah absen pulang, absen hari ini selesai.'
                : 'Tombol hijau untuk absen masuk. Setelah absen masuk, tombol berubah oranye untuk absen pulang.'}
            </p>
          </div>

          <p className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              GPS memerlukan izin lokasi browser. Bila memakai Wi-Fi, pastikan perangkat terhubung ke
              Wi-Fi ma&apos;had (bukan data seluler / tethering).
            </span>
          </p>
        </div>
      )}

      {/* Pengajuan izin / sakit / cuti */}
      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm space-y-4">
        <div>
          <h2 className="font-semibold text-gray-900">Pengajuan Izin / Sakit / Cuti</h2>
          <p className="text-sm text-gray-500">
            Pengajuan menunggu persetujuan admin. Setelah disetujui, catatan izin / sakit / cuti
            otomatis masuk ke rekap absensi.
          </p>
        </div>

        {hariTertutup ? (
          <p className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
            Hari ini tercatat sebagai <b>{STATUS_LABEL[hariIni?.status ?? ''] ?? hariIni?.status}</b>{' '}
            sehingga absen dan pengajuan baru tidak diizinkan.
          </p>
        ) : (
          <button
            onClick={() => setFormOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
          >
            <CalendarOff className="h-4 w-4" />
            Ajukan Izin / Sakit / Cuti
          </button>
        )}

        {formOpen && !hariTertutup && (
          <div className="rounded-xl border border-gray-200 bg-brand-surface p-4 space-y-3">
            <div>
              <span className="text-sm font-medium text-gray-700">Jenis pengajuan</span>
              <div className="mt-1 flex flex-wrap gap-2">
                {(['izin', 'sakit', 'cuti'] as JenisPengajuan[]).map((j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => setJenis(j)}
                    className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${
                      jenis === j
                        ? 'border-brand-primary bg-brand-primary text-white'
                        : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {JENIS_LABEL[j]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="tgl-mulai" className="text-sm font-medium text-gray-700">
                  Tanggal mulai
                </label>
                <input
                  id="tgl-mulai"
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => {
                    setTanggalMulai(e.target.value)
                    if (tanggalSelesai < e.target.value) setTanggalSelesai(e.target.value)
                  }}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>
              <div>
                <label htmlFor="tgl-selesai" className="text-sm font-medium text-gray-700">
                  Tanggal selesai
                </label>
                <input
                  id="tgl-selesai"
                  type="date"
                  min={tanggalMulai}
                  value={tanggalSelesai}
                  onChange={(e) => setTanggalSelesai(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>
            </div>

            <div>
              <label htmlFor="alasan-izin" className="text-sm font-medium text-gray-700">
                Keterangan
              </label>
              <textarea
                id="alasan-izin"
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                rows={3}
                placeholder="Contoh: acara keluarga di luar kota"
                className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
              />
            </div>

            <button
              onClick={handlePengajuan}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              Kirim Pengajuan
            </button>
          </div>
        )}

        {daftarPengajuan.length > 0 && (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-100">
            {daftarPengajuan.map((p) => (
              <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {JENIS_LABEL[p.jenis] ?? p.jenis}
                    <span className="ml-2 text-xs font-normal text-gray-500">
                      {p.tanggalMulai === p.tanggalSelesai
                        ? p.tanggalMulai
                        : `${p.tanggalMulai} s.d. ${p.tanggalSelesai}`}
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-gray-600">{p.keterangan}</p>
                  {p.alasanVerifikasi && (
                    <p className="mt-1 text-xs text-gray-500">Catatan admin: {p.alasanVerifikasi}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      p.status === 'disetujui'
                        ? 'bg-emerald-100 text-emerald-800'
                        : p.status === 'menunggu'
                          ? 'bg-amber-100 text-amber-800'
                          : p.status === 'ditolak'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {STATUS_PENGAJUAN_LABEL[p.status] ?? p.status}
                  </span>
                  {p.status === 'menunggu' && (
                    <button
                      type="button"
                      onClick={() => void batalkan(p.id)}
                      disabled={loading}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                    >
                      Batalkan
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Riwayat */}
      <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="font-semibold text-gray-900">Riwayat Absen (30 hari terakhir)</h2>
        </div>
        {riwayat.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-gray-500">Belum ada riwayat absen.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 bg-brand-surface">
                <tr>
                  {['Tanggal', 'Masuk', 'Pulang', 'Durasi', 'Metode', 'Status'].map((h) => (
                    <th key={h} className="px-4 py-2 text-left font-semibold text-gray-700">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {riwayat.map((r) => {
                  const durasi =
                    r.jamMasuk && r.jamPulang
                      ? `${((new Date(r.jamPulang).getTime() - new Date(r.jamMasuk).getTime()) / 3600000).toFixed(1)} jam`
                      : '-'
                  return (
                    <tr key={r.id}>
                      <td className="px-4 py-2 text-gray-700">{r.tanggal}</td>
                      <td className="px-4 py-2 text-gray-600">{jamWib(r.jamMasuk)}</td>
                      <td className="px-4 py-2 text-gray-600">{jamWib(r.jamPulang)}</td>
                      <td className="px-4 py-2 text-gray-600">{durasi}</td>
                      <td className="px-4 py-2 text-gray-600">
                        {r.metode ? (LABEL_METODE[r.metode] ?? '-') : '-'}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-medium ${
                            r.status === 'telat'
                              ? 'bg-amber-100 text-amber-800'
                              : STATUS_TERTUTUP.includes(r.status)
                                ? 'bg-blue-100 text-blue-800'
                                : r.status === 'alpa'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {STATUS_LABEL[r.status] ?? r.status}
                        </span>
                        {r.keterangan && (
                          <span className="ml-2 text-xs text-gray-500">{r.keterangan}</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {konfirmasi && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Konfirmasi ${labelTombol}`}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-start gap-3">
              <span
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                  sudahMasuk ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {sudahMasuk ? <LogOut className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
              </span>
              <div>
                <p className="text-base font-semibold text-gray-900">Konfirmasi {labelTombol}</p>
                <p className="mt-1 text-sm text-gray-600">
                  Jam {konfirmasi.jam} WIB, metode{' '}
                  {konfirmasi.metode === 'gps'
                    ? 'GPS'
                    : konfirmasi.metode === 'wifi'
                      ? 'Wi-Fi Ma\'had'
                      : 'Daring (Online)'}
                  . Absen yang sudah terkirim tidak bisa dibatalkan.
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setKonfirmasi(null)
                  void handleAbsen()
                }}
                disabled={loading}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold transition disabled:opacity-60 ${warnaTombol}`}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Ya, {labelTombol}
              </button>
              <button
                type="button"
                onClick={() => setKonfirmasi(null)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
