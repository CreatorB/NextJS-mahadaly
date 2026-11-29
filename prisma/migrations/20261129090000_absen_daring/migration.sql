-- Absen daring: metode absen online (tanpa pengecekan lokasi) untuk pengajar online.
-- Pegawai yang ditandai boleh memakai metode ini.
ALTER TABLE `pegawai`
  ADD COLUMN `absen_daring` TINYINT(1) NOT NULL DEFAULT 0;
