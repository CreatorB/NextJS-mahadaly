-- Hari libur jadi periode: satu baris = satu rentang tanggal.
--
-- 1. Kolom `tanggal` tetap dipakai sebagai tanggal mulai, indeks unik tidak berubah.
-- 2. Kolom baru `tanggal_selesai` menyimpan tanggal akhir periode.
-- 3. Data lama (satu tanggal per baris) diisi ulang jadi periode satu hari.
-- 4. Indeks tanggal selesai dipakai saat mencari periode yang beririsan.

ALTER TABLE `hari_libur`
  ADD COLUMN `tanggal_selesai` DATE NULL;

UPDATE `hari_libur` SET `tanggal_selesai` = `tanggal` WHERE `tanggal_selesai` IS NULL;

ALTER TABLE `hari_libur`
  MODIFY COLUMN `tanggal_selesai` DATE NOT NULL;

CREATE INDEX `hari_libur_tanggal_selesai_idx` ON `hari_libur` (`tanggal_selesai`);
