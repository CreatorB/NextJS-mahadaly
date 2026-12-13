'use client'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { CalendarClock, CalendarDays, CalendarOff, CalendarRange, Clock, FileDown, Plus, Save, Trash2, Users, Video } from 'lucide-react'
import { NAMA_HARI } from '@/lib/hari'
import { LABEL_LIBUR_SESI } from '@/lib/libur'
import { tanggalStringWib } from '@/lib/wib'
import { ExportLink } from '@/components/admin/ExportButtons'
import { PolaJadwalPanel } from '@/app/admin/jadwal/PolaJadwalPanel'

interface SlotItem {
  id: number
  kode: string
  nama: string
  kelompokId: number | null
  kelompokNama: string | null
  hari: number | null
  jamMulai: string
  jamSelesai: string
  urutan: number
  tipe: string
  isActive: boolean
}

interface KelompokItem {
  id: number
  kode: string
  nama: string
  keterangan: string | null
  isActive: boolean
}

interface PegawaiItem {
  id: number
  nama: string
  jabatan: string | null
  kelompokId: number | null
}

interface JadwalItem {
  id: number
  pegawaiId: number
  pekan: number
  slotId: number
  tanggalEfektif: string
  tanggalBerakhir: string | null
  isActive: boolean
}

interface SesiItem {
  id: number
  isZoom: boolean
  tanggal: string
  jamMulai: string
  jamSelesai: string
  materi: string
  pengajarId: number | null
  pengajarNama: string | null
  prodi: string | null
  kelas: string | null
  kelasId: number | null
  kelasNama: string | null
  status: string
  catatan: string | null
}

interface KelasOpsi {
  id: number
  kode: string
  nama: string
}

interface Props {
  pegawai: PegawaiItem[]
  kelasOpsi: KelasOpsi[]
  sesiAwal: SesiItem[]
  slotAwal: SlotItem[]
  kelompokAwal: KelompokItem[]
  jadwalAwal: JadwalItem[]
  liburTanggal: string[]
}

const KARTU = 'min-w-0 rounded-xl border border-gray-200 bg-white p-4'
const INPUT =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-primary'
const TOMBOL =
  'inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50'
const TOMBOL_ABU =
  'inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50'

