/**
 * Registri daftar admin: satu tempat untuk knows cara exporting, memperbarui
 * massal, dan mengimpor tiap daftar.
 *
 * Dipakai route umum:
 *   GET  /api/admin/daftar/[entitas]/export   -> Excel (.xls) atau CSV
 *   POST /api/admin/daftar/[entitas]/bulk     -> aksi massal
 *   POST /api/admin/daftar/[entitas]/import   -> unduh -> ubah -> unggah
 *
 * Daftar yang sudah punya route sendiri (santri, pegawai, absen, berita,
 * events, KIAS) tidak masuk registri ini agar tidak ada dua versi.
 */

import prisma from '@/lib/prisma'
import { formatPeriodeLibur } from '@/lib/libur'
import type { BarisTabel } from '@/lib/daftar-tools'
import { terapkanImpor, parseYaTidak, type HasilImpor } from '@/lib/import-daftar'

export type TabelDaftar = { header: string[]; rows: BarisTabel }

export type PermintaanBulk = {
  ids: number[]
  aksi: string
  nilai?: string
}

export type DefinisiDaftar = {
  /** Nama tampilan, dipakai pesan error dan nama berkas. */
  label: string
  /** Role minimal (1 = superadmin). Default 2 (admin). */
  roleMinimal?: number
  /** Susun tabel untuk diunduh. */
  tabel?: () => Promise<TabelDaftar>
  /** Aksi massal yang didukung daftar ini. */
  bulk?: (req: PermintaanBulk) => Promise<string>
  /** Terapkan berkas impor. */
  impor?: (header: string[], baris: string[][]) => Promise<HasilImpor>
}

const tgl = (d: Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : '')
const jam = (d: Date | null | undefined) => (d ? new Date(d).toLocaleString('id-ID') : '')
const yaTidak = (v: boolean) => (v ? 'Ya' : 'Tidak')

/* --------------------------------------------------------------- Info & Konten */

const info: DefinisiDaftar = {
  label: 'Halaman Info',
  tabel: async () => {
    const rows = await prisma.halamanInfo.findMany({ orderBy: [{ kategori: 'asc' }, { urutan: 'asc' }] })
    return {
      header: ['ID', 'Slug', 'Judul', 'Kategori', 'Ringkasan', 'Urutan', 'Tampil', 'Terakhir Diubah'],
      rows: rows.map((r) => [
        r.id,
        r.slug,
        r.judul,
        r.kategori,
        r.ringkasan ?? '',
        r.urutan,
        yaTidak(r.tampil),
        jam(r.updatedAt),
      ]),
    }
  },
  bulk: async ({ ids, aksi }) => {
    if (aksi === 'hapus') {
      const { count } = await prisma.halamanInfo.deleteMany({ where: { id: { in: ids } } })
      return `${count} halaman info dihapus.`
    }
    if (aksi === 'tampil' || aksi === 'sembunyi') {
      const { count } = await prisma.halamanInfo.updateMany({
        where: { id: { in: ids } },
        data: { tampil: aksi === 'tampil' },
      })
      return `${count} halaman info ${aksi === 'tampil' ? 'ditampilkan' : 'disembunyikan'}.`
    }
    throw new Error('Aksi tidak dikenal.')
  },
  impor: (header, baris) =>
    terapkanImpor({
      header,
      baris,
      kunci: { alias: ['Slug'], label: 'Slug' },
      kolom: [
        { alias: ['Judul'], field: 'judul' },
        { alias: ['Kategori'], field: 'kategori' },
        { alias: ['Ringkasan'], field: 'ringkasan' },
        { alias: ['Urutan'], field: 'urutan', parse: (v) => (v === '' ? 0 : Number(v) || 0) },
        { alias: ['Tampil'], field: 'tampil', parse: (v) => parseYaTidak(v) },
      ],
      cari: async (slug) => {
        const r = await prisma.halamanInfo.findUnique({ where: { slug }, select: { id: true } })
        return r
      },
      perbarui: async (id, nilai) => {
        await prisma.halamanInfo.update({
          where: { id },
          data: {
            ...(typeof nilai.judul === 'string' && nilai.judul ? { judul: nilai.judul } : {}),
            ...(typeof nilai.kategori === 'string' && nilai.kategori ? { kategori: nilai.kategori } : {}),
            ...(typeof nilai.ringkasan === 'string' ? { ringkasan: nilai.ringkasan } : {}),
            ...(typeof nilai.urutan === 'number' ? { urutan: nilai.urutan } : {}),
            ...(typeof nilai.tampil === 'boolean' ? { tampil: nilai.tampil } : {}),
          },
        })
      },
    }),
}

