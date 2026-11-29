/**
 * Tambah program KIAS HMI (Halaqoh Mulazamah Intensif).
 *
 * Idempotent: aman dijalankan ulang. Jenis program dicari by slug, kelas
 * dicari by nama + jenis. Status PSB kelas awal "Tutup" supaya pendaftaran
 * belum dibuka sebelum jadwal disahkan owner.
 *
 * Pemakaian:
 *   DATABASE_URL="mysql://USER:PASS@HOST:3306/syathiby_mahadaly" \
 *   npx tsx prisma/tambah-program-hmi.ts
 */
import 'dotenv/config'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { PrismaClient } from '../src/generated/prisma/client'

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL!) })

const JENIS_ID = 5
const JENIS_SLUG = 'halaqoh-mulazamah-intensif'

const JENIS = {
  slug: JENIS_SLUG,
  namaJenis: 'HMI (Halaqoh Mulazamah Intensif)',
  urutan: 5,
  tagline: 'Pengajian mulazamah intensif dalam format halaqah untuk memperdalam hafalan dan ilmu agama',
  muqoddimah:
    'Halaqoh Mulazamah Intensif (HMI) adalah program pengajian intensif yang menggabungkan tahfidz (menghafal Al-Qur\'an), murajaah (mengulang hafalan), dan tadrib (latihan murojaah bersama) dalam jadwal yang terstruktur. Setiap pertemuan dimulai dengan tilawah bersama, dilanjutkan murajaah dan tadrib, lalu ditutup dengan ta-lim yang membahas hukum dan praktiknya.',
  kompetensi: [
    'Mampu menghafal Al-Qur\'an secara bertahap dengan tartil yang sesuai',
    'Terbiasa melakukan murajaah harian dan menjaga hafalan secara rutin',
    'Memahami hukum tajwid dasar dan menerapkannya ketika membaca',
    'Memahami dasar-dasar aqidah dan fiqih yang berjalan di ma\'had',
    'Terbiasa berdiskusi dan bertanya di forum halaqah',
  ].join('\n'),
  peserta: [
    'Ikhwan dan akhwat yang sudah bisa membaca Al-Qur\'an dengan lancar',
    'Santri yang sedang menjalankan hafalan dan ingin mempermantap murojaah-nya',
    'Santri yang ingin memperdalam ilmu agama di luar jam pelajaran kelas',
  ].join('\n'),
}

const PROGRAM = {
  namaProgram: 'HMI',
  jenisProgramId: JENIS_ID,
  tempatBelajar: "Ma'had Imam Syathiby",
  hariBelajar: 'Sabtu',
  waktuBelajar: '07:30 - 11:45',
  durasiBelajar: 1,
  persyaratan: '-',
  statusPsb: 'Tutup',
  warna: '#7C4DFF',
}

async function main() {
  const jenis = await prisma.kiasJenisProgram.findUnique({ where: { slug: JENIS_SLUG } })
  if (jenis) {
    await prisma.kiasJenisProgram.update({ where: { id: jenis.id }, data: JENIS })
    console.log(`Jenis program diperbarui: ${jenis.id} ${JENIS.namaJenis}`)
  } else {
    const dibuat = await prisma.kiasJenisProgram.create({ data: { id: JENIS_ID, ...JENIS } })
    console.log(`Jenis program dibuat: ${dibuat.id} ${dibuat.namaJenis}`)
  }

  const program = await prisma.kiasProgram.findFirst({
    where: { namaProgram: PROGRAM.namaProgram, jenisProgramId: JENIS_ID },
  })
  if (program) {
    await prisma.kiasProgram.update({ where: { id: program.id }, data: PROGRAM })
    console.log(`Kelas diperbarui: ${program.id} ${PROGRAM.namaProgram} (${PROGRAM.statusPsb})`)
  } else {
    const dibuat = await prisma.kiasProgram.create({ data: PROGRAM })
    console.log(`Kelas dibuat: ${dibuat.id} ${dibuat.namaProgram} (${dibuat.statusPsb})`)
  }
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
