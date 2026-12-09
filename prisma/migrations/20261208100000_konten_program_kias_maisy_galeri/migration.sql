-- Migration: konten halaman program (KIAS & Ma'had Aly) + galeri foto + posisi pengajar.
--
-- Sumber isi: https://s.id/KIAS-INFORMATION dan https://s.id/MAISY-INFORMATION
-- (diserap 8 Des 2026). Isi di bawah ini HANYA titik awal: seluruhnya bisa
-- disunting ulang dari panel admin (/admin/konten, /admin/info).
--
-- Idempotent: aman dijalankan berkali-kali (tidak menggandakan baris).

INSERT INTO `konten` (`kunci`, `label`, `tipe`, `grup`, `nilai`, `urutan`, `tampil`, `updated_at`) VALUES
('program.kias.judul', 'Program KIAS - Judul profil program', 'teks', 'program', 'Profil Program KIAS', 100, 1, NOW(3)),
('program.kias.ringkasan', 'Program KIAS - Ringkasan profil program', 'textarea', 'program', 'Kursus Ilmu Arab & Syar''i (KIAS) Ma''had Aly Imam Asy-Syathiby: paket belajar bertahap - mulai dari dasar baca tulis Al-Qur''an dan Ilmu Tajwid, lanjut ke Bahasa Arab & Takmili, hingga membaca kitab ilmu syar''i. Tanpa syarat ijazah, untuk ikhwan & akhwat.', 101, 1, NOW(3)),
('program.kias.pengajar.judul', 'Program KIAS - Judul pengajar', 'teks', 'program', 'Tenaga Pengajar KIAS', 102, 1, NOW(3)),
('program.kias.pengajar.subjudul', 'Program KIAS - Subjudul pengajar', 'teks', 'program', 'Ustadz-ustadz yang mengajar di KIAS, beserta jabatan dan posisinya.', 103, 1, NOW(3)),
('program.hki.judul', 'Program HKI - Judul profil program', 'teks', 'program', 'Profil Ma''had Aly (HKI)', 106, 1, NOW(3)),
('program.hki.ringkasan', 'Program HKI - Ringkasan profil program', 'textarea', 'program', 'Prodi Hukum Keluarga Islam (HKI) Ma''had Aly Imam Asy-Syathiby: 4 tahun (8 semester) dengan sistem halaqah ilmiah dan talaqqi kitab. Kurikulum berbasis KKNI - tahfizh & ilmu Al-Qur''an, ilmu alat (bahasa Arab dan turats), ilmu ushul & fiqih, serta pembinaan ilmiah.', 107, 1, NOW(3)),
('program.hki.pengajar.judul', 'Program HKI - Judul pengajar', 'teks', 'program', 'Tenaga Pengajar HKI', 108, 1, NOW(3)),
('program.hki.pengajar.subjudul', 'Program HKI - Subjudul pengajar', 'teks', 'program', 'Ustadz-ustadz yang mengajar di Prodi HKI, beserta jabatan dan posisinya.', 109, 1, NOW(3)),
('program.hki.info.judul', 'Program HKI - Judul info lengkap', 'teks', 'program', 'Info Lengkap Ma''had Aly', 110, 1, NOW(3)),
('program.hki.info.subjudul', 'Program HKI - Subjudul info lengkap', 'teks', 'program', 'Visi, misi, tujuan, kurikulum, dan biaya Ma''had Aly.', 111, 1, NOW(3)),
('galeri.judul', 'Judul galeri foto', 'teks', 'galeri', 'Galeri Foto', 112, 1, NOW(3)),
('galeri.subjudul', 'Subjudul galeri foto', 'teks', 'galeri', 'Dokumentasi kegiatan dan fasilitas Ma''had Aly Imam Asy-Syathiby.', 113, 1, NOW(3))
ON DUPLICATE KEY UPDATE `label` = VALUES(`label`), `tipe` = VALUES(`tipe`), `grup` = VALUES(`grup`), `urutan` = VALUES(`urutan`), `updated_at` = NOW(3);

-- Galeri foto (aset repo di public/images/galeri).
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'galeri', 'Gedung Ma''had Aly Imam Asy-Syathiby', 'Tampak depan ma''had di Cileungsi, Bogor', 'https://cdn.s.id/images/1db391dd-7f25-4265-9e12-4c0a3581ce4e_978x980.webp.jpeg', NULL, NULL, NULL, 1, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'galeri' AND `judul` = 'Gedung Ma''had Aly Imam Asy-Syathiby');
UPDATE `konten_item` SET `url` = 'https://cdn.s.id/images/1db391dd-7f25-4265-9e12-4c0a3581ce4e_978x980.webp.jpeg', `file_url` = NULL, `file_name` = NULL, `updated_at` = NOW(3) WHERE `grup` = 'galeri' AND `judul` = 'Gedung Ma''had Aly Imam Asy-Syathiby';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'galeri', 'Gedung KIAS', 'Gedung Kursus Ilmu Arab & Syar''i', 'https://cdn.s.id/images/02bd7e55-ec87-4e90-b72e-58f675026310_639x249.webp.jpeg', NULL, NULL, NULL, 2, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'galeri' AND `judul` = 'Gedung KIAS');
UPDATE `konten_item` SET `url` = 'https://cdn.s.id/images/02bd7e55-ec87-4e90-b72e-58f675026310_639x249.webp.jpeg', `file_url` = NULL, `file_name` = NULL, `updated_at` = NOW(3) WHERE `grup` = 'galeri' AND `judul` = 'Gedung KIAS';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'galeri', 'Tampak Depan Ma''had', 'Tampak depan kompleks Ma''had Aly Imam Asy-Syathiby', 'https://cdn.s.id/images/406c3921-92a1-4023-8d93-8f3a05a5708b_980x382.webp.jpeg', NULL, NULL, NULL, 3, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'galeri' AND `judul` = 'Tampak Depan Ma''had');
UPDATE `konten_item` SET `url` = 'https://cdn.s.id/images/406c3921-92a1-4023-8d93-8f3a05a5708b_980x382.webp.jpeg', `file_url` = NULL, `file_name` = NULL, `updated_at` = NOW(3) WHERE `grup` = 'galeri' AND `judul` = 'Tampak Depan Ma''had';