const konten: DefinisiDaftar = {
  label: 'Teks Konten',
  tabel: async () => {
    const rows = await prisma.konten.findMany({ orderBy: [{ grup: 'asc' }, { urutan: 'asc' }] })
    return {
      header: ['Kunci', 'Label', 'Grup', 'Tipe', 'Nilai', 'Urutan', 'Tampil'],
      rows: rows.map((r) => [r.key, r.label, r.grup, r.tipe, r.nilai, r.urutan, yaTidak(r.tampil)]),
    }
  },
  bulk: async ({ ids, aksi }) => {
    if (aksi === 'hapus') {
      const { count } = await prisma.konten.deleteMany({ where: { id: { in: ids } } })
      return `${count} baris konten dihapus.`
    }
    if (aksi === 'tampil' || aksi === 'sembunyi') {
      const { count } = await prisma.konten.updateMany({
        where: { id: { in: ids } },
        data: { tampil: aksi === 'tampil' },
      })
      return `${count} baris konten ${aksi === 'tampil' ? 'ditampilkan' : 'disembunyikan'}.`
    }
    throw new Error('Aksi tidak dikenal.')
  },
  impor: (header, baris) =>
    terapkanImpor({
      header,
      baris,
      kunci: { alias: ['Kunci'], label: 'Kunci' },
      kolom: [
        { alias: ['Label'], field: 'label' },
        { alias: ['Nilai'], field: 'nilai' },
        { alias: ['Urutan'], field: 'urutan', parse: (v) => (v === '' ? 0 : Number(v) || 0) },
        { alias: ['Tampil'], field: 'tampil', parse: (v) => parseYaTidak(v) },
      ],
      cari: async (key) => {
        const r = await prisma.konten.findUnique({ where: { key }, select: { id: true } })
        return r
      },
      perbarui: async (id, nilai) => {
        await prisma.konten.update({
          where: { id },
          data: {
            ...(typeof nilai.label === 'string' && nilai.label ? { label: nilai.label } : {}),
            ...(typeof nilai.nilai === 'string' ? { nilai: nilai.nilai } : {}),
            ...(typeof nilai.urutan === 'number' ? { urutan: nilai.urutan } : {}),
            ...(typeof nilai.tampil === 'boolean' ? { tampil: nilai.tampil } : {}),
          },
        })
      },
    }),
}

const kontenItem: DefinisiDaftar = {
  label: 'Daftar Konten',
  tabel: async () => {
    const rows = await prisma.kontenItem.findMany({ orderBy: [{ grup: 'asc' }, { urutan: 'asc' }] })
    return {
      header: ['ID', 'Grup', 'Judul', 'Deskripsi', 'URL', 'Ikon', 'Urutan', 'Tampil'],
      rows: rows.map((r) => [
        r.id,
        r.grup,
        r.judul,
        r.deskripsi ?? '',
        r.url ?? '',
        r.ikon ?? '',
        r.urutan,
        yaTidak(r.tampil),
      ]),
    }
  },
  bulk: async ({ ids, aksi }) => {
    if (aksi === 'hapus') {
      const { count } = await prisma.kontenItem.deleteMany({ where: { id: { in: ids } } })
      return `${count} baris daftar konten dihapus.`
    }
    if (aksi === 'tampil' || aksi === 'sembunyi') {
      const { count } = await prisma.kontenItem.updateMany({
        where: { id: { in: ids } },
        data: { tampil: aksi === 'tampil' },
      })
      return `${count} baris daftar konten ${aksi === 'tampil' ? 'ditampilkan' : 'disembunyikan'}.`
    }
    throw new Error('Aksi tidak dikenal.')
  },
}

