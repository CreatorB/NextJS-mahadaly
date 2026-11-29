-- Jadwal kelas HKI: tempat, hari, waktu, durasi, dan persyaratan (disunting admin
-- di menu Pengaturan PSB), paralel dengan jadwal kelas KIAS.
ALTER TABLE `program`
  ADD COLUMN `tempat_belajar` VARCHAR(191) NULL,
  ADD COLUMN `hari_belajar` VARCHAR(191) NULL,
  ADD COLUMN `waktu_belajar` VARCHAR(191) NULL,
  ADD COLUMN `durasi_belajar` INT NULL,
  ADD COLUMN `persyaratan` VARCHAR(191) NULL;
