-- Migration: P1 absensi siswa (aturan alpa, notifikasi lonceng).
--
-- 1. `pengaturan_absensi_siswa` = aturan rekap kehadiran siswa (batas hari
--    "belum absen" menjadi alpa + simpan otomatis).
-- 2. `notifications.santri_id` jadi nullable dan ditambah `user_id` supaya
--    tabel notifikasi yang sudah ada bisa dipakai juga untuk admin.
--
-- Tidak ada DROP tabel/kolom dan tidak ada perubahan data lama.
-- Idempotent: aman dijalankan berkali-kali (aman juga di MySQL 8 dan MariaDB).

CREATE TABLE IF NOT EXISTS `pengaturan_absensi_siswa` (
  `id` INT NOT NULL DEFAULT 1,
  `batas_alpa_hari` INT NOT NULL DEFAULT 1,
  `auto_simpan_alpa` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @kolom := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notifications' AND COLUMN_NAME = 'user_id'
);
SET @sql_kolom := IF(
  @kolom = 0,
  'ALTER TABLE `notifications` ADD COLUMN `user_id` INT NULL',
  'SELECT 1'
);
PREPARE stmt_kolom FROM @sql_kolom;
EXECUTE stmt_kolom;
DEALLOCATE PREPARE stmt_kolom;

ALTER TABLE `notifications` MODIFY COLUMN `santri_id` INT NULL;

SET @indeks := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notifications'
    AND INDEX_NAME = 'notifications_user_id_is_read_idx'
);
SET @sql_indeks := IF(
  @indeks = 0,
  'CREATE INDEX `notifications_user_id_is_read_idx` ON `notifications` (`user_id`, `is_read`)',
  'SELECT 1'
);
PREPARE stmt_indeks FROM @sql_indeks;
EXECUTE stmt_indeks;
DEALLOCATE PREPARE stmt_indeks;

SET @fk := (
  SELECT COUNT(*) FROM information_schema.REFERENTIAL_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'notifications'
    AND CONSTRAINT_NAME = 'notifications_user_id_fkey'
);
SET @sql_fk := IF(
  @fk = 0,
  'ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE',
  'SELECT 1'
);
PREPARE stmt_fk FROM @sql_fk;
EXECUTE stmt_fk;
DEALLOCATE PREPARE stmt_fk;