/* ------------------------------------------------------------- Link Pendaftaran */

const linkPendaftaran: DefinisiDaftar = {
  label: 'Link Pendaftaran',
  tabel: async () => {
    const rows = await prisma.registrationLink.findMany({ orderBy: { createdAt: 'desc' } })
    return {
      header: ['ID', 'Slug', 'Label', 'Kuota', 'Terpakai', 'Sisa', 'Kedaluwarsa', 'Aktif', 'Dibuat'],
      rows: rows.map((r) => [
        r.id,
        r.slug,
        r.label,
        r.quota ?? '',
        r.usedCount,
        r.quota == null ? '' : Math.max(0, r.quota - r.usedCount),
        tgl(r.expiresAt),
        yaTidak(r.isActive),
        jam(r.createdAt),
      ]),
    }
  },
  bulk: async ({ ids, aksi }) => {
    if (aksi === 'aktifkan' || aksi === 'nonaktifkan') {
      const { count } = await prisma.registrationLink.updateMany({
        where: { id: { in: ids } },
        data: { isActive: aksi === 'aktifkan' },
      })
      return `${count} link pendaftaran ${aksi === 'aktifkan' ? 'diaktifkan' : 'dinonaktifkan'}.`
    }
    throw new Error('Aksi tidak dikenal.')
  },
  impor: (header, baris) =>
    terapkanImpor({
      header,
      baris,
      kunci: { alias: ['Slug'], label: 'Slug' },
      kolom: [
        { alias: ['Label'], field: 'label' },
        { alias: ['Kuota'], field: 'kuota', parse: (v) => (v === '' ? null : Number(v) || null) },
        { alias: ['Kedaluwarsa'], field: 'expiresAt', parse: (v) => (v ? new Date(v) : null) },
        { alias: ['Aktif'], field: 'isActive', parse: (v) => parseYaTidak(v) },
      ],
      cari: async (slug) => {
        const r = await prisma.registrationLink.findUnique({ where: { slug }, select: { id: true } })
        return r
      },
      perbarui: async (id, nilai) => {
        await prisma.registrationLink.update({
          where: { id },
          data: {
            ...(typeof nilai.label === 'string' && nilai.label ? { label: nilai.label } : {}),
            ...('kuota' in nilai ? { quota: nilai.kuota as number | null } : {}),
            ...('expiresAt' in nilai ? { expiresAt: nilai.expiresAt as Date | null } : {}),
            ...(typeof nilai.isActive === 'boolean' ? { isActive: nilai.isActive } : {}),
          },
        })
      },
    }),
}

/* ---------------------------------------------------------------------- User */

