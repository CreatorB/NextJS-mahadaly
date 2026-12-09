-- Migration: pola jadwal per pekan (materi + pengajar per hari & jam).
--
-- Tabel `jadwal_materi_pekan`: satu baris = satu sesi pada pola mingguan.
-- `pekan` = putaran 1-4 (sama dengan `hitungMingguBulan`), `hari` = 0=Minggu .. 6=Sabtu.
-- Pola ini berlaku berulang tiap bulan, jadi admin cukup isi sekali untuk tiap pekan.
--
-- Seed di bawah adalah jadwal "Pekan ke-2" yang dikirim pemilik (8 Des 2026):
--   Jumat 11 Des 20.00-21.15  Maharatul Kalam (Ust. Rahmat) - zoom
--   Sabtu 12 Des  Ayat Ahkam (Ust. Yasir), Nahwu (Ust. Derma), Fikih (Ust. Cecep Nurokman) - zoom
--   Sabtu 12 Des  13.00-14.15   Ushul Fikih (Ust. Irham Maulana) - offline
-- Jam 3 sesi zoom belum pasti -> diisi jam slot sebagai perkiraan + catatan, admin bisa mengoreksi.
--
-- Idempotent: aman dijalankan berkali-kali.

CREATE TABLE `jadwal_materi_pekan` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `pekan` INT NOT NULL,
  `hari` INT NOT NULL,
  `jam_mulai` VARCHAR(191) NOT NULL,
  `jam_selesai` VARCHAR(191) NOT NULL,
  `materi` VARCHAR(191) NOT NULL,
  `pengajar_id` INT NULL,
  `prodi` VARCHAR(191) NULL,
  `kelas` VARCHAR(191) NULL,
  `daring` TINYINT(1) NOT NULL DEFAULT 0,
  `catatan` TEXT NULL,
  `tampil` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `jadwal_materi_pekan_pekan_hari_idx` (`pekan`, `hari`),
  KEY `jadwal_materi_pekan_pengajar_id_idx` (`pengajar_id`),
  CONSTRAINT `jadwal_materi_pekan_pengajar_id_fkey` FOREIGN KEY (`pengajar_id`)
    REFERENCES `pegawai` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `jadwal_materi_pekan` (`pekan`, `hari`, `jam_mulai`, `jam_selesai`, `materi`, `pengajar_id`, `prodi`, `kelas`, `daring`, `catatan`, `tampil`, `created_at`, `updated_at`)
SELECT 2, 5, '20:00', '21:15', 'Maharatul Kalam', p.id, 'HKI', 'HKI', 1, 'Kelas Zoom Jumat seperti biasa.', 1, NOW(3), NOW(3)
FROM `pegawai` p WHERE p.nama = 'Rahmat Hidayat Bachtiar'
  AND NOT EXISTS (SELECT 1 FROM `jadwal_materi_pekan` j WHERE j.pekan = 2 AND j.hari = 5 AND j.materi = 'Maharatul Kalam');

INSERT INTO `jadwal_materi_pekan` (`pekan`, `hari`, `jam_mulai`, `jam_selesai`, `materi`, `pengajar_id`, `prodi`, `kelas`, `daring`, `catatan`, `tampil`, `created_at`, `updated_at`)
SELECT 2, 6, '07:30', '08:45', 'Ayat Ahkam', p.id, 'HKI', 'HKI', 1, 'Online Zoom - waktunya diinfokan dosen.', 1, NOW(3), NOW(3)
FROM `pegawai` p WHERE p.nama = 'Muhammad Yasir'
  AND NOT EXISTS (SELECT 1 FROM `jadwal_materi_pekan` j WHERE j.pekan = 2 AND j.hari = 6 AND j.materi = 'Ayat Ahkam');

INSERT INTO `jadwal_materi_pekan` (`pekan`, `hari`, `jam_mulai`, `jam_selesai`, `materi`, `pengajar_id`, `prodi`, `kelas`, `daring`, `catatan`, `tampil`, `created_at`, `updated_at`)
SELECT 2, 6, '08:50', '10:05', 'Nahwu', p.id, 'HKI', 'HKI', 1, 'Online Zoom - waktunya diinfokan dosen.', 1, NOW(3), NOW(3)
FROM `pegawai` p WHERE p.nama = 'Derma Permana'
  AND NOT EXISTS (SELECT 1 FROM `jadwal_materi_pekan` j WHERE j.pekan = 2 AND j.hari = 6 AND j.materi = 'Nahwu');

INSERT INTO `jadwal_materi_pekan` (`pekan`, `hari`, `jam_mulai`, `jam_selesai`, `materi`, `pengajar_id`, `prodi`, `kelas`, `daring`, `catatan`, `tampil`, `created_at`, `updated_at`)
SELECT 2, 6, '10:10', '11:25', 'Fikih', p.id, 'HKI', 'HKI', 1, 'Online Zoom - waktunya diinfokan dosen.', 1, NOW(3), NOW(3)
FROM `pegawai` p WHERE p.nama = 'Cecep Nurokman'
  AND NOT EXISTS (SELECT 1 FROM `jadwal_materi_pekan` j WHERE j.pekan = 2 AND j.hari = 6 AND j.materi = 'Fikih');

INSERT INTO `jadwal_materi_pekan` (`pekan`, `hari`, `jam_mulai`, `jam_selesai`, `materi`, `pengajar_id`, `prodi`, `kelas`, `daring`, `catatan`, `tampil`, `created_at`, `updated_at`)
SELECT 2, 6, '13:00', '14:15', 'Ushul Fikih', p.id, 'HKI', 'HKI', 0, 'Offline - di kelas seperti biasa.', 1, NOW(3), NOW(3)
FROM `pegawai` p WHERE p.nama = 'Irham Maulana'
  AND NOT EXISTS (SELECT 1 FROM `jadwal_materi_pekan` j WHERE j.pekan = 2 AND j.hari = 6 AND j.materi = 'Ushul Fikih');

-- Judul & subjudul section jadwal di halaman program (disunting dari panel admin).
INSERT INTO `konten` (`kunci`, `label`, `tipe`, `grup`, `nilai`, `urutan`, `tampil`, `updated_at`)
SELECT 'program.hki.jadwal.judul', 'Program HKI - Judul jadwal', 'teks', 'program', 'Jadwal Perkuliahan', 110, 1, NOW(3)
WHERE NOT EXISTS (SELECT 1 FROM `konten` WHERE `kunci` = 'program.hki.jadwal.judul');

INSERT INTO `konten` (`kunci`, `label`, `tipe`, `grup`, `nilai`, `urutan`, `tampil`, `updated_at`)
SELECT 'program.hki.jadwal.subjudul', 'Program HKI - Subjudul jadwal', 'teks', 'program', 'Pola jadwal pekan berjalan beserta materi dan pengajarnya.', 111, 1, NOW(3)
WHERE NOT EXISTS (SELECT 1 FROM `konten` WHERE `kunci` = 'program.hki.jadwal.subjudul');