export function JadwalClient({
  pegawai,
  kelasOpsi,
  sesiAwal,
  slotAwal,
  kelompokAwal,
  jadwalAwal,
  liburTanggal,
}: Props) {
  const [tab, setTab] = useState<'slot' | 'pekan' | 'materi' | 'zoom' | 'kelas' | 'kelompok'>('slot')
  const [slot, setSlot] = useState<SlotItem[]>(slotAwal)
  const [kelompok, setKelompok] = useState<KelompokItem[]>(kelompokAwal)
  const [jadwal, setJadwal] = useState<JadwalItem[]>(jadwalAwal)
  const [sesi, setSesi] = useState<SesiItem[]>(sesiAwal)
  const [daftarPegawai, setDaftarPegawai] = useState<PegawaiItem[]>(pegawai)
  const [loading, setLoading] = useState(false)
  const [bulan, setBulan] = useState(tanggalStringWib().slice(0, 7))
  const setLibur = useMemo(() => new Set(liburTanggal), [liburTanggal])

  const [formSlot, setFormSlot] = useState({
    id: 0,
    nama: '',
    kelompokId: '',
    hari: '',
    jamMulai: '07:30',
    jamSelesai: '08:45',
    urutan: '1',
    tipe: 'reguler',
  })

  const [pegawaiTerpilih, setPegawaiTerpilih] = useState<number>(pegawai[0]?.id ?? 0)
  const [formSesi, setFormSesi] = useState({
    id: 0,
    tanggal: tanggalStringWib(),
    jamMulai: '20:00',
    jamSelesai: '21:15',
    materi: '',
    pengajarId: '',
    prodi: '',
    kelas: '',
    kelasId: '',
    status: 'terjadwal',
    catatan: '',
  })

  const muatSlot = async () => {
    const res = await fetch('/api/admin/slot-waktu')
    const data = await res.json()
    if (data.success) {
      setSlot(data.data.slot)
      setKelompok(data.data.kelompok)
    }
  }

  const muatJadwal = async () => {
    const res = await fetch('/api/admin/jadwal-pekan')
    const data = await res.json()
    if (data.success) setJadwal(data.data.jadwal)
  }

  const kelompokBawaan = kelompok.find((k) => k.kode === 'pegawai') ?? kelompok[0] ?? null
  const kelompokUntuk = (p: { kelompokId: number | null }): KelompokItem | null => {
    if (p.kelompokId) {
      const cocok = kelompok.find((k) => k.id === p.kelompokId)
      if (cocok) return cocok
    }
    return kelompokBawaan
  }

  const slotReguler = (kelompokId: number | null) =>
    slot
      .filter((s) => s.isActive && s.tipe === 'reguler' && s.kelompokId === kelompokId)
      .sort((a, b) => a.urutan - b.urutan || a.id - b.id)

  const jadwalAktif = useMemo(() => {
    const peta = new Map<string, JadwalItem>()
    for (const j of jadwal) {
      if (!j.isActive) continue
      const kunci = `${j.pegawaiId}:${j.pekan}`
      const lama = peta.get(kunci)
      if (!lama || lama.tanggalEfektif < j.tanggalEfektif) peta.set(kunci, j)
    }
    return peta
  }, [jadwal])

  const simpanSlot = async () => {
    setLoading(true)
    try {
      const payload = {
        id: formSlot.id || undefined,
        nama: formSlot.nama,
        kelompokId: formSlot.kelompokId ? Number(formSlot.kelompokId) : null,
        hari: formSlot.hari === '' ? null : Number(formSlot.hari),
        jamMulai: formSlot.jamMulai,
        jamSelesai: formSlot.jamSelesai,
        urutan: Number(formSlot.urutan),
        tipe: formSlot.tipe,
      }
      const res = await fetch('/api/admin/slot-waktu', {
        method: formSlot.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menyimpan slot')
        return
      }
      toast.success(data.message ?? 'Slot tersimpan')
      setFormSlot({
        id: 0,
        nama: '',
        kelompokId: '',
        hari: '',
        jamMulai: '07:30',
        jamSelesai: '08:45',
        urutan: '1',
        tipe: 'reguler',
      })
      await muatSlot()
    } finally {
      setLoading(false)
    }
  }

  const nonaktifkanSlot = async (id: number) => {
    const res = await fetch(`/api/admin/slot-waktu?id=${id}`, { method: 'DELETE' })
    const data = await res.json()
    if (!data.success) {
      toast.error(data.message ?? 'Gagal mengubah slot')
      return
    }
    toast.success(data.message ?? 'Slot diperbarui')
    await muatSlot()
  }

  const ubahSlot = (s: SlotItem) => {
    setFormSlot({
      id: s.id,
      nama: s.nama,
      kelompokId: s.kelompokId ? String(s.kelompokId) : '',
      hari: s.hari == null ? '' : String(s.hari),
      jamMulai: s.jamMulai,
      jamSelesai: s.jamSelesai,
      urutan: String(s.urutan),
      tipe: s.tipe,
    })
    setTab('slot')
  }

  const simpanJadwal = async (pekan: number, slotId: number) => {
    if (!pegawaiTerpilih) return
    if (!slotId) {
      const res = await fetch('/api/admin/jadwal-pekan', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pegawaiId: pegawaiTerpilih, pekan }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menghapus jadwal')
        return
      }
      toast.success(data.message ?? 'Jadwal dihapus')
      await muatJadwal()
      return
    }
    const res = await fetch('/api/admin/jadwal-pekan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pegawaiId: pegawaiTerpilih,
        pekan,
        slotId,
        tanggalEfektif: tanggalStringWib(),
      }),
    })
    const data = await res.json()
    if (!data.success) {
      toast.error(data.message ?? 'Gagal menyimpan jadwal')
      await muatJadwal()
      return
    }
    toast.success(data.message ?? 'Jadwal disimpan')
    await muatJadwal()
  }

  const simpanKelompok = async (pegawaiId: number, nilai: string) => {
    setLoading(true)
    try {
      const kelompokId = nilai ? Number(nilai) : null
      const res = await fetch('/api/admin/kelompok-pegawai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pegawaiId, kelompokId }),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menyimpan kelompok')
        return
      }
      toast.success(data.message ?? 'Kelompok pegawai disimpan')
      setDaftarPegawai((list) =>
        list.map((p) => (p.id === pegawaiId ? { ...p, kelompokId } : p)),
      )
    } finally {
      setLoading(false)
    }
  }

  const simpanSesi = async () => {
    setLoading(true)
    try {
      const payload = {
        id: formSesi.id || undefined,
        tanggal: formSesi.tanggal,
        jamMulai: formSesi.jamMulai,
        jamSelesai: formSesi.jamSelesai,
        materi: formSesi.materi,
        pengajarId: formSesi.pengajarId ? Number(formSesi.pengajarId) : null,
        prodi: formSesi.prodi || null,
        kelas: formSesi.kelas || null,
        kelasId: formSesi.kelasId ? Number(formSesi.kelasId) : null,
        status: formSesi.status,
        catatan: formSesi.catatan || null,
      }
      const res = await fetch('/api/admin/sesi-kelas', {
        method: formSesi.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!data.success) {
        toast.error(data.message ?? 'Gagal menyimpan sesi')
        return
      }
      toast.success(data.message ?? 'Sesi tersimpan')
      setFormSesi({
        id: 0,
        tanggal: tanggalStringWib(),
        jamMulai: '20:00',
        jamSelesai: '21:15',
        materi: '',
        pengajarId: '',
        prodi: '',
        kelas: '',
        kelasId: '',
        status: 'terjadwal',
        catatan: '',
      })
      const ulang = await fetch('/api/admin/sesi-kelas')
      const dataUlang = await ulang.json()
      if (dataUlang.success) setSesi(dataUlang.data.sesi)
    } finally {
      setLoading(false)
    }
  }

  const hapusSesi = async (id: number) => {
    const res = await fetch(`/api/admin/sesi-kelas?id=${id}`, { method: 'DELETE' })
    const data = await res.json()
    if (!data.success) {
      toast.error(data.message ?? 'Gagal menghapus sesi')
      return
    }
    toast.success(data.message ?? 'Sesi dihapus')
    const ulang = await fetch('/api/admin/sesi-kelas')
    const dataUlang = await ulang.json()
    if (dataUlang.success) setSesi(dataUlang.data.sesi)
  }


  const isiFormSesi = (s: SesiItem) => {
    setFormSesi({
      id: s.id,
      tanggal: s.tanggal,
      jamMulai: s.jamMulai,
      jamSelesai: s.jamSelesai,
      materi: s.materi,
      pengajarId: s.pengajarId ? String(s.pengajarId) : '',
      prodi: s.prodi ?? '',
      kelas: s.kelas ?? '',
      kelasId: s.kelasId ? String(s.kelasId) : '',
      status: s.status,
      catatan: s.catatan ?? '',
    })
    setTab(s.isZoom ? 'zoom' : 'kelas')
  }

  const namaSlot = (slotId: number) => slot.find((sl) => sl.id === slotId)?.nama ?? '-'

  const kelompokDari = (pegawaiId: number) => {
    const p = daftarPegawai.find((x) => x.id === pegawaiId)
    if (!p?.kelompokId) return 'pegawai'
    return kelompok.find((k) => k.id === p.kelompokId)?.kode ?? 'pegawai'
  }

  const unduhTemplate = () => {
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const baris: string[] = []
    baris.push('JADWAL PEGAWAI')
    baris.push(
      ['pegawai', 'jabatan', 'kelompok', 'pekan', 'jam', 'nama_slot', 'tanggal_efektif']
        .map(escape)
        .join(','),
    )
    for (const j of jadwal) {
      const p = daftarPegawai.find((x) => x.id === j.pegawaiId)
      baris.push(
        [
          p?.nama ?? '',
          p?.jabatan ?? '',
          kelompokDari(j.pegawaiId),
          j.pekan,
          j.slotId,
          namaSlot(j.slotId),
          j.tanggalEfektif,
        ]
          .map(escape)
          .join(','),
      )
    }
    baris.push('')
    baris.push('SESI KELAS')
    baris.push(
      ['tanggal', 'jam_mulai', 'jam_selesai', 'materi', 'pengajar', 'prodi', 'kelas', 'status', 'catatan']
        .map(escape)
        .join(','),
    )
    for (const s of sesi) {
      baris.push(
        [
          s.tanggal,
          s.jamMulai,
          s.jamSelesai,
          s.materi,
          s.pengajarNama ?? '',
          s.prodi ?? '',
          s.kelas ?? '',
          s.status,
          s.catatan ?? '',
        ]
          .map(escape)
          .join(','),
      )
    }
    const isi = '\ufeff' + baris.join('\r\n')
    const blob = new Blob([isi], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'template-jadwal-mahadaly.csv'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success('Template jadwal diunduh')
  }

  const selTanggalSesi = (tanggal: string) => (
    <span className="inline-flex flex-wrap items-center gap-2">
      {tanggal}
      {setLibur.has(tanggal) && (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-800">
          <CalendarOff className="h-3 w-3" />
          {LABEL_LIBUR_SESI}
        </span>
      )}
    </span>
  )

  const panelSesi = (judul: string, daftar: SesiItem[]) => (
    <div className={KARTU}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-gray-800">{judul}</h2>
        <button type="button" className={TOMBOL_ABU} onClick={unduhTemplate}>
          <FileDown className="h-4 w-4" /> Unduh template
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-gray-200 bg-brand-surface">
            <tr>
              {['Tanggal', 'Jam', 'Materi', 'Pengajar', 'Prodi', 'Kelas', 'Status', ''].map((h, i) => (
                <th key={`${h}-${i}`} className="px-3 py-2 text-left font-semibold text-gray-700">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {daftar.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-4 text-center text-gray-500">
                  Belum ada sesi.
                </td>
              </tr>
            )}
            {daftar.map((s) => (
              <tr key={s.id}>
                <td className="px-3 py-2">{selTanggalSesi(s.tanggal)}</td>
                <td className="px-3 py-2">
                  {s.jamMulai}-{s.jamSelesai}
                </td>
                <td className="px-3 py-2 font-medium">{s.materi}</td>
                <td className="px-3 py-2">{s.pengajarNama ?? '-'}</td>
                <td className="px-3 py-2">{s.prodi ?? '-'}</td>
                <td className="px-3 py-2">{s.kelas ?? '-'}</td>
                <td className="px-3 py-2">{s.status}</td>
                <td className="px-3 py-2">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="text-xs font-medium text-brand-primary"
                      onClick={() => isiFormSesi(s)}
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      className="text-xs font-medium text-red-600"
                      onClick={() => hapusSesi(s.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )

  const pegawaiTerpilihData = pegawai.find((p) => p.id === pegawaiTerpilih) ?? null
  const slotPegawai = slotReguler(kelompokUntuk(pegawaiTerpilihData ?? { kelompokId: null })?.id ?? null)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-brand-primary">Jadwal & Slot Waktu</h1>
          <p className="text-sm text-gray-600">
            Slot jam, jadwal per pekan, sesi Kelas Zoom Jumat, dan export rekap bulanan.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Bulan rekap</span>
            <input
              type="month"
              value={bulan}
              onChange={(e) => setBulan(e.target.value)}
              className={INPUT}
            />
          </label>
          <ExportLink
            href={`/api/admin/rekap-slot/export?bulan=${bulan}&format=xls`}
            label="Rekap Excel"
          />
          <ExportLink
            href={`/api/admin/rekap-slot/export?bulan=${bulan}&format=csv`}
            label="Rekap CSV"
            kind="csv"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['slot', 'Slot Waktu', Clock],
            ['pekan', 'Jadwal Pekan', CalendarDays],
            ['materi', 'Pola Jadwal', CalendarRange],
            ['zoom', 'Kelas Zoom Jumat', Video],
            ['kelas', 'Sesi Kelas', CalendarClock],
            ['kelompok', 'Kelompok Pegawai', Users],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={
              tab === key
                ? 'inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-sm font-medium text-white'
                : TOMBOL_ABU
            }
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'slot' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <div className={KARTU}>
            <h2 className="mb-3 font-semibold text-gray-800">Daftar slot waktu</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="border-b border-gray-200 bg-brand-surface">
                  <tr>
                    {['Nama', 'Kelompok', 'Hari', 'Jam', 'Urutan', 'Tipe', 'Status', ''].map((h, i) => (
                      <th key={`${h}-${i}`} className="px-3 py-2 text-left font-semibold text-gray-700">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {slot.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-3 py-4 text-center text-gray-500">
                        Belum ada slot waktu.
                      </td>
                    </tr>
                  )}
                  {slot.map((s) => (
                    <tr key={s.id} className={s.isActive ? '' : 'bg-gray-50 text-gray-400'}>
                      <td className="px-3 py-2 font-medium">{s.nama}</td>
                      <td className="px-3 py-2">{s.kelompokNama ?? 'Semua'}</td>
                      <td className="px-3 py-2">{s.hari == null ? 'Setiap hari' : NAMA_HARI[s.hari]}</td>
                      <td className="px-3 py-2">
                        {s.jamMulai}-{s.jamSelesai}
                      </td>
                      <td className="px-3 py-2">{s.urutan}</td>
                      <td className="px-3 py-2">{s.tipe === 'zoom_jumat' ? 'Zoom Jumat' : 'Reguler'}</td>
                      <td className="px-3 py-2">{s.isActive ? 'Aktif' : 'Nonaktif'}</td>
                      <td className="px-3 py-2">
                        <div className="flex gap-2">
                          <button type="button" className="text-xs font-medium text-brand-primary" onClick={() => ubahSlot(s)}>
                            Ubah
                          </button>
                          <button
                            type="button"
                            className="text-xs font-medium text-red-600"
                            onClick={() => nonaktifkanSlot(s.id)}
                          >
                            {s.isActive ? 'Nonaktifkan' : 'Hapus'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className={KARTU}>
            <h2 className="mb-3 font-semibold text-gray-800">
              {formSlot.id ? 'Ubah slot waktu' : 'Tambah slot waktu'}
            </h2>
            <div className="space-y-3">
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Nama slot</span>
                <input
                  className={INPUT}
                  value={formSlot.nama}
                  onChange={(e) => setFormSlot((f) => ({ ...f, nama: e.target.value }))}
                  placeholder="Jam ke 1"
                />
              </label>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Kelompok</span>
                <select
                  className={INPUT}
                  value={formSlot.kelompokId}
                  onChange={(e) => setFormSlot((f) => ({ ...f, kelompokId: e.target.value }))}
                >
                  <option value="">Semua (tanpa kelompok)</option>
                  {kelompok.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Hari khusus (opsional)</span>
                <select
                  className={INPUT}
                  value={formSlot.hari}
                  onChange={(e) => setFormSlot((f) => ({ ...f, hari: e.target.value }))}
                >
                  <option value="">Setiap hari kerja</option>
                  {NAMA_HARI.map((nama, i) => (
                    <option key={nama} value={i}>
                      {nama}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block text-xs font-semibold uppercase">Jam mulai</span>
                  <input
                    type="time"
                    className={INPUT}
                    value={formSlot.jamMulai}
                    onChange={(e) => setFormSlot((f) => ({ ...f, jamMulai: e.target.value }))}
                  />
                </label>
                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block text-xs font-semibold uppercase">Jam selesai</span>
                  <input
                    type="time"
                    className={INPUT}
                    value={formSlot.jamSelesai}
                    onChange={(e) => setFormSlot((f) => ({ ...f, jamSelesai: e.target.value }))}
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block text-xs font-semibold uppercase">Urutan</span>
                  <input
                    type="number"
                    className={INPUT}
                    value={formSlot.urutan}
                    onChange={(e) => setFormSlot((f) => ({ ...f, urutan: e.target.value }))}
                  />
                </label>
                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block text-xs font-semibold uppercase">Tipe</span>
                  <select
                    className={INPUT}
                    value={formSlot.tipe}
                    onChange={(e) => setFormSlot((f) => ({ ...f, tipe: e.target.value }))}
                  >
                    <option value="reguler">Reguler</option>
                    <option value="zoom_jumat">Zoom Jumat</option>
                  </select>
                </label>
              </div>
              <button type="button" className={TOMBOL} onClick={simpanSlot} disabled={loading}>
                <Save className="h-4 w-4" /> {formSlot.id ? 'Simpan perubahan' : 'Tambah slot'}
              </button>
              {formSlot.id > 0 && (
                <button
                  type="button"
                  className={TOMBOL_ABU}
                  onClick={() =>
                    setFormSlot({
                      id: 0,
                      nama: '',
                      kelompokId: '',
                      hari: '',
                      jamMulai: '07:30',
                      jamSelesai: '08:45',
                      urutan: '1',
                      tipe: 'reguler',
                    })
                  }
                >
                  <Plus className="h-4 w-4" /> Batal ubah
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'pekan' && (
        <div className={KARTU}>
          <h2 className="mb-3 font-semibold text-gray-800">Jadwal per pegawai per pekan</h2>
          <label className="mb-3 block max-w-sm text-sm text-gray-700">
            <span className="mb-1 block text-xs font-semibold uppercase">Pegawai</span>
            <select
              className={INPUT}
              value={pegawaiTerpilih}
              onChange={(e) => setPegawaiTerpilih(Number(e.target.value))}
            >
              {pegawai.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                  {p.jabatan ? ` - ${p.jabatan}` : ''}
                </option>
              ))}
            </select>
          </label>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-gray-200 bg-brand-surface">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-gray-700">Pekan</th>
                  {slotPegawai.map((s) => (
                    <th key={s.id} className="px-3 py-2 text-left font-semibold text-gray-700">
                      {s.nama}
                      <span className="block text-xs font-normal text-gray-500">
                        {s.jamMulai}-{s.jamSelesai}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[1, 2, 3, 4].map((pekan) => {
                  const aktif = jadwalAktif.get(`${pegawaiTerpilih}:${pekan}`)
                  return (
                    <tr key={pekan}>
                      <td className="px-3 py-2 font-medium">Pekan {pekan}</td>
                      {slotPegawai.map((s) => (
                        <td key={s.id} className="px-3 py-2">
                          <select
                            className={INPUT}
                            value={aktif?.slotId === s.id ? String(s.id) : ''}
                            onChange={(e) => simpanJadwal(pekan, Number(e.target.value))}
                          >
                            <option value="">-</option>
                            {slotPegawai.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.nama}
                              </option>
                            ))}
                          </select>
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-gray-500">
            Perubahan jadwal memakai tanggal efektif hari ini, sehingga rekap bulan yang sudah lewat tidak
            berubah. Baris jadwal lama otomatis ditutup pada tanggal sebelum hari ini.
          </p>
        </div>
      )}

      {tab === 'materi' && <PolaJadwalPanel pegawai={daftarPegawai} />}

      {tab === 'kelompok' && (
        <div className={KARTU}>
          <h2 className="mb-3 font-semibold text-gray-800">Kelompok pegawai</h2>
          <p className="mb-3 text-xs text-gray-500">
            Setiap kelompok memakai blok slot jam sendiri pada rekap. Pegawai tanpa kelompok
            dihitung memakai kelompok bawaan {kelompokBawaan?.nama ?? 'Pegawai & Dosen'}.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-gray-200 bg-brand-surface">
                <tr>
                  {['Nama', 'Jabatan', 'Kelompok', 'Keterangan'].map((h, i) => (
                    <th key={`${h}-${i}`} className="px-3 py-2 text-left font-semibold text-gray-700">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {daftarPegawai.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-4 text-center text-gray-500">
                      Belum ada pegawai.
                    </td>
                  </tr>
                )}
                {daftarPegawai.map((p) => {
                  const terpilih = kelompok.find((k) => k.id === p.kelompokId) ?? null
                  return (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-medium">{p.nama}</td>
                      <td className="px-3 py-2">{p.jabatan ?? '-'}</td>
                      <td className="px-3 py-2">
                        <select
                          className={INPUT}
                          value={p.kelompokId ? String(p.kelompokId) : ''}
                          disabled={loading}
                          onChange={(e) => simpanKelompok(p.id, e.target.value)}
                        >
                          <option value="">Bawaan ({kelompokBawaan?.nama ?? 'pegawai'})</option>
                          {kelompok
                            .filter((k) => k.isActive)
                            .map((k) => (
                              <option key={k.id} value={k.id}>
                                {k.nama}
                              </option>
                            ))}
                        </select>
                      </td>
                      <td className="px-3 py-2 text-gray-600">{terpilih?.keterangan ?? '-'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-gray-500">
              Memindahkan pegawai ke kelompok lain membuat jadwal slot dari kelompok lama tidak lagi
              muncul di rekap. Atur ulang jadwalnya di tab Jadwal Pekan.
            </p>
          </div>
        </div>
      )}

      {tab === 'zoom' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          {panelSesi('Sesi Kelas Zoom Jumat (20:00-21:15)', sesi.filter((s) => s.isZoom))}
          <div className={KARTU}>
            <h2 className="mb-3 font-semibold text-gray-800">Sesi kelas (Kelas Zoom Jumat 20:00-21:15)</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="border-b border-gray-200 bg-brand-surface">
                  <tr>
                    {['Tanggal', 'Jam', 'Materi', 'Pengajar', 'Kelas Master', 'Status', ''].map((h, i) => (
                      <th key={`${h}-${i}`} className="px-3 py-2 text-left font-semibold text-gray-700">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sesi.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-3 py-4 text-center text-gray-500">
                        Belum ada sesi kelas.
                      </td>
                    </tr>
                  )}
                  {sesi.map((s) => (
                    <tr key={s.id}>
                      <td className="px-3 py-2">{selTanggalSesi(s.tanggal)}</td>
                      <td className="px-3 py-2">
                        {s.jamMulai}-{s.jamSelesai}
                      </td>
                      <td className="px-3 py-2 font-medium">{s.materi}</td>
                      <td className="px-3 py-2">{s.pengajarNama ?? '-'}</td>
                      <td className="px-3 py-2">{s.prodi ?? '-'}</td>
                      <td className="px-3 py-2">{s.kelasNama ?? s.kelas ?? '-'}</td>
                      <td className="px-3 py-2">{s.status}</td>
                      <td className="px-3 py-2">
                        <div className="flex gap-2">
                          <a
                            href={`/admin/sesi/${s.id}/absensi`}
                            className="text-xs font-medium text-green-700"
                          >
                            Absensi
                          </a>
                          <button
                            type="button"
                            className="text-xs font-medium text-brand-primary"
                            onClick={() =>
                              setFormSesi({
                                id: s.id,
                                tanggal: s.tanggal,
                                jamMulai: s.jamMulai,
                                jamSelesai: s.jamSelesai,
                                materi: s.materi,
                                pengajarId: s.pengajarId ? String(s.pengajarId) : '',
                                prodi: s.prodi ?? '',
                                kelas: s.kelas ?? '',
                                kelasId: s.kelasId ? String(s.kelasId) : '',
                                status: s.status,
                                catatan: s.catatan ?? '',
                              })
                            }
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            className="text-xs font-medium text-red-600"
                            onClick={() => hapusSesi(s.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className={KARTU}>
            <h2 className="mb-3 font-semibold text-gray-800">
              {formSesi.id ? 'Ubah sesi' : 'Tambah sesi kelas'}
            </h2>
            <div className="space-y-3">
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Tanggal</span>
                <input
                  type="date"
                  className={INPUT}
                  value={formSesi.tanggal}
                  onChange={(e) => setFormSesi((f) => ({ ...f, tanggal: e.target.value }))}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block text-xs font-semibold uppercase">Jam mulai</span>
                  <input
                    type="time"
                    className={INPUT}
                    value={formSesi.jamMulai}
                    onChange={(e) => setFormSesi((f) => ({ ...f, jamMulai: e.target.value }))}
                  />
                </label>
                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block text-xs font-semibold uppercase">Jam selesai</span>
                  <input
                    type="time"
                    className={INPUT}
                    value={formSesi.jamSelesai}
                    onChange={(e) => setFormSesi((f) => ({ ...f, jamSelesai: e.target.value }))}
                  />
                </label>
              </div>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Materi</span>
                <input
                  className={INPUT}
                  value={formSesi.materi}
                  onChange={(e) => setFormSesi((f) => ({ ...f, materi: e.target.value }))}
                  placeholder="Tafsir Al-Baqarah"
                />
              </label>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Pengajar utama</span>
                <select
                  className={INPUT}
                  value={formSesi.pengajarId}
                  onChange={(e) => setFormSesi((f) => ({ ...f, pengajarId: e.target.value }))}
                >
                  <option value="">-</option>
                  {pegawai.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block text-xs font-semibold uppercase">Prodi</span>
                  <input
                    className={INPUT}
                    value={formSesi.prodi}
                    onChange={(e) => setFormSesi((f) => ({ ...f, prodi: e.target.value }))}
                  />
                </label>
                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block text-xs font-semibold uppercase">Kelas</span>
                  <input
                    className={INPUT}
                    value={formSesi.kelas}
                    onChange={(e) => setFormSesi((f) => ({ ...f, kelas: e.target.value }))}
                  />
                </label>
              </div>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Kelas master (absensi)</span>
                <select
                  className={INPUT}
                  value={formSesi.kelasId}
                  onChange={(e) => setFormSesi((f) => ({ ...f, kelasId: e.target.value }))}
                >
                  <option value="">-</option>
                  {kelasOpsi.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.kode} - {k.nama}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Status</span>
                <select
                  className={INPUT}
                  value={formSesi.status}
                  onChange={(e) => setFormSesi((f) => ({ ...f, status: e.target.value }))}
                >
                  <option value="terjadwal">Terjadwal</option>
                  <option value="selesai">Selesai</option>
                  <option value="batal">Batal</option>
                </select>
              </label>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Catatan</span>
                <textarea
                  className={INPUT}
                  rows={2}
                  value={formSesi.catatan}
                  onChange={(e) => setFormSesi((f) => ({ ...f, catatan: e.target.value }))}
                />
              </label>
              <button type="button" className={TOMBOL} onClick={simpanSesi} disabled={loading}>
                <Save className="h-4 w-4" /> {formSesi.id ? 'Simpan perubahan' : 'Tambah sesi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'kelas' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          {panelSesi('Sesi kelas lainnya', sesi.filter((s) => !s.isZoom))}
          <div className={KARTU}>
            <h2 className="mb-3 font-semibold text-gray-800">Sesi kelas (Kelas Zoom Jumat 20:00-21:15)</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="border-b border-gray-200 bg-brand-surface">
                  <tr>
                    {['Tanggal', 'Jam', 'Materi', 'Pengajar', 'Kelas Master', 'Status', ''].map((h, i) => (
                      <th key={`${h}-${i}`} className="px-3 py-2 text-left font-semibold text-gray-700">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sesi.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-3 py-4 text-center text-gray-500">
                        Belum ada sesi kelas.
                      </td>
                    </tr>
                  )}
                  {sesi.map((s) => (
                    <tr key={s.id}>
                      <td className="px-3 py-2">{selTanggalSesi(s.tanggal)}</td>
                      <td className="px-3 py-2">
                        {s.jamMulai}-{s.jamSelesai}
                      </td>
                      <td className="px-3 py-2 font-medium">{s.materi}</td>
                      <td className="px-3 py-2">{s.pengajarNama ?? '-'}</td>
                      <td className="px-3 py-2">{s.prodi ?? '-'}</td>
                      <td className="px-3 py-2">{s.kelasNama ?? s.kelas ?? '-'}</td>
                      <td className="px-3 py-2">{s.status}</td>
                      <td className="px-3 py-2">
                        <div className="flex gap-2">
                          <a
                            href={`/admin/sesi/${s.id}/absensi`}
                            className="text-xs font-medium text-green-700"
                          >
                            Absensi
                          </a>
                          <button
                            type="button"
                            className="text-xs font-medium text-brand-primary"
                            onClick={() =>
                              setFormSesi({
                                id: s.id,
                                tanggal: s.tanggal,
                                jamMulai: s.jamMulai,
                                jamSelesai: s.jamSelesai,
                                materi: s.materi,
                                pengajarId: s.pengajarId ? String(s.pengajarId) : '',
                                prodi: s.prodi ?? '',
                                kelas: s.kelas ?? '',
                                kelasId: s.kelasId ? String(s.kelasId) : '',
                                status: s.status,
                                catatan: s.catatan ?? '',
                              })
                            }
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            className="text-xs font-medium text-red-600"
                            onClick={() => hapusSesi(s.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className={KARTU}>
            <h2 className="mb-3 font-semibold text-gray-800">
              {formSesi.id ? 'Ubah sesi' : 'Tambah sesi kelas'}
            </h2>
            <div className="space-y-3">
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Tanggal</span>
                <input
                  type="date"
                  className={INPUT}
                  value={formSesi.tanggal}
                  onChange={(e) => setFormSesi((f) => ({ ...f, tanggal: e.target.value }))}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block text-xs font-semibold uppercase">Jam mulai</span>
                  <input
                    type="time"
                    className={INPUT}
                    value={formSesi.jamMulai}
                    onChange={(e) => setFormSesi((f) => ({ ...f, jamMulai: e.target.value }))}
                  />
                </label>
                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block text-xs font-semibold uppercase">Jam selesai</span>
                  <input
                    type="time"
                    className={INPUT}
                    value={formSesi.jamSelesai}
                    onChange={(e) => setFormSesi((f) => ({ ...f, jamSelesai: e.target.value }))}
                  />
                </label>
              </div>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Materi</span>
                <input
                  className={INPUT}
                  value={formSesi.materi}
                  onChange={(e) => setFormSesi((f) => ({ ...f, materi: e.target.value }))}
                  placeholder="Tafsir Al-Baqarah"
                />
              </label>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Pengajar utama</span>
                <select
                  className={INPUT}
                  value={formSesi.pengajarId}
                  onChange={(e) => setFormSesi((f) => ({ ...f, pengajarId: e.target.value }))}
                >
                  <option value="">-</option>
                  {pegawai.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block text-xs font-semibold uppercase">Prodi</span>
                  <input
                    className={INPUT}
                    value={formSesi.prodi}
                    onChange={(e) => setFormSesi((f) => ({ ...f, prodi: e.target.value }))}
                  />
                </label>
                <label className="block text-sm text-gray-700">
                  <span className="mb-1 block text-xs font-semibold uppercase">Kelas</span>
                  <input
                    className={INPUT}
                    value={formSesi.kelas}
                    onChange={(e) => setFormSesi((f) => ({ ...f, kelas: e.target.value }))}
                  />
                </label>
              </div>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Kelas master (absensi)</span>
                <select
                  className={INPUT}
                  value={formSesi.kelasId}
                  onChange={(e) => setFormSesi((f) => ({ ...f, kelasId: e.target.value }))}
                >
                  <option value="">-</option>
                  {kelasOpsi.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.kode} - {k.nama}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Status</span>
                <select
                  className={INPUT}
                  value={formSesi.status}
                  onChange={(e) => setFormSesi((f) => ({ ...f, status: e.target.value }))}
                >
                  <option value="terjadwal">Terjadwal</option>
                  <option value="selesai">Selesai</option>
                  <option value="batal">Batal</option>
                </select>
              </label>
              <label className="block text-sm text-gray-700">
                <span className="mb-1 block text-xs font-semibold uppercase">Catatan</span>
                <textarea
                  className={INPUT}
                  rows={2}
                  value={formSesi.catatan}
                  onChange={(e) => setFormSesi((f) => ({ ...f, catatan: e.target.value }))}
                />
              </label>
              <button type="button" className={TOMBOL} onClick={simpanSesi} disabled={loading}>
                <Save className="h-4 w-4" /> {formSesi.id ? 'Simpan perubahan' : 'Tambah sesi'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
