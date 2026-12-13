-- Migration: absensi siswa (master kelas, roster kelas, kehadiran per sesi).
--
-- 1. `kelas` = master kelas/romongan (kode, nama, prodi, program, wali).
-- 2. `kelas_santri` = roster anggota kelas (Santri Ma'had Aly atau KiasSantri),
--    unik berpasangan dengan `kelas_id`.
-- 3. `absensi_siswa` = kehadiran per sesi; anchor `sesi_kelas.id`, unik per
--    (sesi, siswa) supaya satu kelas yang punya beberapa slot sehari tidak tercampur.
-- 4. `sesi_kelas.kelas_id` = penanda kelas milik sesi (relasi ke `kelas`).
--
-- Tidak ada DROP tabel/kolom dan tidak ada perubahan data lama.
-- Idempotent: aman dijalankan berkali-kali (aman juga di MySQL 8 dan MariaDB).

CREATE TABLE IF NOT EXISTS `kelas` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `kode` VARCHAR(191) NOT NULL,
  `nama` VARCHAR(191) NOT NULL,
  `prodi` VARCHAR(191) NULL,
  `program_id` INT NULL,
  `kias_program_id` INT NULL,
  `tahun_psb` VARCHAR(191) NULL,
  `wali_id` INT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `kelas_kode_key` (`kode`),
  KEY `kelas_program_id_idx` (`program_id`),
  KEY `kelas_kias_program_id_idx` (`kias_program_id`),
  KEY `kelas_wali_id_idx` (`wali_id`),
  KEY `kelas_tahun_psb_idx` (`tahun_psb`),
  CONSTRAINT `kelas_program_id_fkey` FOREIGN KEY (`program_id`)
    REFERENCES `program` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `kelas_kias_program_id_fkey` FOREIGN KEY (`kias_program_id`)
    REFERENCES `kias_program` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `kelas_wali_id_fkey` FOREIGN KEY (`wali_id`)
    REFERENCES `pegawai` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `kelas_santri` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `kelas_id` INT NOT NULL,
  `santri_id` INT NULL,
  `kias_santri_id` INT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'aktif',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `kelas_santri_kelas_id_santri_id_key` (`kelas_id`, `santri_id`),
  UNIQUE KEY `kelas_santri_kelas_id_kias_santri_id_key` (`kelas_id`, `kias_santri_id`),
  KEY `kelas_santri_santri_id_idx` (`santri_id`),
  KEY `kelas_santri_kias_santri_id_idx` (`kias_santri_id`),
  CONSTRAINT `kelas_santri_kelas_id_fkey` FOREIGN KEY (`kelas_id`)
    REFERENCES `kelas` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `kelas_santri_santri_id_fkey` FOREIGN KEY (`santri_id`)
    REFERENCES `santri` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `kelas_santri_kias_santri_id_fkey` FOREIGN KEY (`kias_santri_id`)
    REFERENCES `kias_santri` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `absensi_siswa` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `sesi_id` INT NOT NULL,
  `santri_id` INT NULL,
  `kias_santri_id` INT NULL,
  `kelas_id` INT NULL,
  `tanggal` DATE NOT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'belum',
  `jam_masuk` DATETIME(3) NULL,
  `metode` VARCHAR(191) NOT NULL DEFAULT 'manual',
  `dicatat_oleh_id` INT NULL,
  `keterangan` VARCHAR(255) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `absensi_siswa_sesi_id_santri_id_key` (`sesi_id`, `santri_id`),
  UNIQUE KEY `absensi_siswa_sesi_id_kias_santri_id_key` (`sesi_id`, `kias_santri_id`),
  KEY `absensi_siswa_tanggal_idx` (`tanggal`),
  KEY `absensi_siswa_santri_id_tanggal_idx` (`santri_id`, `tanggal`),
  KEY `absensi_siswa_kias_santri_id_tanggal_idx` (`kias_santri_id`, `tanggal`),
  KEY `absensi_siswa_kelas_id_tanggal_idx` (`kelas_id`, `tanggal`),
  CONSTRAINT `absensi_siswa_sesi_id_fkey` FOREIGN KEY (`sesi_id`)
    REFERENCES `sesi_kelas` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `absensi_siswa_santri_id_fkey` FOREIGN KEY (`santri_id`)
    REFERENCES `santri` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `absensi_siswa_kias_santri_id_fkey` FOREIGN KEY (`kias_santri_id`)
    REFERENCES `kias_santri` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `absensi_siswa_kelas_id_fkey` FOREIGN KEY (`kelas_id`)
    REFERENCES `kelas` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `absensi_siswa_dicatat_oleh_id_fkey` FOREIGN KEY (`dicatat_oleh_id`)
    REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @kolom := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sesi_kelas' AND COLUMN_NAME = 'kelas_id'
);
SET @sql_kolom := IF(
  @kolom = 0,
  'ALTER TABLE `sesi_kelas` ADD COLUMN `kelas_id` INT NULL',
  'SELECT 1'
);
PREPARE stmt_kolom FROM @sql_kolom;
EXECUTE stmt_kolom;
DEALLOCATE PREPARE stmt_kolom;

SET @indeks := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sesi_kelas' AND INDEX_NAME = 'sesi_kelas_kelas_id_idx'
);
SET @sql_indeks := IF(
  @indeks = 0,
  'CREATE INDEX `sesi_kelas_kelas_id_idx` ON `sesi_kelas` (`kelas_id`)',
  'SELECT 1'
);
PREPARE stmt_indeks FROM @sql_indeks;
EXECUTE stmt_indeks;
DEALLOCATE PREPARE stmt_indeks;

SET @fk := (
  SELECT COUNT(*) FROM information_schema.REFERENTIAL_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'sesi_kelas'
    AND CONSTRAINT_NAME = 'sesi_kelas_kelas_id_fkey'
);
SET @sql_fk := IF(
  @fk = 0,
  'ALTER TABLE `sesi_kelas` ADD CONSTRAINT `sesi_kelas_kelas_id_fkey` FOREIGN KEY (`kelas_id`) REFERENCES `kelas` (`id`) ON DELETE SET NULL ON UPDATE CASCADE',
  'SELECT 1'
);
PREPARE stmt_fk FROM @sql_fk;
EXECUTE stmt_fk;
DEALLOCATE PREPARE stmt_fk;
