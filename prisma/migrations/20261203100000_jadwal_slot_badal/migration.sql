-- Jadwal per pekan + slot waktu, sesi Kelas Zoom Jumat, ketersediaan pengajar,
-- dan transaksi badal (dosen pengganti).
--
-- 1. Kelompok pegawai (pegawai/dosen vs pengajar/prodi) - tiap kelompok punya slot jam sendiri.
-- 2. Slot waktu: Jam ke 1..4 per kelompok + slot "Kelas Zoom Jumat" 20:00-21:15.
-- 3. Jadwal per pegawai per Pekan (I..IV) per slot, dengan tanggal efektif supaya rekap
--    bulan yang sudah lewat tidak berubah saat admin menyunting jadwal.
-- 4. Sesi kelas (rincian Kelas Zoom Jumat: materi, pengajar, prodi, kelas, catatan).
-- 5. Ketersediaan pengajar per tanggal + slot (dasar validasi pengganti).
-- 6. Transaksi badal: pengajar asli -> dosen pengganti pada tanggal + slot.
-- 7. Log export absensi.
-- 8. Jam operasional kehadiran pegawai Ma'had Syathiby jadi 08:15 - 13:00.

CREATE TABLE IF NOT EXISTS `kelompok` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `kode` VARCHAR(40) NOT NULL,
  `nama` VARCHAR(120) NOT NULL,
  `keterangan` TEXT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `kelompok_kode_key` (`kode`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `slot_waktu` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `kode` VARCHAR(60) NOT NULL,
  `nama` VARCHAR(120) NOT NULL,
  `kelompok_id` INT NULL,
  `hari` INT NULL,
  `jam_mulai` VARCHAR(8) NOT NULL,
  `jam_selesai` VARCHAR(8) NOT NULL,
  `urutan` INT NOT NULL DEFAULT 1,
  `tipe` VARCHAR(20) NOT NULL DEFAULT 'reguler',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `slot_waktu_kode_key` (`kode`),
  KEY `slot_waktu_kelompok_id_idx` (`kelompok_id`),
  KEY `slot_waktu_is_active_idx` (`is_active`),
  CONSTRAINT `slot_waktu_kelompok_id_fkey` FOREIGN KEY (`kelompok_id`) REFERENCES `kelompok` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `jadwal_pegawai` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `pegawai_id` INT NOT NULL,
  `pekan` INT NOT NULL,
  `slot_id` INT NOT NULL,
  `tanggal_efektif` DATE NOT NULL,
  `tanggal_berakhir` DATE NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `jadwal_pegawai_pegawai_id_pekan_slot_id_tanggal_efektif_key` (`pegawai_id`, `pekan`, `slot_id`, `tanggal_efektif`),
  KEY `jadwal_pegawai_pegawai_id_idx` (`pegawai_id`),
  KEY `jadwal_pegawai_tanggal_efektif_idx` (`tanggal_efektif`),
  CONSTRAINT `jadwal_pegawai_pegawai_id_fkey` FOREIGN KEY (`pegawai_id`) REFERENCES `pegawai` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `jadwal_pegawai_slot_id_fkey` FOREIGN KEY (`slot_id`) REFERENCES `slot_waktu` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sesi_kelas` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `tanggal` DATE NOT NULL,
  `slot_id` INT NULL,
  `jam_mulai` VARCHAR(8) NOT NULL,
  `jam_selesai` VARCHAR(8) NOT NULL,
  `materi` VARCHAR(191) NOT NULL,
  `pengajar_id` INT NULL,
  `prodi` VARCHAR(191) NULL,
  `kelas` VARCHAR(191) NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'terjadwal',
  `catatan` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `sesi_kelas_tanggal_idx` (`tanggal`),
  KEY `sesi_kelas_pengajar_id_idx` (`pengajar_id`),
  CONSTRAINT `sesi_kelas_slot_id_fkey` FOREIGN KEY (`slot_id`) REFERENCES `slot_waktu` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `sesi_kelas_pengajar_id_fkey` FOREIGN KEY (`pengajar_id`) REFERENCES `pegawai` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ketersediaan_pengajar` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `pegawai_id` INT NOT NULL,
  `tanggal` DATE NOT NULL,
  `slot_id` INT NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'pending',
  `catatan` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `ketersediaan_pengajar_pegawai_id_tanggal_slot_id_key` (`pegawai_id`, `tanggal`, `slot_id`),
  KEY `ketersediaan_pengajar_tanggal_idx` (`tanggal`),
  CONSTRAINT `ketersediaan_pengajar_pegawai_id_fkey` FOREIGN KEY (`pegawai_id`) REFERENCES `pegawai` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `ketersediaan_pengajar_slot_id_fkey` FOREIGN KEY (`slot_id`) REFERENCES `slot_waktu` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `transaksi_badal` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `tanggal` DATE NOT NULL,
  `slot_id` INT NOT NULL,
  `sesi_id` INT NULL,
  `pengajar_asli_id` INT NOT NULL,
  `pengajar_pengganti_id` INT NOT NULL,
  `alasan` TEXT NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'diajukan',
  `catatan` TEXT NULL,
  `created_by_id` INT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `transaksi_badal_tanggal_slot_id_pengajar_asli_id_key` (`tanggal`, `slot_id`, `pengajar_asli_id`),
  KEY `transaksi_badal_tanggal_idx` (`tanggal`),
  KEY `transaksi_badal_pengajar_pengganti_id_idx` (`pengajar_pengganti_id`),
  CONSTRAINT `transaksi_badal_slot_id_fkey` FOREIGN KEY (`slot_id`) REFERENCES `slot_waktu` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `transaksi_badal_sesi_id_fkey` FOREIGN KEY (`sesi_id`) REFERENCES `sesi_kelas` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `transaksi_badal_pengajar_asli_id_fkey` FOREIGN KEY (`pengajar_asli_id`) REFERENCES `pegawai` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `transaksi_badal_pengajar_pengganti_id_fkey` FOREIGN KEY (`pengajar_pengganti_id`) REFERENCES `pegawai` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `log_export_absensi` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `tipe` VARCHAR(30) NOT NULL,
  `bulan` VARCHAR(10) NULL,
  `format` VARCHAR(10) NULL,
  `jumlah_baris` INT NOT NULL DEFAULT 0,
  `actor_id` INT NULL,
  `actor_nama` VARCHAR(120) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `log_export_absensi_created_at_idx` (`created_at`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

SET @kolom_kelompok := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pegawai' AND COLUMN_NAME = 'kelompok_id'
);
SET @sql_kolom := IF(
  @kolom_kelompok = 0,
  'ALTER TABLE `pegawai` ADD COLUMN `kelompok_id` INT NULL',
  'SELECT 1'
);
PREPARE stmt_kolom FROM @sql_kolom;
EXECUTE stmt_kolom;
DEALLOCATE PREPARE stmt_kolom;

INSERT IGNORE INTO `kelompok` (`kode`, `nama`, `keterangan`) VALUES
  ('pegawai', 'Pegawai & Dosen', 'Blok atas rekap: pegawai, pengurus, dan dosen'),
  ('pengajar', 'Pengajar & Prodi', 'Blok bawah rekap: pengajar dan ketua prodi');

SET @fk_kelompok := (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'pegawai'
    AND CONSTRAINT_NAME = 'pegawai_kelompok_id_fkey'
);
SET @sql_fk := IF(
  @fk_kelompok = 0,
  'ALTER TABLE `pegawai` ADD CONSTRAINT `pegawai_kelompok_id_fkey` FOREIGN KEY (`kelompok_id`) REFERENCES `kelompok` (`id`) ON DELETE SET NULL ON UPDATE CASCADE',
  'SELECT 1'
);
PREPARE stmt_fk FROM @sql_fk;
EXECUTE stmt_fk;
DEALLOCATE PREPARE stmt_fk;

SET @kelompok_pegawai := (SELECT `id` FROM `kelompok` WHERE `kode` = 'pegawai' LIMIT 1);
SET @kelompok_pengajar := (SELECT `id` FROM `kelompok` WHERE `kode` = 'pengajar' LIMIT 1);

INSERT IGNORE INTO `slot_waktu` (`kode`, `nama`, `kelompok_id`, `hari`, `jam_mulai`, `jam_selesai`, `urutan`, `tipe`) VALUES
  ('pegawai-jam-1', 'Jam ke 1', @kelompok_pegawai, NULL, '07:30', '08:45', 1, 'reguler'),
  ('pegawai-jam-2', 'Jam ke 2', @kelompok_pegawai, NULL, '08:50', '09:25', 2, 'reguler'),
  ('pegawai-jam-3', 'Jam ke 3', @kelompok_pegawai, NULL, '10:10', '11:25', 3, 'reguler'),
  ('pegawai-jam-4', 'Jam ke 4', @kelompok_pegawai, NULL, '13:00', '14:15', 4, 'reguler'),
  ('pengajar-jam-1', 'Jam ke 1', @kelompok_pengajar, NULL, '07:30', '08:25', 1, 'reguler'),
  ('pengajar-jam-2', 'Jam ke 2', @kelompok_pengajar, NULL, '08:30', '09:25', 2, 'reguler'),
  ('pengajar-jam-3', 'Jam ke 3', @kelompok_pengajar, NULL, '09:45', '10:40', 3, 'reguler'),
  ('pengajar-jam-4', 'Jam ke 4', @kelompok_pengajar, NULL, '10:45', '11:40', 4, 'reguler'),
  ('zoom-jumat', 'Kelas Zoom Jumat', NULL, 5, '20:00', '21:15', 5, 'zoom_jumat');

ALTER TABLE `pengaturan_absensi`
  MODIFY COLUMN `jam_masuk` VARCHAR(8) NOT NULL DEFAULT '08:15:00',
  MODIFY COLUMN `jam_pulang` VARCHAR(8) NOT NULL DEFAULT '13:00:00';

UPDATE `pengaturan_absensi`
SET `jam_masuk` = '08:15:00', `jam_pulang` = '13:00:00'
WHERE `id` = 1 AND `jam_masuk` = '07:00:00' AND `jam_pulang` = '15:00:00';