const user: DefinisiDaftar = {
  label: 'User',
  roleMinimal: 1,
  tabel: async () => {
    const rows = await prisma.user.findMany({ include: { role: true }, orderBy: { createdAt: 'desc' } })
    return {
      header: ['ID', 'Nama', 'Email', 'Role', 'Aktif', 'Terdaftar'],
      rows: rows.map((r) => [
        r.id,
        r.nama,
        r.email,
        r.role.namaRole,
        yaTidak(r.isActive),
        jam(r.createdAt),
      ]),
    }
  },
  bulk: async ({ ids, aksi }) => {
    if (aksi === 'aktifkan' || aksi === 'nonaktifkan') {
      const { count } = await prisma.user.updateMany({
        where: { id: { in: ids } },
        data: { isActive: aksi === 'aktifkan' },
      })
      return `${count} user ${aksi === 'aktifkan' ? 'diaktifkan' : 'dinonaktifkan'}.`
    }
    throw new Error('Aksi tidak dikenal.')
  },
  impor: (header, baris) =>
    terapkanImpor({
      header,
      baris,
      kunci: { alias: ['Email'], label: 'Email' },
      kolom: [
        { alias: ['Nama'], field: 'nama' },
        { alias: ['Aktif'], field: 'isActive', parse: (v) => parseYaTidak(v) },
      ],
      cari: async (email) => {
        const r = await prisma.user.findUnique({ where: { email }, select: { id: true } })
        return r
      },
      perbarui: async (id, nilai) => {
        await prisma.user.update({
          where: { id },
          data: {
            ...(typeof nilai.nama === 'string' && nilai.nama ? { nama: nilai.nama } : {}),
            ...(typeof nilai.isActive === 'boolean' ? { isActive: nilai.isActive } : {}),
          },
        })
      },
    }),
}

/* ------------------------------------------------------------------- Program */

const program: DefinisiDaftar = {
  label: 'Program',
  roleMinimal: 1,
  tabel: async () => {
    const rows = await prisma.program.findMany({
      include: { _count: { select: { siswa: true } } },
      orderBy: { id: 'asc' },
    })
    return {
      header: [
        'ID',
        'Nama Program',
        'Status PSB',
        'Hari Belajar',
        'Waktu Belajar',
        'Tempat Belajar',
        'Durasi Belajar',
        'Persyaratan',
        'Jumlah Pendaftar',
        'Keterangan',
      ],
      rows: rows.map((r) => [
        r.id,
        r.namaProgram,
        r.statusPsb,
        r.hariBelajar ?? '',
        r.waktuBelajar ?? '',
        r.tempatBelajar ?? '',
        r.durasiBelajar ?? '',
        r.persyaratan ?? '',
        r._count.siswa,
        r.keterangan ?? '',
      ]),
    }
  },
  bulk: async ({ ids, aksi }) => {
    if (aksi === 'buka' || aksi === 'tutup') {
      const { count } = await prisma.program.updateMany({
        where: { id: { in: ids } },
        data: { statusPsb: aksi === 'buka' ? 'Buka' : 'Tutup' },
      })
      return `${count} program ${aksi === 'buka' ? 'dibuka' : 'ditutup'} untuk pendaftaran.`
    }
    throw new Error('Aksi tidak dikenal.')
  },
  impor: (header, baris) =>
    terapkanImpor({
      header,
      baris,
      kunci: { alias: ['Nama Program'], label: 'Nama Program' },
      kolom: [
        { alias: ['Status PSB'], field: 'statusPsb' },
        { alias: ['Hari Belajar'], field: 'hariBelajar' },
        { alias: ['Waktu Belajar'], field: 'waktuBelajar' },
        { alias: ['Tempat Belajar'], field: 'tempatBelajar' },
        { alias: ['Durasi Belajar'], field: 'durasiBelajar', parse: (v) => (v === '' ? null : Number(v) || null) },
        { alias: ['Persyaratan'], field: 'persyaratan' },
        { alias: ['Keterangan'], field: 'keterangan' },
      ],
      cari: async (nama) => {
        const r = await prisma.program.findFirst({ where: { namaProgram: nama }, select: { id: true } })
        return r
      },
      perbarui: async (id, nilai) => {
        await prisma.program.update({
          where: { id },
          data: {
            ...(typeof nilai.statusPsb === 'string' && nilai.statusPsb ? { statusPsb: nilai.statusPsb } : {}),
            ...(typeof nilai.hariBelajar === 'string' ? { hariBelajar: nilai.hariBelajar } : {}),
            ...(typeof nilai.waktuBelajar === 'string' ? { waktuBelajar: nilai.waktuBelajar } : {}),
            ...(typeof nilai.tempatBelajar === 'string' ? { tempatBelajar: nilai.tempatBelajar } : {}),
            ...('durasiBelajar' in nilai ? { durasiBelajar: nilai.durasiBelajar as number | null } : {}),
            ...(typeof nilai.persyaratan === 'string' ? { persyaratan: nilai.persyaratan } : {}),
            ...(typeof nilai.keterangan === 'string' ? { keterangan: nilai.keterangan } : {}),
          },
        })
      },
    }),
}