-- Posisi pengajar dari susunan pengurus ma'had (periode 2025/2026).
-- Ejaan lama dibuang supaya tidak ada dua baris untuk orang yang sama.
DELETE FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Ustadz Badru Salam, L.c.';
UPDATE `konten_item` SET `deskripsi` = 'Pembina', `urutan` = 1, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Ustadz Badru Salam, Lc.';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Ustadz Badru Salam, Lc.', 'Pembina', NULL, NULL, NULL, NULL, 1, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Ustadz Badru Salam, Lc.');
UPDATE `konten_item` SET `deskripsi` = 'Mudir', `urutan` = 2, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Dr. Muhammad Yasir, M.A.';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Ust. Dr. Muhammad Yasir, M.A.', 'Mudir', NULL, NULL, NULL, NULL, 2, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Dr. Muhammad Yasir, M.A.');
UPDATE `konten_item` SET `deskripsi` = 'Ketua Kabag Pengembangan Kurikulum', `urutan` = 3, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Zahirman Edri';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Ust. Zahirman Edri', 'Ketua Kabag Pengembangan Kurikulum', NULL, NULL, NULL, NULL, 3, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Zahirman Edri');
UPDATE `konten_item` SET `deskripsi` = 'Anggota Kabag Pengembangan Kurikulum', `urutan` = 4, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Irham Maulana, B.A., M.H.';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Ust. Irham Maulana, B.A., M.H.', 'Anggota Kabag Pengembangan Kurikulum', NULL, NULL, NULL, NULL, 4, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Irham Maulana, B.A., M.H.');
UPDATE `konten_item` SET `deskripsi` = 'Anggota Kabag Pengembangan Kurikulum', `urutan` = 5, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Dr. Cecep Rahmat, Lc., M.Ag.';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Ust. Dr. Cecep Rahmat, Lc., M.Ag.', 'Anggota Kabag Pengembangan Kurikulum', NULL, NULL, NULL, NULL, 5, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Dr. Cecep Rahmat, Lc., M.Ag.');
UPDATE `konten_item` SET `deskripsi` = 'Anggota Kabag Pengembangan Kurikulum', `urutan` = 6, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Cecep Nurrohman, B.A., M.A.';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Ust. Cecep Nurrohman, B.A., M.A.', 'Anggota Kabag Pengembangan Kurikulum', NULL, NULL, NULL, NULL, 6, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Cecep Nurrohman, B.A., M.A.');
UPDATE `konten_item` SET `deskripsi` = 'Anggota Kabag Pengembangan Kurikulum', `urutan` = 7, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Derma Permana, B.A.';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Ust. Derma Permana, B.A.', 'Anggota Kabag Pengembangan Kurikulum', NULL, NULL, NULL, NULL, 7, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Derma Permana, B.A.');
UPDATE `konten_item` SET `deskripsi` = 'Kepegawaian', `urutan` = 8, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Mukhadasin, M.Pd.';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Ust. Mukhadasin, M.Pd.', 'Kepegawaian', NULL, NULL, NULL, NULL, 8, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Mukhadasin, M.Pd.');
UPDATE `konten_item` SET `deskripsi` = 'Kesekretariatan', `urutan` = 9, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Bapak Drs. Muliadi';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Bapak Drs. Muliadi', 'Kesekretariatan', NULL, NULL, NULL, NULL, 9, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Bapak Drs. Muliadi');
UPDATE `konten_item` SET `deskripsi` = 'Kesekretariatan', `urutan` = 10, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Bapak Yudi Jamaludin, S.Pd.';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Bapak Yudi Jamaludin, S.Pd.', 'Kesekretariatan', NULL, NULL, NULL, NULL, 10, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Bapak Yudi Jamaludin, S.Pd.');
UPDATE `konten_item` SET `deskripsi` = 'Keuangan', `urutan` = 11, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Akh. Agung, S.T.';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Akh. Agung, S.T.', 'Keuangan', NULL, NULL, NULL, NULL, 11, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Akh. Agung, S.T.');
UPDATE `konten_item` SET `deskripsi` = 'Keuangan', `urutan` = 12, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Windi Zulfianto Askot';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Windi Zulfianto Askot', 'Keuangan', NULL, NULL, NULL, NULL, 12, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Windi Zulfianto Askot');
UPDATE `konten_item` SET `deskripsi` = 'Rais Qism Takmili', `urutan` = 13, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Rahmat H. Bachtiar, B.A., M.Pd.';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Ust. Rahmat H. Bachtiar, B.A., M.Pd.', 'Rais Qism Takmili', NULL, NULL, NULL, NULL, 13, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Rahmat H. Bachtiar, B.A., M.Pd.');
UPDATE `konten_item` SET `deskripsi` = 'Pengajar / Dosen', `urutan` = 14, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Muhammad Irfandi, B.A., M.A.';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Ust. Muhammad Irfandi, B.A., M.A.', 'Pengajar / Dosen', NULL, NULL, NULL, NULL, 14, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Muhammad Irfandi, B.A., M.A.');
UPDATE `konten_item` SET `deskripsi` = 'Guru', `urutan` = 15, `updated_at` = NOW(3) WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Zahir Al-Minangkabawi';
INSERT INTO `konten_item` (`grup`, `judul`, `deskripsi`, `url`, `ikon`, `file_url`, `file_name`, `urutan`, `tampil`, `created_at`, `updated_at`)
SELECT 'pengajar', 'Ust. Zahir Al-Minangkabawi', 'Guru', NULL, NULL, NULL, NULL, 15, 1, NOW(3), NOW(3) FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `konten_item` WHERE `grup` = 'pengajar' AND `judul` = 'Ust. Zahir Al-Minangkabawi');

