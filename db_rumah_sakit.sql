-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Nov 24, 2026 at 07:03 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `db_rumah_sakit`
--

-- --------------------------------------------------------

--
-- Table structure for table `detail_resep`
--

CREATE TABLE `detail_resep` (
  `id_detail` int(11) NOT NULL,
  `id_resep` int(11) NOT NULL,
  `id_obat` int(11) NOT NULL,
  `jumlah` int(11) NOT NULL,
  `aturan_pakai` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `detail_resep`
--

INSERT INTO `detail_resep` (`id_detail`, `id_resep`, `id_obat`, `jumlah`, `aturan_pakai`) VALUES
(1, 1, 1, 2, '3 x 1 sesudah makan'),
(2, 1, 3, 1, '1 x 1 sehari'),
(3, 2, 4, 1, '3 x 1 sendok takar');

--
-- Triggers `detail_resep`
--
DELIMITER $$
CREATE TRIGGER `trg_kembalikan_stok` AFTER DELETE ON `detail_resep` FOR EACH ROW BEGIN
    UPDATE obat SET stok = stok + OLD.jumlah WHERE id_obat = OLD.id_obat;
END
$$
DELIMITER ;
DELIMITER $$
CREATE TRIGGER `trg_kurangi_stok` BEFORE INSERT ON `detail_resep` FOR EACH ROW BEGIN
    DECLARE stok_sekarang INT;
    SELECT stok INTO stok_sekarang FROM obat WHERE id_obat = NEW.id_obat;
    
    IF stok_sekarang < NEW.jumlah THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Stok obat tidak mencukupi!';
    ELSE
        UPDATE obat SET stok = stok - NEW.jumlah WHERE id_obat = NEW.id_obat;
    END IF;
END
$$
DELIMITER ;

-- --------------------------------------------------------

--
-- Table structure for table `dokter`
--

CREATE TABLE `dokter` (
  `id_dokter` int(11) NOT NULL,
  `nama_dokter` varchar(100) NOT NULL,
  `spesialisasi` varchar(100) NOT NULL,
  `no_str` varchar(30) NOT NULL,
  `no_hp` varchar(20) DEFAULT NULL,
  `id_poli` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `dokter`
--

INSERT INTO `dokter` (`id_dokter`, `nama_dokter`, `spesialisasi`, `no_str`, `no_hp`, `id_poli`) VALUES
(1, 'dr. Andi Pratama', 'Dokter Umum', 'STR-0001', '081200000001', 1),
(2, 'dr. Rina Wulandari, Sp.A', 'Spesialis Anak', 'STR-0002', '081200000002', 2),
(3, 'drg. Dewi Lestari', 'Dokter Gigi', 'STR-0003', '081200000003', 3),
(4, 'dr. Hendra, Sp.JP', 'Spesialis Jantung', 'STR-0004', '081200000004', 4),
(5, 'dr. One Sopyan', 'Dokter Umum', 'STR-1001', '081211110001', 1),
(6, 'dr. Syahril Fauzi, Sp.JP', 'Spesialis Jantung', 'STR-1002', '081211110002', 4);

-- --------------------------------------------------------

--
-- Table structure for table `jadwal_dokter`
--

CREATE TABLE `jadwal_dokter` (
  `id_jadwal` int(11) NOT NULL,
  `id_dokter` int(11) NOT NULL,
  `hari` enum('Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu') NOT NULL,
  `jam_mulai` time NOT NULL,
  `jam_selesai` time NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `jadwal_dokter`
--

INSERT INTO `jadwal_dokter` (`id_jadwal`, `id_dokter`, `hari`, `jam_mulai`, `jam_selesai`) VALUES
(1, 1, 'Senin', '08:00:00', '14:00:00'),
(2, 1, 'Rabu', '08:00:00', '14:00:00'),
(3, 2, 'Selasa', '09:00:00', '15:00:00'),
(4, 3, 'Kamis', '10:00:00', '16:00:00'),
(6, 5, 'Kamis', '08:00:00', '14:00:00'),
(7, 6, 'Sabtu', '09:00:00', '13:00:00');

-- --------------------------------------------------------

--
-- Table structure for table `kunjungan`
--

CREATE TABLE `kunjungan` (
  `id_kunjungan` int(11) NOT NULL,
  `id_pasien` int(11) NOT NULL,
  `id_dokter` int(11) NOT NULL,
  `id_poli` int(11) NOT NULL,
  `tgl_kunjungan` datetime NOT NULL DEFAULT current_timestamp(),
  `jenis_kunjungan` enum('Rawat Jalan','Rawat Inap','IGD') NOT NULL DEFAULT 'Rawat Jalan',
  `keluhan` text DEFAULT NULL,
  `status` enum('Menunggu','Diperiksa','Selesai','Batal') NOT NULL DEFAULT 'Menunggu'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `kunjungan`
--

INSERT INTO `kunjungan` (`id_kunjungan`, `id_pasien`, `id_dokter`, `id_poli`, `tgl_kunjungan`, `jenis_kunjungan`, `keluhan`, `status`) VALUES
(1, 1, 1, 1, '2026-11-24 23:06:43', 'Rawat Jalan', 'Demam dan sakit kepala 3 hari', 'Selesai'),
(2, 3, 2, 2, '2026-11-24 23:06:43', 'Rawat Jalan', 'Batuk pilek', 'Selesai'),
(3, 2, 4, 4, '2026-11-20 09:30:00', 'Rawat Inap', 'Nyeri dada dan sesak napas', 'Selesai'),
(4, 4, 5, 1, '2026-11-24 10:00:00', 'Rawat Jalan', 'Sakit maag dan mual', 'Selesai'),
(5, 5, 6, 4, '2026-11-21 14:30:00', 'Rawat Inap', 'Detak jantung tidak teratur dan pusing', 'Selesai'),
(6, 6, 5, 1, '2026-11-24 19:15:00', 'IGD', 'Demam tinggi mendadak', 'Selesai'),
(7, 7, 6, 4, '2026-11-01 09:00:00', 'Rawat Jalan', 'Nyeri dada kiri saat berolahraga', 'Selesai'),
(8, 8, 6, 4, '2026-11-03 10:15:00', 'Rawat Jalan', 'Tekanan darah tinggi dan pusing', 'Selesai'),
(9, 9, 6, 4, '2026-11-05 11:00:00', 'Rawat Inap', 'Sesak napas saat tidur terlentang', 'Selesai'),
(10, 10, 6, 4, '2026-11-08 09:30:00', 'Rawat Jalan', 'Jantung berdebar kencang (palpitasi)', 'Selesai'),
(11, 11, 6, 4, '2026-11-10 13:20:00', 'IGD', 'Nyeri dada menjalar ke lengan kiri', 'Selesai'),
(12, 12, 6, 4, '2026-11-12 08:45:00', 'Rawat Jalan', 'Kontrol rutin kolesterol dan hipertensi', 'Selesai'),
(13, 13, 6, 4, '2026-11-14 10:50:00', 'Rawat Inap', 'Kaki bengkak dan mudah lelah', 'Selesai'),
(14, 14, 6, 4, '2026-11-16 11:30:00', 'Rawat Jalan', 'Cepat lelah saat naik tangga', 'Selesai'),
(15, 15, 6, 4, '2026-11-18 14:00:00', 'Rawat Jalan', 'Medical check-up jantung rutin', 'Selesai'),
(16, 16, 6, 4, '2026-11-20 09:15:00', 'Rawat Jalan', 'Tengkuk terasa berat dan tekanan darah naik', 'Selesai'),
(17, 17, 6, 4, '2026-11-22 10:40:00', 'Rawat Jalan', 'Konsultasi hasil rekam EKG', 'Selesai'),
(18, 18, 6, 4, '2026-11-24 11:10:00', 'Rawat Jalan', 'Kontrol pasca perawatan jantung', 'Selesai');

-- --------------------------------------------------------

--
-- Table structure for table `obat`
--

CREATE TABLE `obat` (
  `id_obat` int(11) NOT NULL,
  `nama_obat` varchar(100) NOT NULL,
  `satuan` varchar(20) NOT NULL,
  `harga` decimal(12,2) NOT NULL,
  `stok` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `obat`
--

INSERT INTO `obat` (`id_obat`, `nama_obat`, `satuan`, `harga`, `stok`) VALUES
(1, 'Paracetamol 500mg', 'strip', 8000.00, 198),
(2, 'Amoxicillin 500mg', 'strip', 15000.00, 150),
(3, 'Vitamin C 500mg', 'botol', 25000.00, 99),
(4, 'Sirup Batuk Anak', 'botol', 18000.00, 79);

-- --------------------------------------------------------

--
-- Table structure for table `pasien`
--

CREATE TABLE `pasien` (
  `id_pasien` int(11) NOT NULL,
  `no_rm` varchar(20) NOT NULL,
  `nik` char(16) NOT NULL,
  `nama_pasien` varchar(100) NOT NULL,
  `tgl_lahir` date NOT NULL,
  `jenis_kelamin` enum('L','P') NOT NULL,
  `gol_darah` enum('A','B','AB','O','-') DEFAULT '-',
  `alamat` text DEFAULT NULL,
  `no_hp` varchar(20) DEFAULT NULL,
  `tgl_daftar` date NOT NULL DEFAULT curdate()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `pasien`
--

INSERT INTO `pasien` (`id_pasien`, `no_rm`, `nik`, `nama_pasien`, `tgl_lahir`, `jenis_kelamin`, `gol_darah`, `alamat`, `no_hp`, `tgl_daftar`) VALUES
(1, 'RM-0001', '3201010101900001', 'Ahmad Fauzi', '1990-01-01', 'L', 'O', 'Jl. Merdeka No. 10, Bogor', '085100000001', '2026-11-24'),
(2, 'RM-0002', '3201010202950002', 'Siti Aminah', '1995-02-02', 'P', 'A', 'Jl. Pajajaran No. 5, Bogor', '085100000002', '2026-11-24'),
(3, 'RM-0003', '3201010303200003', 'Raka Putra', '2020-03-03', 'L', 'B', 'Jl. Sudirman No. 7, Bogor', '085100000003', '2026-11-24'),
(4, 'RM-1001', '3201010101010001', 'Lucy', '2001-05-14', 'P', 'A', 'Jl. Raya Pamulang No. 12, Tangerang Selatan', '085711110001', '2026-11-25'),
(5, 'RM-1002', '3201010202010002', 'Imam', '2000-09-21', 'L', 'O', 'Jl. Surya Kencana No. 45, Tangerang Selatan', '085711110002', '2026-11-25'),
(6, 'RM-1003', '3201010303010003', 'Farhan Firdaus', '2001-11-08', 'L', 'B', 'Jl. Pajajaran No. 88, Bogor', '085711110003', '2026-11-25'),
(7, 'RM-2001', '3201020101850001', 'Bambang Pamungkas', '1985-06-10', 'L', 'O', 'Jl. Melati No. 1, Tangerang Selatan', '081311110001', '2026-11-25'),
(8, 'RM-2002', '3201020202780002', 'Ratna Sari Dewi', '1978-03-22', 'P', 'A', 'Jl. Anggrek No. 14, Bogor', '081311110002', '2026-11-25'),
(9, 'RM-2003', '3201020303650003', 'Hendra Wijaya', '1965-11-05', 'L', 'B', 'Jl. Kenanga No. 8, Depok', '081311110003', '2026-11-25'),
(10, 'RM-2004', '3201020404920004', 'Nadia Putri', '1992-07-19', 'P', 'AB', 'Jl. Mawar No. 23, Tangerang Selatan', '081311110004', '2026-11-25'),
(11, 'RM-2005', '3201020505700005', 'Slamet Riyadi', '1970-01-30', 'L', 'O', 'Jl. Dahlia No. 9, Jakarta Selatan', '081311110005', '2026-11-25'),
(12, 'RM-2006', '3201020606880006', 'Maya Estianty', '1988-09-12', 'P', 'A', 'Jl. Flamboyan No. 3, Bogor', '081311110006', '2026-11-25'),
(13, 'RM-2007', '3201020707620007', 'Joko Susilo', '1962-04-17', 'L', 'B', 'Jl. Cempaka No. 19, Depok', '081311110007', '2026-11-25'),
(14, 'RM-2008', '3201020808950008', 'Rina Nose', '1995-12-03', 'P', 'O', 'Jl. Teratai No. 7, Tangerang Selatan', '081311110008', '2026-11-25'),
(15, 'RM-2009', '3201020909800009', 'Dedi Corbuzier', '1980-08-28', 'L', 'AB', 'Jl. Kamboja No. 11, Jakarta Selatan', '081311110009', '2026-11-25'),
(16, 'RM-2010', '3201021010740010', 'Sri Mulyani', '1974-05-15', 'P', 'A', 'Jl. Bougenville No. 2, Bogor', '081311110010', '2026-11-25'),
(17, 'RM-2011', '3201021111830011', 'Agus Harimurti', '1983-10-08', 'L', 'O', 'Jl. Sakti No. 16, Tangerang Selatan', '081311110011', '2026-11-25'),
(18, 'RM-2012', '3201021212690012', 'Yuni Shara', '1969-02-25', 'P', 'B', 'Jl. Merpati No. 21, Depok', '081311110012', '2026-11-25');

-- --------------------------------------------------------

--
-- Table structure for table `pembayaran`
--

CREATE TABLE `pembayaran` (
  `id_pembayaran` int(11) NOT NULL,
  `id_kunjungan` int(11) NOT NULL,
  `id_user` int(11) DEFAULT NULL,
  `total_biaya` decimal(14,2) NOT NULL,
  `metode` enum('Tunai','Transfer','Debit','BPJS','Asuransi') NOT NULL,
  `status` enum('Belum Lunas','Lunas') NOT NULL DEFAULT 'Belum Lunas',
  `tgl_bayar` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `pembayaran`
--

INSERT INTO `pembayaran` (`id_pembayaran`, `id_kunjungan`, `id_user`, `total_biaya`, `metode`, `status`, `tgl_bayar`) VALUES
(1, 1, 2, 150000.00, 'Tunai', 'Lunas', '2026-11-24 23:06:43'),
(2, 2, 2, 120000.00, 'BPJS', 'Lunas', '2026-11-24 23:06:43'),
(3, 3, 2, 3600000.00, 'Asuransi', 'Lunas', '2026-11-24 23:16:33'),
(4, 4, 6, 85000.00, 'Tunai', 'Lunas', '2026-11-24 10:35:00'),
(5, 5, 6, 1650000.00, 'Transfer', 'Lunas', '2026-11-24 11:00:00'),
(6, 6, 6, 110000.00, 'Debit', 'Lunas', '2026-11-24 19:50:00'),
(7, 4, 6, 85000.00, 'Tunai', 'Lunas', '2026-11-24 10:35:00'),
(8, 5, 6, 1650000.00, 'Transfer', 'Lunas', '2026-11-24 11:00:00'),
(9, 6, 6, 110000.00, 'Debit', 'Lunas', '2026-11-24 19:50:00');

-- --------------------------------------------------------

--
-- Table structure for table `poliklinik`
--

CREATE TABLE `poliklinik` (
  `id_poli` int(11) NOT NULL,
  `nama_poli` varchar(100) NOT NULL,
  `lokasi` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `poliklinik`
--

INSERT INTO `poliklinik` (`id_poli`, `nama_poli`, `lokasi`) VALUES
(1, 'Poli Umum', 'Gedung A Lantai 1'),
(2, 'Poli Anak', 'Gedung A Lantai 2'),
(3, 'Poli Gigi', 'Gedung B Lantai 1'),
(4, 'Poli Jantung', 'Gedung B Lantai 2');

-- --------------------------------------------------------

--
-- Table structure for table `rawat_inap`
--

CREATE TABLE `rawat_inap` (
  `id_rawat_inap` int(11) NOT NULL,
  `id_kunjungan` int(11) NOT NULL,
  `id_ruangan` int(11) NOT NULL,
  `tgl_masuk` date NOT NULL,
  `tgl_keluar` date DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `rawat_inap`
--

INSERT INTO `rawat_inap` (`id_rawat_inap`, `id_kunjungan`, `id_ruangan`, `tgl_masuk`, `tgl_keluar`) VALUES
(1, 3, 4, '2026-11-20', '2026-11-23'),
(2, 5, 5, '2026-11-21', '2026-11-24');

-- --------------------------------------------------------

--
-- Table structure for table `rekam_medis`
--

CREATE TABLE `rekam_medis` (
  `id_rekam` int(11) NOT NULL,
  `id_kunjungan` int(11) NOT NULL,
  `diagnosa` text NOT NULL,
  `tindakan` text DEFAULT NULL,
  `catatan` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `rekam_medis`
--

INSERT INTO `rekam_medis` (`id_rekam`, `id_kunjungan`, `diagnosa`, `tindakan`, `catatan`) VALUES
(1, 1, 'Demam / Influenza', 'Pemeriksaan fisik', 'Istirahat cukup, banyak minum'),
(2, 2, 'ISPA ringan', 'Pemeriksaan fisik', 'Kontrol jika belum membaik 3 hari'),
(3, 3, 'Angina Pektoris', 'Observasi jantung & pemasangan infus', 'Rawat inap 3 hari di ruang VIP'),
(4, 4, 'Gastritis Akut', 'Pemberian obat lambung', 'Hindari makanan pedas dan asam'),
(5, 5, 'Aritmia Ringan', 'Rekam EKG & Observasi Rawat Inap', 'Rawat inap 3 hari di kamar Kenanga 05'),
(6, 6, 'Febris / Demam Akut', 'Kompres hangat & observasi IGD', 'Minum obat penurun panas rutin'),
(7, 7, 'Angina Stabil', 'Pemeriksaan EKG & Echocardiography', 'Kontrol ulang sesuai jadwal dokter'),
(8, 8, 'Hipertensi Grade II', 'Pemeriksaan EKG & Echocardiography', 'Kontrol ulang sesuai jadwal dokter'),
(9, 9, 'Gagal Jantung Ringan', 'Pemeriksaan EKG & Echocardiography', 'Kontrol ulang sesuai jadwal dokter'),
(10, 10, 'Takikardia Sinus', 'Pemeriksaan EKG & Echocardiography', 'Kontrol ulang sesuai jadwal dokter'),
(11, 11, 'Sindrom Koroner Akut', 'Pemeriksaan EKG & Echocardiography', 'Kontrol ulang sesuai jadwal dokter'),
(12, 12, 'Dislipidemia & Hipertensi', 'Pemeriksaan EKG & Echocardiography', 'Kontrol ulang sesuai jadwal dokter'),
(13, 13, 'Edema Kardiak', 'Pemeriksaan EKG & Echocardiography', 'Kontrol ulang sesuai jadwal dokter'),
(14, 14, 'Murmur Jantung Ringan', 'Pemeriksaan EKG & Echocardiography', 'Kontrol ulang sesuai jadwal dokter'),
(15, 15, 'Jantung Sehat (Normal)', 'Pemeriksaan EKG & Echocardiography', 'Kontrol ulang sesuai jadwal dokter'),
(16, 16, 'Hipertensi Esensial', 'Pemeriksaan EKG & Echocardiography', 'Kontrol ulang sesuai jadwal dokter'),
(17, 17, 'Aritmia Terkontrol', 'Pemeriksaan EKG & Echocardiography', 'Kontrol ulang sesuai jadwal dokter'),
(18, 18, 'Pemulihan Pasca Angina', 'Pemeriksaan EKG & Echocardiography', 'Kontrol ulang sesuai jadwal dokter');

-- --------------------------------------------------------

--
-- Table structure for table `resep`
--

CREATE TABLE `resep` (
  `id_resep` int(11) NOT NULL,
  `id_kunjungan` int(11) NOT NULL,
  `tgl_resep` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `resep`
--

INSERT INTO `resep` (`id_resep`, `id_kunjungan`, `tgl_resep`) VALUES
(1, 1, '2026-11-24 23:06:43'),
(2, 2, '2026-11-24 23:06:43'),
(3, 4, '2026-11-24 10:25:00'),
(4, 6, '2026-11-24 19:40:00');

-- --------------------------------------------------------

--
-- Table structure for table `ruangan`
--

CREATE TABLE `ruangan` (
  `id_ruangan` int(11) NOT NULL,
  `nama_ruangan` varchar(50) NOT NULL,
  `kelas` enum('VIP','I','II','III') NOT NULL,
  `kapasitas` int(11) NOT NULL,
  `tarif_per_hari` decimal(12,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `ruangan`
--

INSERT INTO `ruangan` (`id_ruangan`, `nama_ruangan`, `kelas`, `kapasitas`, `tarif_per_hari`) VALUES
(1, 'Mawar 01', 'III', 6, 150000.00),
(2, 'Melati 02', 'II', 4, 300000.00),
(3, 'Anggrek 03', 'I', 2, 500000.00),
(4, 'Flamboyan 04', 'VIP', 1, 1200000.00),
(5, 'Kenanga 05', 'I', 2, 550000.00);

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id_user` int(11) NOT NULL,
  `username` varchar(50) NOT NULL,
  `password` varchar(255) NOT NULL,
  `nama_lengkap` varchar(100) NOT NULL,
  `role` enum('admin','dokter','kasir','apoteker') NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id_user`, `username`, `password`, `nama_lengkap`, `role`, `created_at`) VALUES
(1, 'admin', '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9', 'Administrator', 'admin', '2026-11-24 16:06:43'),
(2, 'kasir1', 'f02b7c1e519e4fa436147f7e1399974f9510aa9c8e0cb8be29151eb540f9d214', 'Siti Kasir', 'kasir', '2026-11-24 16:06:43'),
(3, 'apt1', 'd1343995cf508ce1aa312be53aee87359c928421a5b9a967b485e1c791b59680', 'Budi Apoteker', 'apoteker', '2026-11-24 16:06:43'),
(4, 'dr_andi', 'b3959dee9b178b030c2b8373da55a04ab3adb318edeb178953ff8b77301a360a', 'dr. Andi Pratama', 'dokter', '2026-11-24 16:15:59'),
(5, 'widi_admin', 'ad8fb539ae241ba2929a8f9fa26edf32a536de18adbf7f5cd8e61e394fdfd72e', 'Widi', 'admin', '2026-11-24 17:33:22'),
(6, 'alit_kasir', '77d6747ba7be8a782b6e23a1d238ebef7c7c495fcdb3980082eba06149514c2f', 'Alit', 'kasir', '2026-11-24 17:33:22'),
(7, 'feby_apoteker', '89667759f419e58e94e12665ddf4cac26549322b8ff822c58087cffc86b28158', 'Feby', 'apoteker', '2026-11-24 17:33:22');

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_laporan_kunjungan`
-- (See below for the actual view)
--
CREATE TABLE `v_laporan_kunjungan` (
`id_kunjungan` int(11)
,`tgl_kunjungan` datetime
,`no_rm` varchar(20)
,`nama_pasien` varchar(100)
,`nama_dokter` varchar(100)
,`nama_poli` varchar(100)
,`jenis_kunjungan` enum('Rawat Jalan','Rawat Inap','IGD')
,`diagnosa` text
,`status` enum('Menunggu','Diperiksa','Selesai','Batal')
);

-- --------------------------------------------------------

--
-- Structure for view `v_laporan_kunjungan`
--
DROP TABLE IF EXISTS `v_laporan_kunjungan`;

CREATE ALGORITHM=UNDEFINED DEFINER=`root`@`localhost` SQL SECURITY DEFINER VIEW `v_laporan_kunjungan`  AS SELECT `k`.`id_kunjungan` AS `id_kunjungan`, `k`.`tgl_kunjungan` AS `tgl_kunjungan`, `p`.`no_rm` AS `no_rm`, `p`.`nama_pasien` AS `nama_pasien`, `d`.`nama_dokter` AS `nama_dokter`, `pl`.`nama_poli` AS `nama_poli`, `k`.`jenis_kunjungan` AS `jenis_kunjungan`, `rm`.`diagnosa` AS `diagnosa`, `k`.`status` AS `status` FROM ((((`kunjungan` `k` join `pasien` `p` on(`p`.`id_pasien` = `k`.`id_pasien`)) join `dokter` `d` on(`d`.`id_dokter` = `k`.`id_dokter`)) join `poliklinik` `pl` on(`pl`.`id_poli` = `k`.`id_poli`)) left join `rekam_medis` `rm` on(`rm`.`id_kunjungan` = `k`.`id_kunjungan`)) ;

--
-- Indexes for dumped tables
--

--
-- Indexes for table `detail_resep`
--
ALTER TABLE `detail_resep`
  ADD PRIMARY KEY (`id_detail`),
  ADD KEY `id_resep` (`id_resep`),
  ADD KEY `id_obat` (`id_obat`);

--
-- Indexes for table `dokter`
--
ALTER TABLE `dokter`
  ADD PRIMARY KEY (`id_dokter`),
  ADD UNIQUE KEY `no_str` (`no_str`),
  ADD KEY `id_poli` (`id_poli`);

--
-- Indexes for table `jadwal_dokter`
--
ALTER TABLE `jadwal_dokter`
  ADD PRIMARY KEY (`id_jadwal`),
  ADD KEY `id_dokter` (`id_dokter`);

--
-- Indexes for table `kunjungan`
--
ALTER TABLE `kunjungan`
  ADD PRIMARY KEY (`id_kunjungan`),
  ADD KEY `id_pasien` (`id_pasien`),
  ADD KEY `id_dokter` (`id_dokter`),
  ADD KEY `id_poli` (`id_poli`);

--
-- Indexes for table `obat`
--
ALTER TABLE `obat`
  ADD PRIMARY KEY (`id_obat`);

--
-- Indexes for table `pasien`
--
ALTER TABLE `pasien`
  ADD PRIMARY KEY (`id_pasien`),
  ADD UNIQUE KEY `no_rm` (`no_rm`),
  ADD UNIQUE KEY `nik` (`nik`);

--
-- Indexes for table `pembayaran`
--
ALTER TABLE `pembayaran`
  ADD PRIMARY KEY (`id_pembayaran`),
  ADD KEY `id_kunjungan` (`id_kunjungan`),
  ADD KEY `id_user` (`id_user`);

--
-- Indexes for table `poliklinik`
--
ALTER TABLE `poliklinik`
  ADD PRIMARY KEY (`id_poli`);

--
-- Indexes for table `rawat_inap`
--
ALTER TABLE `rawat_inap`
  ADD PRIMARY KEY (`id_rawat_inap`),
  ADD KEY `id_kunjungan` (`id_kunjungan`),
  ADD KEY `id_ruangan` (`id_ruangan`);

--
-- Indexes for table `rekam_medis`
--
ALTER TABLE `rekam_medis`
  ADD PRIMARY KEY (`id_rekam`),
  ADD UNIQUE KEY `id_kunjungan` (`id_kunjungan`);

--
-- Indexes for table `resep`
--
ALTER TABLE `resep`
  ADD PRIMARY KEY (`id_resep`),
  ADD KEY `id_kunjungan` (`id_kunjungan`);

--
-- Indexes for table `ruangan`
--
ALTER TABLE `ruangan`
  ADD PRIMARY KEY (`id_ruangan`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id_user`),
  ADD UNIQUE KEY `username` (`username`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `detail_resep`
--
ALTER TABLE `detail_resep`
  MODIFY `id_detail` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `dokter`
--
ALTER TABLE `dokter`
  MODIFY `id_dokter` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `jadwal_dokter`
--
ALTER TABLE `jadwal_dokter`
  MODIFY `id_jadwal` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT for table `kunjungan`
--
ALTER TABLE `kunjungan`
  MODIFY `id_kunjungan` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=19;

--
-- AUTO_INCREMENT for table `obat`
--
ALTER TABLE `obat`
  MODIFY `id_obat` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `pasien`
--
ALTER TABLE `pasien`
  MODIFY `id_pasien` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=19;

--
-- AUTO_INCREMENT for table `pembayaran`
--
ALTER TABLE `pembayaran`
  MODIFY `id_pembayaran` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- AUTO_INCREMENT for table `poliklinik`
--
ALTER TABLE `poliklinik`
  MODIFY `id_poli` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `rawat_inap`
--
ALTER TABLE `rawat_inap`
  MODIFY `id_rawat_inap` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `rekam_medis`
--
ALTER TABLE `rekam_medis`
  MODIFY `id_rekam` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=22;

--
-- AUTO_INCREMENT for table `resep`
--
ALTER TABLE `resep`
  MODIFY `id_resep` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `ruangan`
--
ALTER TABLE `ruangan`
  MODIFY `id_ruangan` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id_user` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `detail_resep`
--
ALTER TABLE `detail_resep`
  ADD CONSTRAINT `detail_resep_ibfk_1` FOREIGN KEY (`id_resep`) REFERENCES `resep` (`id_resep`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `detail_resep_ibfk_2` FOREIGN KEY (`id_obat`) REFERENCES `obat` (`id_obat`) ON UPDATE CASCADE;

--
-- Constraints for table `dokter`
--
ALTER TABLE `dokter`
  ADD CONSTRAINT `dokter_ibfk_1` FOREIGN KEY (`id_poli`) REFERENCES `poliklinik` (`id_poli`) ON UPDATE CASCADE;

--
-- Constraints for table `jadwal_dokter`
--
ALTER TABLE `jadwal_dokter`
  ADD CONSTRAINT `jadwal_dokter_ibfk_1` FOREIGN KEY (`id_dokter`) REFERENCES `dokter` (`id_dokter`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `kunjungan`
--
ALTER TABLE `kunjungan`
  ADD CONSTRAINT `kunjungan_ibfk_1` FOREIGN KEY (`id_pasien`) REFERENCES `pasien` (`id_pasien`) ON UPDATE CASCADE,
  ADD CONSTRAINT `kunjungan_ibfk_2` FOREIGN KEY (`id_dokter`) REFERENCES `dokter` (`id_dokter`) ON UPDATE CASCADE,
  ADD CONSTRAINT `kunjungan_ibfk_3` FOREIGN KEY (`id_poli`) REFERENCES `poliklinik` (`id_poli`) ON UPDATE CASCADE;

--
-- Constraints for table `pembayaran`
--
ALTER TABLE `pembayaran`
  ADD CONSTRAINT `pembayaran_ibfk_1` FOREIGN KEY (`id_kunjungan`) REFERENCES `kunjungan` (`id_kunjungan`) ON UPDATE CASCADE,
  ADD CONSTRAINT `pembayaran_ibfk_2` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Constraints for table `rawat_inap`
--
ALTER TABLE `rawat_inap`
  ADD CONSTRAINT `rawat_inap_ibfk_1` FOREIGN KEY (`id_kunjungan`) REFERENCES `kunjungan` (`id_kunjungan`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `rawat_inap_ibfk_2` FOREIGN KEY (`id_ruangan`) REFERENCES `ruangan` (`id_ruangan`) ON UPDATE CASCADE;

--
-- Constraints for table `rekam_medis`
--
ALTER TABLE `rekam_medis`
  ADD CONSTRAINT `rekam_medis_ibfk_1` FOREIGN KEY (`id_kunjungan`) REFERENCES `kunjungan` (`id_kunjungan`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `resep`
--
ALTER TABLE `resep`
  ADD CONSTRAINT `resep_ibfk_1` FOREIGN KEY (`id_kunjungan`) REFERENCES `kunjungan` (`id_kunjungan`) ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