/* ------------------------------------------------------------------- Berita */

const beritaKategori: DefinisiDaftar = {
  label: 'Kategori Berita',
  tabel: async () => {
    const rows = await prisma.postKategori.findMany({
      orderBy: [{ urutan: 'asc' }, { id: 'asc' }],
      include: { _count: { select: { posts: true } } },
    })
    return {
      header: ['ID', 'Slug', 'Nama', 'Deskripsi', 'SEO Title', 'SEO Description', 'Urutan', 'Tampil', 'Jumlah Post'],
      rows: rows.map((r) => [
        r.id,
        r.slug,
        r.nama,
        r.deskripsi ?? '',
        r.seoTitle ?? '',
        r.seoDescription ?? '',
        r.urutan,
        yaTidak(r.tampil),
        r._count.posts,
      ]),
    }
  },
  bulk: async ({ ids, aksi }) => {
    if (aksi === 'hapus') {
      const { count } = await prisma.postKategori.deleteMany({ where: { id: { in: ids } } })
      return `${count} kategori dihapus.`
    }
    if (aksi === 'tampil' || aksi === 'sembunyi') {
      const { count } = await prisma.postKategori.updateMany({
        where: { id: { in: ids } },
        data: { tampil: aksi === 'tampil' },
      })
      return `${count} kategori ${aksi === 'tampil' ? 'ditampilkan' : 'disembunyikan'}.`
    }
    throw new Error('Aksi tidak dikenal.')
  },
}

const beritaTag: DefinisiDaftar = {
  label: 'Tag Berita',
  tabel: async () => {
    const rows = await prisma.postTag.findMany({
      orderBy: { nama: 'asc' },
      include: { _count: { select: { posts: true } } },
    })
    return {
      header: ['ID', 'Slug', 'Nama', 'Deskripsi', 'SEO Title', 'SEO Description', 'Jumlah Post'],
      rows: rows.map((r) => [
        r.id,
        r.slug,
        r.nama,
        r.deskripsi ?? '',
        r.seoTitle ?? '',
        r.seoDescription ?? '',
        r._count.posts,
      ]),
    }
  },
  bulk: async ({ ids, aksi }) => {
    if (aksi === 'hapus') {
      const { count } = await prisma.postTag.deleteMany({ where: { id: { in: ids } } })
      return `${count} tag dihapus.`
    }
    throw new Error('Aksi tidak dikenal.')
  },
}

const instagram: DefinisiDaftar = {
  label: 'Instagram',
  tabel: async () => {
    const rows = await prisma.instagramAccount.findMany({
      orderBy: { id: 'asc' },
      include: { kategori: true, _count: { select: { posts: true } } },
    })
    return {
      header: ['ID', 'Username', 'Kategori', 'Aktif', 'Sinkron Otomatis', 'Sinkron Terakhir', 'Jumlah Postingan', 'Error'],
      rows: rows.map((r) => [
        r.id,
        r.username,
        r.kategori.nama,
        yaTidak(r.isActive),
        yaTidak(r.autoSync),
        jam(r.lastSyncAt),
        r._count.posts,
        (r.lastError ?? '').slice(0, 200),
      ]),
    }
  },
}

/* -------------------------------------------------------- Pengaturan Absensi */