-- Key konten yang tidak dipakai halaman mana pun dibuang.
DELETE FROM `konten` WHERE `kunci` IN ('program.kias.info.judul', 'program.kias.info.subjudul');

-- Halaman info baru (ringkasan + isi lengkap).
INSERT INTO `halaman_info` (`slug`, `judul`, `kategori`, `ringkasan`, `konten`, `urutan`, `tampil`, `created_at`, `updated_at`) VALUES
('visi-misi-kias', 'Visi & Misi KIAS', 'KIAS', 'Tolak ukur pahala, visi, dan misi KIAS Ma''had Aly Imam Asy-Syathiby.', '<h2>TOLAK UKUR PAHALA</h2>
<p>Rasulullah shallallahu ''alaihi wasallam bersabda:</p>
<p>إنّ لكِ مِن الْأَجْرِ على قَدْرِ نَصْبِكَ وَنَفْقِكَ</p>
<p>&quot;Sesungguhnya pahala untukmu tergantung pada besarnya kerja kerasmu dan biaya yang kau keluarkan&quot; (HR. Al-Hakim dalam Al-Mustadrak, 1:644. Hadits ini sahih sesuai syarat shahihain). Semoga Allah mudahkan serta luruskan niat kita dalam menuntut ilmu, yaa ikhwani wa akhwat fillah. Barakallahu feekum.</p>
<h2>Visi</h2>
<p>Menjadi lembaga pendidikan yang berkualitas serta mampu mengembangkan dan menghasilkan generasi muslim sesuai manhaj salafush shalih.</p>
<h2>Misi</h2>
<p>Membangun dan menyelenggarakan sistem pendidikan komprehensif yang mampu menyiapkan lulusannya untuk menjadi generasi muslim sesuai manhaj salafush shalih.</p>', 7, 1, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `judul` = VALUES(`judul`), `kategori` = VALUES(`kategori`), `ringkasan` = VALUES(`ringkasan`), `konten` = VALUES(`konten`), `updated_at` = NOW(3);
INSERT INTO `halaman_info` (`slug`, `judul`, `kategori`, `ringkasan`, `konten`, `urutan`, `tampil`, `created_at`, `updated_at`) VALUES
('pembiayaan-kias', 'Pembiayaan KIAS', 'KIAS', 'Syahriyyah, uang kitab, dan rincian biaya pendidikan KIAS.', '<h2>SYAHRIYYAH DAN UANG KITAB</h2>
<p>Syahriyyah adalah biaya pendidikan per paket belajar; jadi jika dalam tahun paket belajar itu ada libur Ramadhan, maka syahriyyah tetap dibayar oleh peserta.</p>
<p>Pembayaran Syahriyah (@Rp 250.000,-) selambat-lambatnya pekan ke-2 setiap bulannya.</p>
<p><em>Jika pembayaran syahriyyahnya via transfer, maka wajib menunjukkan/mengirimkan copi bukti transfernya ke Admin Windy Askot dan menunjukkan kartu syahriyyahnya untuk distempel/divalidasi, sebagai bukti sudah bayar syahriyyah.</em></p>
<p>Uang kitab dibayarkan ketika mendapatkan kitab di Idaaroh. Rincian dan besarnya syahriyyah dan uang kitab ada di info KIAS bagian biaya pendidikan.</p>
<h2>PEMBIAYAAN</h2>
<ol>
<li>Pendaftaran, Tes, dan Penempatan: Rp 150.000,-</li>
<li>Syahriyyah/SPP Bulanan Perorang: Rp 250.000,-</li>
<li>Sarpras dan Maintenance (satu kali bayar selama belajar): Rp 300.000,-</li>
<li>Daftar Ulang dan Mutasi Level: Rp 100.000,-</li>
<li>Ijazah dan Transkrip Nilai: Rp 100.000,-</li>
<li>Biaya Kitab: menyesuaikan</li>
</ol>', 8, 1, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `judul` = VALUES(`judul`), `kategori` = VALUES(`kategori`), `ringkasan` = VALUES(`ringkasan`), `konten` = VALUES(`konten`), `updated_at` = NOW(3);
INSERT INTO `halaman_info` (`slug`, `judul`, `kategori`, `ringkasan`, `konten`, `urutan`, `tampil`, `created_at`, `updated_at`) VALUES
('pengurus-mahad-aly', 'Susunan Pengurus Ma''had Aly', 'MAHADALY', 'Susunan pengurus Ma''had Aly Imam Asy-Syathiby periode 2025/2026.', '<h2>SUSUNAN PENGURUS MA''HAD ALY IMAM SYATHIBY - PERIODE 2025/2026</h2>
<ul>
<li><strong>Pembina:</strong> Ustadz Badru Salam, L.c.</li>
<li><strong>Mudir:</strong> Ustadz Dr. Muhamad Yasir, M.A.</li>
<li><strong>Kabag Pengembangan Kurikulum - Ketua:</strong> Ustadz Zahirman Edri</li>
<li><strong>Anggota:</strong> Ustadz Irham Maulana, B.A., M.H.; Ustadz Dr. Cecep Rahmat, Lc., M.Ag.; Ustadz Cecep Nurohman, B.A., M.A.; Ustadz Derma Permana, B.A.</li>
<li><strong>Kepegawaian:</strong> Ustadz Mukhadasin, M.Pd.</li>
<li><strong>Kesekretariatan:</strong> Bapak Drs. Muliadi; Bapak Yudi Jamaludin, S.Pd.</li>
<li><strong>Keuangan:</strong> Akh. Agung, S.T.; Windi Zulfianto Askot</li>
</ul>
<p>Susunan pengurus ini bisa disunting admin di menu Halaman Info.</p>', 2, 1, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `judul` = VALUES(`judul`), `kategori` = VALUES(`kategori`), `ringkasan` = VALUES(`ringkasan`), `konten` = VALUES(`konten`), `updated_at` = NOW(3);
INSERT INTO `halaman_info` (`slug`, `judul`, `kategori`, `ringkasan`, `konten`, `urutan`, `tampil`, `created_at`, `updated_at`) VALUES
('profil-mahadaly', 'Profil Ma''had Aly (HKI)', 'MAHADALY', 'Visi, misi, tujuan, dan kurikulum Prodi Hukum Keluarga Islam Ma''had Aly Imam Asy-Syathiby.', '<h2>Visi</h2>
<p>Menjadi Program Studi Hukum Keluarga Islam unggulan dalam melahirkan generasi ulama rabbani yang profesional, sarjana hukum yang mutqin, kokoh dalam manhaj, serta adaptif terhadap dinamika keberagaman.</p>
<h2>Misi</h2>
<ol>
<li>Menyelenggarakan pendidikan dan pengajaran yang unggul, adaptif, dan berintegritas dalam bidang Hukum Perdata Islam, guna melahirkan lulusan yang kompeten dan berdaya saing.</li>
<li>Mengembangkan penelitian dan pengkajian keilmuan Hukum Perdata Islam yang responsif terhadap dinamika masyarakat, baik pada tataran regional, nasional, maupun internasional.</li>
<li>Mengimplementasikan pengabdian kepada masyarakat berbasis hasil pendidikan dan penelitian, sebagai upaya nyata dalam meningkatkan kualitas kehidupan beragama, berbangsa, dan bernegara.</li>
<li>Membangun dan memperluas jejaring kerja sama strategis dengan berbagai pihak, sebagai wujud sinergi dalam merealisasikan Tridarma Perguruan Tinggi.</li>
</ol>
<h2>Tujuan</h2>
<ol>
<li>Menghasilkan lulusan Sarjana Hukum Perdata Islam yang profesional, berintegritas, serta adaptif dalam merespons dinamika dan perkembangan zaman.</li>
<li>Membentuk lulusan yang beriman, bertakwa kepada Allah Ta''ala, serta berakhlak mulia sebagai landasan utama dalam pengembangan ilmu dan pengabdian.</li>
<li>Mencetak lulusan yang memiliki kapasitas analitis dan kepedulian sosial, sehingga mampu berperan aktif dalam menyelesaikan berbagai problematika masyarakat di bidang Hukum Islam.</li>
<li>Menghasilkan lulusan yang kompeten dalam pengembangan penelitian dan pengkajian Hukum Perdata Islam, serta mampu mengimplementasikan hasilnya secara nyata dalam kehidupan masyarakat.</li>
</ol>
<h2>Kurikulum</h2>
<p>Kurikulum Prodi HKI berbasis KKNI (Kerangka Kualifikasi Nasional Indonesia). Kurikulum ini mengakomodasi Mata Kuliah Standar Kompetensi (MKSK) sesuai ketentuan Kopertais IV Bandung serta mata kuliah institusi. Sebagian besar kurikulum mengacu pada kurikulum Universitas Islam Madinah yang telah disesuaikan.</p>
<p>Kurikulum disusun secara bertahap dan terpadu selama 4 (empat) tahun dengan sistem halaqah ilmiah dan talaqqi kitab. Fokus utama kurikulum meliputi:</p>
<ol>
<li><strong>Tahfizh dan Ilmu Al-Qur''an:</strong> Penguatan dan penyempurnaan hafalan Al-Qur''an, hadits, dan mutun ilmiyyah secara mutqin.</li>
<li><strong>Ilmu Alat:</strong> Penguasaan Bahasa Arab tingkat lanjut (Nahwu, Sharaf, Balaghah) dan kemampuan membaca kitab turats.</li>
<li><strong>Ilmu Ushul dan Fiqh:</strong> Pendalaman ushul fiqh, manhaj istidlal, fiqh munakahat (perkawinan), jinayat (pidana), serta studi fatwa dan fiqh kontemporer.</li>
<li><strong>Pembinaan Ilmiah:</strong> Pelatihan metodologi penelitian dasar dan penulisan karya ilmiah syar''i.</li>
</ol>
<h2>Jadwal Kuliah</h2>
<figure><img src="https://cdn.s.id/images/9b695484-0ac2-42c2-bab0-ac448e537ef3_1137x1128.webp.jpeg" alt="Jadwal Kuliah Prodi Hukum Keluarga Islam" /><figcaption>Jadwal kuliah 4 pekan Prodi HKI Ma''had Aly Imam Asy-Syathiby.</figcaption></figure>', 1, 1, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `judul` = VALUES(`judul`), `kategori` = VALUES(`kategori`), `ringkasan` = VALUES(`ringkasan`), `konten` = VALUES(`konten`), `updated_at` = NOW(3);
