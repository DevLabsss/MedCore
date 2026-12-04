const crypto = require('crypto');
const db = require('./db');

async function columnExists(conn, tableName, colName) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tableName, colName]
  );
  return rows[0].cnt > 0;
}

async function indexExists(conn, tableName, indexName) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS cnt FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [tableName, indexName]
  );
  return rows[0].cnt > 0;
}

async function addColumnIfMissing(conn, table, col, definition) {
  if (!(await columnExists(conn, table, col))) {
    await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${definition}`);
  }
}

async function addIndexIfMissing(conn, table, indexName, colsSql, unique = false) {
  if (!(await indexExists(conn, table, indexName))) {
    await conn.query(
      `ALTER TABLE \`${table}\` ADD ${unique ? 'UNIQUE ' : ''}INDEX \`${indexName}\` (${colsSql})`
    );
  }
}

async function runMigration() {
  const conn = await db.getConnection();
  try {
    // 1. Extend users table (add 'perawat' role, id_dokter link, is_active)
    await conn.query(`
      ALTER TABLE users
      MODIFY COLUMN role ENUM('admin','dokter','perawat','kasir','apoteker') NOT NULL
    `);
    await addColumnIfMissing(conn, 'users', 'id_dokter', 'INT(11) DEFAULT NULL');
    await addColumnIfMissing(conn, 'users', 'is_active', 'TINYINT(1) NOT NULL DEFAULT 1');

    // Link dr_andi to id_dokter = 1 if unset, and seed perawat1 safely
    await conn.query(`UPDATE users SET id_dokter = 1 WHERE username = 'dr_andi' AND id_dokter IS NULL`);
    const perawatHash = crypto.createHash('sha256').update('perawat123').digest('hex');
    await conn.query(
      `INSERT IGNORE INTO users (username, password, nama_lengkap, role, is_active)
       VALUES ('perawat1', ?, 'Ns. Rina Kartika, S.Kep', 'perawat', 1)`,
      [perawatHash]
    );

    // 2. Extend pasien table
    await addColumnIfMissing(conn, 'pasien', 'alergi', 'VARCHAR(255) DEFAULT NULL');
    await addColumnIfMissing(conn, 'pasien', 'kontak_darurat', 'VARCHAR(100) DEFAULT NULL');
    await addColumnIfMissing(conn, 'pasien', 'catatan_pasien', 'TEXT DEFAULT NULL');
    await addColumnIfMissing(conn, 'pasien', 'status_aktif', 'TINYINT(1) NOT NULL DEFAULT 1');
    await addIndexIfMissing(conn, 'pasien', 'idx_pasien_nama', '`nama_pasien`');
    await addIndexIfMissing(conn, 'pasien', 'idx_pasien_tgldaftar', '`tgl_daftar`');

    // 3. Extend poliklinik table
    await addColumnIfMissing(conn, 'poliklinik', 'kode_poli', 'VARCHAR(10) DEFAULT NULL');
    await addColumnIfMissing(conn, 'poliklinik', 'tarif_konsultasi', 'DECIMAL(12,2) NOT NULL DEFAULT 75000.00');
    await addColumnIfMissing(conn, 'poliklinik', 'status_aktif', 'TINYINT(1) NOT NULL DEFAULT 1');

    await conn.query(`UPDATE poliklinik SET kode_poli = 'UMU', tarif_konsultasi = 60000 WHERE id_poli = 1 AND kode_poli IS NULL`);
    await conn.query(`UPDATE poliklinik SET kode_poli = 'ANK', tarif_konsultasi = 120000 WHERE id_poli = 2 AND kode_poli IS NULL`);
    await conn.query(`UPDATE poliklinik SET kode_poli = 'GIG', tarif_konsultasi = 100000 WHERE id_poli = 3 AND kode_poli IS NULL`);
    await conn.query(`UPDATE poliklinik SET kode_poli = 'JTG', tarif_konsultasi = 175000 WHERE id_poli = 4 AND kode_poli IS NULL`);
    await conn.query(`UPDATE poliklinik SET kode_poli = CONCAT('PL', id_poli) WHERE kode_poli IS NULL`);

    // 4. Extend dokter & jadwal_dokter tables
    await addColumnIfMissing(conn, 'dokter', 'tarif_dokter', 'DECIMAL(12,2) NOT NULL DEFAULT 50000.00');
    await addColumnIfMissing(conn, 'dokter', 'kuota_harian', 'INT(11) NOT NULL DEFAULT 25');
    await addColumnIfMissing(conn, 'dokter', 'status_aktif', 'TINYINT(1) NOT NULL DEFAULT 1');

    await conn.query(`UPDATE dokter SET tarif_dokter = 100000 WHERE spesialisasi LIKE '%Spesialis%' AND tarif_dokter = 50000`);
    await addColumnIfMissing(conn, 'jadwal_dokter', 'kuota_slot', 'INT(11) NOT NULL DEFAULT 20');
    await addColumnIfMissing(conn, 'jadwal_dokter', 'status_jadwal', "ENUM('Aktif','Cuti','Libur') NOT NULL DEFAULT 'Aktif'");

    // 5. Extend kunjungan table (registration no, queue no, extended statuses, queue timestamps)
    await conn.query(`
      ALTER TABLE kunjungan
      MODIFY COLUMN status ENUM('Terdaftar','Menunggu','Dipanggil','Diperiksa','Selesai','Batal','Terlewat') NOT NULL DEFAULT 'Menunggu'
    `);
    await addColumnIfMissing(conn, 'kunjungan', 'no_registrasi', 'VARCHAR(35) DEFAULT NULL');
    await addColumnIfMissing(conn, 'kunjungan', 'no_antrian', 'VARCHAR(20) DEFAULT NULL');
    await addColumnIfMissing(conn, 'kunjungan', 'urutan_antrian', 'INT(11) DEFAULT NULL');
    await addColumnIfMissing(conn, 'kunjungan', 'waktu_panggil', 'DATETIME DEFAULT NULL');
    await addColumnIfMissing(conn, 'kunjungan', 'waktu_periksa', 'DATETIME DEFAULT NULL');
    await addColumnIfMissing(conn, 'kunjungan', 'waktu_selesai', 'DATETIME DEFAULT NULL');
    await addIndexIfMissing(conn, 'kunjungan', 'idx_kunjungan_tgl', '`tgl_kunjungan`');
    await addIndexIfMissing(conn, 'kunjungan', 'idx_kunjungan_status', '`status`');
    await addIndexIfMissing(conn, 'kunjungan', 'uk_no_registrasi', '`no_registrasi`', true);

    // Backfill no_registrasi & no_antrian for existing visits
    await conn.query(`
      UPDATE kunjungan k
      JOIN poliklinik pl ON k.id_poli = pl.id_poli
      SET k.no_registrasi = CONCAT('REG-', DATE_FORMAT(k.tgl_kunjungan, '%Y%m%d'), '-', LPAD(k.id_kunjungan, 4, '0')),
          k.no_antrian = CONCAT(COALESCE(pl.kode_poli, 'POL'), '-', LPAD(k.id_kunjungan, 3, '0')),
          k.urutan_antrian = k.id_kunjungan
      WHERE k.no_registrasi IS NULL
    `);

    // 6. Extend rekam_medis table
    await addColumnIfMissing(conn, 'rekam_medis', 'tekanan_darah', 'VARCHAR(20) DEFAULT NULL');
    await addColumnIfMissing(conn, 'rekam_medis', 'suhu_tubuh', 'DECIMAL(4,1) DEFAULT NULL');
    await addColumnIfMissing(conn, 'rekam_medis', 'berat_badan', 'DECIMAL(5,2) DEFAULT NULL');
    await addColumnIfMissing(conn, 'rekam_medis', 'biaya_tindakan', 'DECIMAL(12,2) NOT NULL DEFAULT 0.00');
    await addColumnIfMissing(conn, 'rekam_medis', 'id_dokter_pemeriksa', 'INT(11) DEFAULT NULL');
    await addColumnIfMissing(conn, 'rekam_medis', 'is_locked', 'TINYINT(1) NOT NULL DEFAULT 1');
    await addColumnIfMissing(conn, 'rekam_medis', 'created_at', 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP');
    await addColumnIfMissing(conn, 'rekam_medis', 'updated_at', 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

    // 7. Extend rawat_inap & ruangan tables
    await addColumnIfMissing(conn, 'ruangan', 'status_ruangan', "ENUM('Tersedia','Perbaikan') NOT NULL DEFAULT 'Tersedia'");
    await addColumnIfMissing(conn, 'rawat_inap', 'catatan_perawatan', 'TEXT DEFAULT NULL');
    await addColumnIfMissing(conn, 'rawat_inap', 'status_rawat', "ENUM('Dirawat','Pulang','Dirujuk') NOT NULL DEFAULT 'Dirawat'");
    await conn.query(`UPDATE rawat_inap SET status_rawat = 'Pulang' WHERE tgl_keluar IS NOT NULL AND status_rawat = 'Dirawat'`);

    // 8. Extend obat, resep, detail_resep tables
    await addColumnIfMissing(conn, 'obat', 'kode_obat', 'VARCHAR(25) DEFAULT NULL');
    await addColumnIfMissing(conn, 'obat', 'kategori', "VARCHAR(50) NOT NULL DEFAULT 'Obat Umum'");
    await addColumnIfMissing(conn, 'obat', 'harga_beli', 'DECIMAL(12,2) NOT NULL DEFAULT 0.00');
    await addColumnIfMissing(conn, 'obat', 'stok_minimum', 'INT(11) NOT NULL DEFAULT 20');
    await addColumnIfMissing(conn, 'obat', 'tgl_kadaluarsa', 'DATE DEFAULT NULL');
    await addIndexIfMissing(conn, 'obat', 'uk_kode_obat', '`kode_obat`', true);

    await conn.query(`
      UPDATE obat
      SET kode_obat = CONCAT('OBT-', LPAD(id_obat, 4, '0')),
          harga_beli = ROUND(harga * 0.70, 2),
          tgl_kadaluarsa = DATE_ADD(CURDATE(), INTERVAL 18 MONTH)
      WHERE kode_obat IS NULL
    `);
    await conn.query(`UPDATE obat SET kategori = 'Analgesik / Antipiretik' WHERE nama_obat LIKE '%Paracetamol%' AND kategori = 'Obat Umum'`);
    await conn.query(`UPDATE obat SET kategori = 'Antibiotik' WHERE nama_obat LIKE '%Amoxicillin%' AND kategori = 'Obat Umum'`);
    await conn.query(`UPDATE obat SET kategori = 'Vitamin & Suplemen' WHERE nama_obat LIKE '%Vitamin%' AND kategori = 'Obat Umum'`);
    await conn.query(`UPDATE obat SET kategori = 'Sirup Pediatrik' WHERE nama_obat LIKE '%Sirup%' AND kategori = 'Obat Umum'`);

    await addColumnIfMissing(conn, 'resep', 'no_resep', 'VARCHAR(35) DEFAULT NULL');
    await addColumnIfMissing(conn, 'resep', 'status_resep', "ENUM('Menunggu','Diproses','Diserahkan','Batal') NOT NULL DEFAULT 'Diserahkan'");
    await addColumnIfMissing(conn, 'resep', 'catatan_resep', 'TEXT DEFAULT NULL');
    await addColumnIfMissing(conn, 'resep', 'id_apoteker', 'INT(11) DEFAULT NULL');
    await conn.query(`
      UPDATE resep SET no_resep = CONCAT('RSP-', DATE_FORMAT(tgl_resep, '%Y%m%d'), '-', LPAD(id_resep, 4, '0'))
      WHERE no_resep IS NULL
    `);
    await addColumnIfMissing(conn, 'detail_resep', 'dosis', 'VARCHAR(60) DEFAULT NULL');

    // 9. Extend pembayaran table
    await conn.query(`
      ALTER TABLE pembayaran
      MODIFY COLUMN status ENUM('Belum Lunas','Sebagian','Lunas','Batal','Refund') NOT NULL DEFAULT 'Belum Lunas'
    `);
    await addColumnIfMissing(conn, 'pembayaran', 'no_invoice', 'VARCHAR(35) DEFAULT NULL');
    await addColumnIfMissing(conn, 'pembayaran', 'biaya_konsultasi', 'DECIMAL(12,2) NOT NULL DEFAULT 0.00');
    await addColumnIfMissing(conn, 'pembayaran', 'biaya_tindakan', 'DECIMAL(12,2) NOT NULL DEFAULT 0.00');
    await addColumnIfMissing(conn, 'pembayaran', 'biaya_obat', 'DECIMAL(12,2) NOT NULL DEFAULT 0.00');
    await addColumnIfMissing(conn, 'pembayaran', 'biaya_rawat_inap', 'DECIMAL(12,2) NOT NULL DEFAULT 0.00');
    await addColumnIfMissing(conn, 'pembayaran', 'jumlah_dibayar', 'DECIMAL(14,2) NOT NULL DEFAULT 0.00');
    await addColumnIfMissing(conn, 'pembayaran', 'kembalian', 'DECIMAL(14,2) NOT NULL DEFAULT 0.00');
    await addColumnIfMissing(conn, 'pembayaran', 'catatan_kasir', 'VARCHAR(255) DEFAULT NULL');

    await conn.query(`
      UPDATE pembayaran
      SET no_invoice = CONCAT('INV-', DATE_FORMAT(COALESCE(tgl_bayar, NOW()), '%Y%m%d'), '-', LPAD(id_pembayaran, 4, '0')),
          jumlah_dibayar = CASE WHEN status = 'Lunas' AND jumlah_dibayar = 0 THEN total_biaya ELSE jumlah_dibayar END
      WHERE no_invoice IS NULL
    `);

    // 10. Create new relational tables (IF NOT EXISTS)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS mutasi_stok (
        id_mutasi INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        id_obat INT(11) NOT NULL,
        jenis_mutasi ENUM('MASUK','KELUAR_RESEP','RETUR_RESEP','PENYESUAIAN') NOT NULL,
        jumlah INT(11) NOT NULL,
        stok_sebelum INT(11) NOT NULL,
        stok_sesudah INT(11) NOT NULL,
        referensi VARCHAR(60) DEFAULT NULL,
        keterangan VARCHAR(255) DEFAULT NULL,
        id_user INT(11) DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_mutasi_obat (id_obat),
        INDEX idx_mutasi_tgl (created_at),
        CONSTRAINT fk_mutasi_obat FOREIGN KEY (id_obat) REFERENCES obat(id_obat) ON UPDATE CASCADE,
        CONSTRAINT fk_mutasi_user FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS tarif_layanan (
        id_tarif INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        kode_tarif VARCHAR(25) NOT NULL UNIQUE,
        nama_layanan VARCHAR(120) NOT NULL,
        kategori ENUM('Konsultasi','Tindakan','Laboratorium','Radiologi','Administrasi') NOT NULL DEFAULT 'Tindakan',
        tarif DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        aktif TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
    `);

    await conn.query(`
      INSERT IGNORE INTO tarif_layanan (kode_tarif, nama_layanan, kategori, tarif) VALUES
      ('TRF-ADM-01', 'Biaya Administrasi Registrasi', 'Administrasi', 15000.00),
      ('TRF-TDK-01', 'Pemeriksaan Fisik Dasar', 'Tindakan', 35000.00),
      ('TRF-TDK-02', 'Pemeriksaan EKG & Echocardiography', 'Tindakan', 250000.00),
      ('TRF-TDK-03', 'Nebulizer / Terapi Inhalasi', 'Tindakan', 85000.00),
      ('TRF-TDK-04', 'Observasi IGD & Infus Dasar', 'Tindakan', 150000.00),
      ('TRF-TDK-05', 'Perawatan Luka / Jahit Ringan', 'Tindakan', 120000.00),
      ('TRF-LAB-01', 'Darah Lengkap (Hematologi Rutin)', 'Laboratorium', 95000.00),
      ('TRF-LAB-02', 'Profil Lipid & Gula Darah Puasa', 'Laboratorium', 165000.00),
      ('TRF-RAD-01', 'Rontgen Thorax PA', 'Radiologi', 180000.00)
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS dokumen_rs (
        id_dokumen INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        no_dokumen VARCHAR(45) NOT NULL UNIQUE,
        jenis_dokumen ENUM(
          'SURAT_SAKIT','SURAT_SEHAT','SURAT_RUJUKAN','RESEP_OBAT',
          'INVOICE','KWITANSI','RINGKASAN_RM','SURAT_KELUAR_RI',
          'PENGANTAR_LAB','PENGANTAR_RADIOLOGI','KARTU_PASIEN','LABEL_PASIEN'
        ) NOT NULL,
        id_pasien INT(11) NOT NULL,
        id_kunjungan INT(11) DEFAULT NULL,
        id_dokter INT(11) DEFAULT NULL,
        id_pembayaran INT(11) DEFAULT NULL,
        id_resep INT(11) DEFAULT NULL,
        id_rawat_inap INT(11) DEFAULT NULL,
        parameter_json LONGTEXT DEFAULT NULL,
        catatan VARCHAR(255) DEFAULT NULL,
        dibuat_oleh INT(11) DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_dok_pasien (id_pasien),
        INDEX idx_dok_kunjungan (id_kunjungan),
        INDEX idx_dok_jenis (jenis_dokumen),
        CONSTRAINT fk_dok_pasien FOREIGN KEY (id_pasien) REFERENCES pasien(id_pasien) ON UPDATE CASCADE,
        CONSTRAINT fk_dok_kunjungan FOREIGN KEY (id_kunjungan) REFERENCES kunjungan(id_kunjungan) ON DELETE SET NULL ON UPDATE CASCADE,
        CONSTRAINT fk_dok_dokter FOREIGN KEY (id_dokter) REFERENCES dokter(id_dokter) ON DELETE SET NULL ON UPDATE CASCADE,
        CONSTRAINT fk_dok_user FOREIGN KEY (dibuat_oleh) REFERENCES users(id_user) ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS riwayat_rekam_medis (
        id_riwayat INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        id_rekam INT(11) NOT NULL,
        diagnosa_lama TEXT,
        tindakan_lama TEXT,
        catatan_lama TEXT,
        alasan_perubahan VARCHAR(255) DEFAULT NULL,
        diubah_oleh INT(11) DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_rrm_rekam FOREIGN KEY (id_rekam) REFERENCES rekam_medis(id_rekam) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_rrm_user FOREIGN KEY (diubah_oleh) REFERENCES users(id_user) ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS pengaturan_rs (
        kunci VARCHAR(60) NOT NULL PRIMARY KEY,
        nilai TEXT NOT NULL,
        deskripsi VARCHAR(255) DEFAULT NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
    `);

    await conn.query(`
      INSERT IGNORE INTO pengaturan_rs (kunci, nilai, deskripsi) VALUES
      ('nama_rs', 'RS Umum MedCore Utama', 'Nama resmi fasilitas pelayanan kesehatan'),
      ('kode_faskes', '3271045', 'Kode Registrasi Fasyankes Kemenkes RI'),
      ('alamat_rs', 'Jl. Kesehatan Raya No. 88, Kota Bogor, Jawa Barat 16128', 'Alamat lengkap kop surat rumah sakit'),
      ('telepon_rs', '(0251) 8324-900 / IGD 24 Jam: (0251) 8324-911', 'Nomor telepon pada kop dokumen resmi'),
      ('email_rs', 'sekretariat@medcore-hospital.id', 'Email resmi korespondensi rumah sakit'),
      ('kota_rs', 'Bogor', 'Kota penerbitan dokumen tanda tangan'),
      ('direktur_rs', 'dr. H. Pratama Kusuma, MARS', 'Nama Direktur Utama RS'),
      ('tarif_admin_default', '15000', 'Biaya administrasi kunjungan standar (Rp)'),
      ('footer_dokumen', 'Dokumen ini diterbitkan secara elektronik melalui Sistem Informasi Manajemen Rumah Sakit MEDCORE DB2 dan tercatat dalam basis data rekam medis.', 'Catatan kaki standar dokumen cetak')
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS role_permissions (
        id_perm INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        role VARCHAR(30) NOT NULL,
        module VARCHAR(50) NOT NULL,
        can_view TINYINT(1) NOT NULL DEFAULT 1,
        can_create TINYINT(1) NOT NULL DEFAULT 0,
        can_edit TINYINT(1) NOT NULL DEFAULT 0,
        can_delete TINYINT(1) NOT NULL DEFAULT 0,
        can_print TINYINT(1) NOT NULL DEFAULT 1,
        UNIQUE KEY uk_role_module (role, module)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
    `);

    const defaultPerms = [
      // admin
      ['admin', 'dashboard', 1, 1, 1, 1, 1],
      ['admin', 'pasien', 1, 1, 1, 1, 1],
      ['admin', 'kunjungan', 1, 1, 1, 1, 1],
      ['admin', 'antrian', 1, 1, 1, 1, 1],
      ['admin', 'rekam_medis', 1, 1, 1, 0, 1],
      ['admin', 'rawat_inap', 1, 1, 1, 1, 1],
      ['admin', 'farmasi', 1, 1, 1, 1, 1],
      ['admin', 'pembayaran', 1, 1, 1, 0, 1],
      ['admin', 'dokumen', 1, 1, 1, 0, 1],
      ['admin', 'laporan', 1, 1, 1, 0, 1],
      ['admin', 'admin', 1, 1, 1, 1, 1],
      // dokter
      ['dokter', 'dashboard', 1, 0, 0, 0, 1],
      ['dokter', 'pasien', 1, 0, 0, 0, 1],
      ['dokter', 'kunjungan', 1, 0, 1, 0, 1],
      ['dokter', 'antrian', 1, 0, 1, 0, 0],
      ['dokter', 'rekam_medis', 1, 1, 1, 0, 1],
      ['dokter', 'rawat_inap', 1, 1, 1, 0, 1],
      ['dokter', 'farmasi', 1, 1, 0, 0, 1],
      ['dokter', 'dokumen', 1, 1, 0, 0, 1],
      ['dokter', 'laporan', 1, 0, 0, 0, 1],
      // perawat
      ['perawat', 'dashboard', 1, 0, 0, 0, 0],
      ['perawat', 'pasien', 1, 1, 1, 0, 1],
      ['perawat', 'kunjungan', 1, 1, 1, 0, 1],
      ['perawat', 'antrian', 1, 1, 1, 0, 1],
      ['perawat', 'rekam_medis', 1, 0, 0, 0, 0],
      ['perawat', 'rawat_inap', 1, 1, 1, 0, 1],
      ['perawat', 'dokumen', 1, 1, 0, 0, 1],
      // apoteker
      ['apoteker', 'dashboard', 1, 0, 0, 0, 0],
      ['apoteker', 'pasien', 1, 0, 0, 0, 0],
      ['apoteker', 'farmasi', 1, 1, 1, 1, 1],
      ['apoteker', 'dokumen', 1, 1, 0, 0, 1],
      ['apoteker', 'laporan', 1, 0, 0, 0, 1],
      // kasir
      ['kasir', 'dashboard', 1, 0, 0, 0, 0],
      ['kasir', 'pasien', 1, 1, 1, 0, 1],
      ['kasir', 'kunjungan', 1, 1, 0, 0, 1],
      ['kasir', 'rawat_inap', 1, 0, 1, 0, 1],
      ['kasir', 'pembayaran', 1, 1, 1, 0, 1],
      ['kasir', 'dokumen', 1, 1, 0, 0, 1],
      ['kasir', 'laporan', 1, 0, 0, 0, 1],
    ];
    for (const p of defaultPerms) {
      await conn.query(
        `INSERT IGNORE INTO role_permissions (role, module, can_view, can_create, can_edit, can_delete, can_print)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        p
      );
    }

    await conn.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id_log INT(11) NOT NULL AUTO_INCREMENT PRIMARY KEY,
        id_user INT(11) DEFAULT NULL,
        username VARCHAR(50) DEFAULT NULL,
        role VARCHAR(30) DEFAULT NULL,
        aksi VARCHAR(60) NOT NULL,
        modul VARCHAR(50) NOT NULL,
        entitas_id VARCHAR(50) DEFAULT NULL,
        detail TEXT DEFAULT NULL,
        ip_address VARCHAR(45) DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_audit_created (created_at),
        INDEX idx_audit_modul (modul)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
    `);

    // 11. Upgrade triggers on detail_resep so they enforce stock >= 0 AND log into mutasi_stok
    await conn.query(`DROP TRIGGER IF EXISTS trg_kurangi_stok`);
    await conn.query(`
      CREATE TRIGGER trg_kurangi_stok BEFORE INSERT ON detail_resep FOR EACH ROW
      BEGIN
        DECLARE stok_sekarang INT;
        SELECT stok INTO stok_sekarang FROM obat WHERE id_obat = NEW.id_obat FOR UPDATE;
        IF stok_sekarang IS NULL THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Data obat tidak ditemukan!';
        ELSEIF NEW.jumlah <= 0 THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Jumlah obat harus lebih dari 0!';
        ELSEIF stok_sekarang < NEW.jumlah THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Stok obat tidak mencukupi!';
        ELSE
          UPDATE obat SET stok = stok - NEW.jumlah WHERE id_obat = NEW.id_obat;
          INSERT INTO mutasi_stok (id_obat, jenis_mutasi, jumlah, stok_sebelum, stok_sesudah, referensi, keterangan)
          VALUES (
            NEW.id_obat,
            'KELUAR_RESEP',
            NEW.jumlah,
            stok_sekarang,
            stok_sekarang - NEW.jumlah,
            CONCAT('RESEP#', NEW.id_resep),
            CONCAT('Pengeluaran obat resep #', NEW.id_resep, ' (', COALESCE(NEW.aturan_pakai, '-'), ')')
          );
        END IF;
      END
    `);

    await conn.query(`DROP TRIGGER IF EXISTS trg_kembalikan_stok`);
    await conn.query(`
      CREATE TRIGGER trg_kembalikan_stok AFTER DELETE ON detail_resep FOR EACH ROW
      BEGIN
        DECLARE stok_sekarang INT;
        SELECT stok INTO stok_sekarang FROM obat WHERE id_obat = OLD.id_obat;
        UPDATE obat SET stok = stok + OLD.jumlah WHERE id_obat = OLD.id_obat;
        INSERT INTO mutasi_stok (id_obat, jenis_mutasi, jumlah, stok_sebelum, stok_sesudah, referensi, keterangan)
        VALUES (
          OLD.id_obat,
          'RETUR_RESEP',
          OLD.jumlah,
          stok_sekarang,
          stok_sekarang + OLD.jumlah,
          CONCAT('RESEP#', OLD.id_resep),
          CONCAT('Pembatalan item obat dari resep #', OLD.id_resep)
        );
      END
    `);

    // 12. Upgrade v_laporan_kunjungan View (preserving all original columns + adding relational IDs & queue fields)
    await conn.query(`
      CREATE OR REPLACE VIEW v_laporan_kunjungan AS
      SELECT
        k.id_kunjungan,
        k.no_registrasi,
        k.no_antrian,
        k.urutan_antrian,
        k.tgl_kunjungan,
        k.id_pasien,
        p.no_rm,
        p.nik,
        p.nama_pasien,
        p.jenis_kelamin,
        k.id_dokter,
        d.nama_dokter,
        d.spesialisasi,
        k.id_poli,
        pl.nama_poli,
        pl.kode_poli,
        k.jenis_kunjungan,
        k.keluhan,
        rm.id_rekam,
        rm.diagnosa,
        rm.tindakan,
        k.status,
        k.waktu_panggil,
        k.waktu_periksa,
        k.waktu_selesai
      FROM kunjungan k
      JOIN pasien p ON p.id_pasien = k.id_pasien
      JOIN dokter d ON d.id_dokter = k.id_dokter
      JOIN poliklinik pl ON pl.id_poli = k.id_poli
      LEFT JOIN rekam_medis rm ON rm.id_kunjungan = k.id_kunjungan
    `);

    return { ok: true };
  } finally {
    conn.release();
  }
}

if (require.main === module) {
  runMigration()
    .then(() => {
      console.log('✅ MEDCORE DB2 V3 non-destructive schema migration succeeded');
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Migration failed:', err);
      process.exit(1);
    });
}

module.exports = { runMigration };