const shift: DefinisiDaftar = {
  label: 'Shift',
  tabel: async () => {
    const rows = await prisma.shift.findMany({ orderBy: { nama: 'asc' } })
    return {
      header: ['ID', 'Nama', 'Jam Masuk', 'Jam Pulang', 'Toleransi (menit)', 'Istirahat Mulai', 'Istirahat Selesai', 'Aktif'],
      rows: rows.map((r) => [
        r.id,
        r.nama,
        r.jamMasuk,
        r.jamPulang,
        r.toleransiMenit,
        r.jamIstirahatMulai ?? '',
        r.jamIstirahatSelesai ?? '',
        yaTidak(r.isActive),
      ]),
    }
  },
}

const hariLibur: DefinisiDaftar = {
  label: 'Hari Libur',
  tabel: async () => {
    const rows = await prisma.hariLibur.findMany({ orderBy: { tanggalMulai: 'asc' } })
    return {
      header: ['Periode', 'Nama', 'Jenis'],
      rows: rows.map((r) => [
        formatPeriodeLibur(r.tanggalMulai, r.tanggalSelesai),
        r.nama,
        r.jenis,
      ]),
    }
  },
}

const jadwalShift: DefinisiDaftar = {
  label: 'Jadwal Shift',
  tabel: async () => {
    const rows = await prisma.jadwalShift.findMany({
      include: { pegawai: true, shift: true },
      orderBy: [{ pegawaiId: 'asc' }, { hari: 'asc' }],
    })
    const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
    return {
      header: ['Pegawai', 'Hari', 'Shift'],
      rows: rows.map((r) => [r.pegawai.nama, NAMA_HARI[r.hari] ?? String(r.hari), r.shift.nama]),
    }
  },
}

/* ------------------------------------------------------------- Pengaturan PSB */

const psbInfo: DefinisiDaftar = {
  label: 'Pengaturan PSB',
  tabel: async () => {
    const rows = await prisma.infoPsb.findMany({ orderBy: { tahunAjaran: 'desc' } })
    return {
      header: [
        'Tahun Ajaran',
        'Status',
        'Buka',
        'Tutup',
        'Kuota Ikhwan',
        'Kuota Akhwat',
        'Biaya Pendaftaran',
        'Biaya Pangkal',
        'Biaya Semester',
        'Biaya Cicilan Bulanan',
        'Link Grup',
      ],
      rows: rows.map((r) => [
        r.tahunAjaran,
        r.statusPsb,
        jam(r.datetimeOpen),
        jam(r.datetimeClosed),
        r.quotaIkhwan ?? '',
        r.quotaAkhwat ?? '',
        r.biayaPendaftaran,
        r.biayaPangkal,
        r.biayaKuliahSemester,
        r.biayaCicilanBulanan,
        r.linkGroup ?? '',
      ]),
    }
  },
}

/* ------------------------------------------------------------------- KIAS */

const kias: DefinisiDaftar = {
  label: 'Rekap KIAS',
  tabel: async () => {
    const jenis = await prisma.kiasJenisProgram.findMany({
      orderBy: { urutan: 'asc' },
      include: { programs: { orderBy: { id: 'asc' } } },
    })
    const semua = await prisma.kiasSantri.findMany({ select: { programId: true, jk: true, tahunPsb: true } })
    const header = ['Jenjang', 'Kelas', 'Status PSB', 'Tahun PSB', 'Pendaftar Ikhwan', 'Pendaftar Akhwat', 'Total Pendaftar']
    const rows: BarisTabel = []
    for (const j of jenis) {
      for (const p of j.programs) {
        const daftar = semua.filter((s) => s.programId === p.id)
        rows.push([
          j.namaJenis,
          p.namaProgram,
          p.statusPsb,
          daftar[0]?.tahunPsb ?? '',
          daftar.filter((s) => s.jk === 'Laki-Laki').length,
          daftar.filter((s) => s.jk === 'Perempuan').length,
          daftar.length,
        ])
      }
    }
    return { header, rows }
  },
}

/* ------------------------------------------------------------ KIAS Daftar */

const KIAS_STATUS_PENDAFTARAN = ['Menunggu', 'Diterima', 'Ditolak']
const KIAS_STATUS_TRANSFER = ['Cek', 'Valid', 'Invalid']

const kiasPendaftaran: DefinisiDaftar = {
  label: 'Pendaftar KIAS',
  bulk: async ({ ids, aksi }) => {
    if (aksi === 'terima' || aksi === 'tolak' || aksi === 'menunggu') {
      const status = aksi === 'terima' ? 'Diterima' : aksi === 'tolak' ? 'Ditolak' : 'Menunggu'
      const { count } = await prisma.kiasSantri.updateMany({
        where: { id: { in: ids } },
        data: { statusPendaftaran: status, ...(status === 'Diterima' ? { tglVerifikasi: new Date() } : {}) },
      })
      return `${count} pendaftar diubah jadi "${status}".`
    }
    if (aksi === 'transfer-valid' || aksi === 'transfer-invalid' || aksi === 'transfer-cek') {
      const status = aksi === 'transfer-valid' ? 'Valid' : aksi === 'transfer-invalid' ? 'Invalid' : 'Cek'
      const { count } = await prisma.kiasSantri.updateMany({
        where: { id: { in: ids } },
        data: { statusTransfer: status },
      })
      return `${count} pendaftar diubah jadi transfer "${status}".`
    }
    if (aksi === 'notifikasi') {
      const { count } = await prisma.kiasSantri.updateMany({
        where: { id: { in: ids } },
        data: { kirimNotifikasi: true },
      })
      return `${count} pendaftar ditandai untuk dikirim notifikasi.`
    }
    throw new Error('Aksi tidak dikenal.')
  },
  impor: (header, baris) =>
    terapkanImpor({
      header,
      baris,
      kunci: { alias: ['Kode Registrasi'], label: 'Kode Registrasi' },
      kolom: [
        { alias: ['Nama Lengkap'], field: 'nama' },
        { alias: ['Status Pendaftaran'], field: 'statusPendaftaran' },
        { alias: ['Status Transfer'], field: 'statusTransfer' },
        { alias: ['Alasan'], field: 'alasanPenolakan' },
      ],
      cari: async (kode) => {
        const r = await prisma.kiasSantri.findUnique({ where: { kodeRegistrasi: kode }, select: { id: true } })
        return r
      },
      perbarui: async (id, nilai) => {
        await prisma.kiasSantri.update({
          where: { id },
          data: {
            ...(typeof nilai.nama === 'string' && nilai.nama ? { nama: nilai.nama } : {}),
            ...(typeof nilai.statusPendaftaran === 'string' && KIAS_STATUS_PENDAFTARAN.includes(nilai.statusPendaftaran)
              ? { statusPendaftaran: nilai.statusPendaftaran }
              : {}),
            ...(typeof nilai.statusTransfer === 'string' && KIAS_STATUS_TRANSFER.includes(nilai.statusTransfer)
              ? { statusTransfer: nilai.statusTransfer }
              : {}),
            ...(typeof nilai.alasanPenolakan === 'string' ? { alasanPenolakan: nilai.alasanPenolakan } : {}),
          },
        })
      },
    }),
}

/* ---------------------------------------------------------------- Registri */


export const DAFTAR: Record<string, DefinisiDaftar> = {
  info,
  konten,
  'konten-item': kontenItem,
  'link-pendaftaran': linkPendaftaran,
  user,
  program,
  'berita-kategori': beritaKategori,
  'berita-tag': beritaTag,
  instagram,
  shift,
  'hari-libur': hariLibur,
  'jadwal-shift': jadwalShift,
  'psb-info': psbInfo,
  kias,
  'kias-pendaftaran': kiasPendaftaran,
}

export function definisiDaftar(nama: string): DefinisiDaftar | null {
  return DAFTAR[nama] ?? null
}
