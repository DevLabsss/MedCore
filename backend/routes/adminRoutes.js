const express = require('express');
const crypto = require('crypto');
const db = require('../config/db');
const { verifyToken, verifyRole } = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/audit');

const router = express.Router();

router.use(verifyToken);
router.use(verifyRole(['admin']));

// 1. User Management
router.get('/users', async (_req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT u.id_user, u.username, u.nama_lengkap, u.role, u.id_dokter, u.is_active, u.created_at,
             d.nama_dokter, d.spesialisasi
      FROM users u
      LEFT JOIN dokter d ON u.id_dokter = d.id_dokter
      ORDER BY u.id_user ASC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/users', async (req, res) => {
  const { username, password, nama_lengkap, role, id_dokter = null } = req.body || {};
  if (!username || !password || !nama_lengkap || !role) {
    return res.status(400).json({ message: 'Username, password, nama lengkap, dan peran wajib diisi.' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ message: 'Password minimal terdiri dari 6 karakter.' });
  }
  if (!['admin', 'dokter', 'perawat', 'kasir', 'apoteker'].includes(role)) {
    return res.status(400).json({ message: 'Peran pengguna tidak valid.' });
  }

  try {
    const hash = crypto.createHash('sha256').update(String(password)).digest('hex');
    const [ins] = await db.query(
      `INSERT INTO users (username, password, nama_lengkap, role, id_dokter, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [String(username).trim(), hash, String(nama_lengkap).trim(), role, id_dokter || null]
    );
    await logAudit(req, {
      aksi: 'CREATE_USER',
      modul: 'admin',
      entitas_id: ins.insertId,
      detail: { username, role },
    });
    res.status(201).json({ id_user: ins.insertId, message: `Akun pengguna '${username}' berhasil dibuat.` });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Username sudah terdaftar!' });
    }
    res.status(500).json({ message: err.message });
  }
});

router.put('/users/:id', async (req, res) => {
  const idUser = Number(req.params.id);
  const { nama_lengkap, role, password, id_dokter = null, is_active = 1 } = req.body || {};
  if (!nama_lengkap || !role) {
    return res.status(400).json({ message: 'Nama lengkap dan peran wajib diisi.' });
  }
  if (idUser === req.user.id_user && Number(is_active) === 0) {
    return res.status(400).json({ message: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' });
  }

  try {
    if (password && String(password).trim() !== '') {
      if (String(password).length < 6) {
        return res.status(400).json({ message: 'Password baru minimal 6 karakter.' });
      }
      const hash = crypto.createHash('sha256').update(String(password)).digest('hex');
      await db.query(
        'UPDATE users SET nama_lengkap = ?, role = ?, password = ?, id_dokter = ?, is_active = ? WHERE id_user = ?',
        [String(nama_lengkap).trim(), role, hash, id_dokter || null, Number(is_active) ? 1 : 0, idUser]
      );
    } else {
      await db.query(
        'UPDATE users SET nama_lengkap = ?, role = ?, id_dokter = ?, is_active = ? WHERE id_user = ?',
        [String(nama_lengkap).trim(), role, id_dokter || null, Number(is_active) ? 1 : 0, idUser]
      );
    }

    await logAudit(req, {
      aksi: 'UPDATE_USER',
      modul: 'admin',
      entitas_id: idUser,
      detail: { nama_lengkap, role, is_active },
    });
    res.json({ message: 'Data akun pengguna berhasil diperbarui.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. Role & Permission Matrix
router.get('/permissions', async (_req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM role_permissions ORDER BY role ASC, module ASC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/permissions/:id', async (req, res) => {
  const { can_view = 0, can_create = 0, can_edit = 0, can_delete = 0, can_print = 0 } = req.body || {};
  try {
    await db.query(
      `UPDATE role_permissions
       SET can_view = ?, can_create = ?, can_edit = ?, can_delete = ?, can_print = ?
       WHERE id_perm = ?`,
      [Number(can_view) ? 1 : 0, Number(can_create) ? 1 : 0, Number(can_edit) ? 1 : 0, Number(can_delete) ? 1 : 0, Number(can_print) ? 1 : 0, req.params.id]
    );
    await logAudit(req, {
      aksi: 'UPDATE_PERMISSION',
      modul: 'admin',
      entitas_id: req.params.id,
      detail: req.body,
    });
    res.json({ message: 'Hak akses peran berhasil diperbarui.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 3. Doctor Master Management
router.post('/dokter', async (req, res) => {
  const { nama_dokter, spesialisasi, no_str, no_hp = '', id_poli, tarif_dokter = 50000, kuota_harian = 25 } = req.body || {};
  if (!nama_dokter || !spesialisasi || !no_str || !id_poli) {
    return res.status(400).json({ message: 'Nama dokter, spesialisasi, No. STR, dan poliklinik wajib diisi.' });
  }
  try {
    const [ins] = await db.query(
      `INSERT INTO dokter (nama_dokter, spesialisasi, no_str, no_hp, id_poli, tarif_dokter, kuota_harian, status_aktif)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [nama_dokter, spesialisasi, no_str, no_hp, id_poli, Number(tarif_dokter) || 0, Number(kuota_harian) || 25]
    );
    await logAudit(req, { aksi: 'CREATE_DOKTER', modul: 'admin', entitas_id: ins.insertId, detail: { nama_dokter, no_str } });
    res.status(201).json({ id_dokter: ins.insertId, message: 'Data dokter berhasil ditambahkan.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Nomor STR sudah terdaftar!' });
    }
    res.status(500).json({ message: err.message });
  }
});

router.put('/dokter/:id', async (req, res) => {
  const { nama_dokter, spesialisasi, no_str, no_hp = '', id_poli, tarif_dokter = 50000, kuota_harian = 25, status_aktif = 1 } = req.body || {};
  try {
    await db.query(
      `UPDATE dokter
       SET nama_dokter = ?, spesialisasi = ?, no_str = ?, no_hp = ?, id_poli = ?,
           tarif_dokter = ?, kuota_harian = ?, status_aktif = ?
       WHERE id_dokter = ?`,
      [nama_dokter, spesialisasi, no_str, no_hp, id_poli, Number(tarif_dokter) || 0, Number(kuota_harian) || 25, Number(status_aktif) ? 1 : 0, req.params.id]
    );
    await logAudit(req, { aksi: 'UPDATE_DOKTER', modul: 'admin', entitas_id: req.params.id, detail: { nama_dokter } });
    res.json({ message: 'Data dokter berhasil diperbarui.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. Polyclinic Management
router.post('/poliklinik', async (req, res) => {
  const { kode_poli, nama_poli, lokasi = '', tarif_konsultasi = 75000 } = req.body || {};
  if (!nama_poli || !kode_poli) {
    return res.status(400).json({ message: 'Kode poli dan nama poliklinik wajib diisi.' });
  }
  try {
    const [ins] = await db.query(
      `INSERT INTO poliklinik (kode_poli, nama_poli, lokasi, tarif_konsultasi, status_aktif)
       VALUES (?, ?, ?, ?, 1)`,
      [String(kode_poli).toUpperCase(), nama_poli, lokasi, Number(tarif_konsultasi) || 0]
    );
    await logAudit(req, { aksi: 'CREATE_POLIKLINIK', modul: 'admin', entitas_id: ins.insertId, detail: { nama_poli } });
    res.status(201).json({ id_poli: ins.insertId, message: 'Poliklinik baru berhasil ditambahkan.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/poliklinik/:id', async (req, res) => {
  const { kode_poli, nama_poli, lokasi = '', tarif_konsultasi = 75000, status_aktif = 1 } = req.body || {};
  try {
    await db.query(
      `UPDATE poliklinik SET kode_poli = ?, nama_poli = ?, lokasi = ?, tarif_konsultasi = ?, status_aktif = ? WHERE id_poli = ?`,
      [String(kode_poli).toUpperCase(), nama_poli, lokasi, Number(tarif_konsultasi) || 0, Number(status_aktif) ? 1 : 0, req.params.id]
    );
    await logAudit(req, { aksi: 'UPDATE_POLIKLINIK', modul: 'admin', entitas_id: req.params.id, detail: { nama_poli } });
    res.json({ message: 'Data poliklinik berhasil diperbarui.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 5. Room Management
router.post('/ruangan', async (req, res) => {
  const { nama_ruangan, kelas = 'III', kapasitas = 1, tarif_per_hari = 150000, status_ruangan = 'Tersedia' } = req.body || {};
  if (!nama_ruangan || Number(kapasitas) < 1) {
    return res.status(400).json({ message: 'Nama ruangan dan kapasitas (>= 1) wajib diisi.' });
  }
  try {
    const [ins] = await db.query(
      `INSERT INTO ruangan (nama_ruangan, kelas, kapasitas, tarif_per_hari, status_ruangan)
       VALUES (?, ?, ?, ?, ?)`,
      [nama_ruangan, kelas, Number(kapasitas), Number(tarif_per_hari), status_ruangan]
    );
    await logAudit(req, { aksi: 'CREATE_RUANGAN', modul: 'admin', entitas_id: ins.insertId, detail: { nama_ruangan } });
    res.status(201).json({ id_ruangan: ins.insertId, message: 'Ruangan rawat inap berhasil ditambahkan.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/ruangan/:id', async (req, res) => {
  const { nama_ruangan, kelas = 'III', kapasitas = 1, tarif_per_hari = 150000, status_ruangan = 'Tersedia' } = req.body || {};
  try {
    await db.query(
      `UPDATE ruangan SET nama_ruangan = ?, kelas = ?, kapasitas = ?, tarif_per_hari = ?, status_ruangan = ? WHERE id_ruangan = ?`,
      [nama_ruangan, kelas, Number(kapasitas), Number(tarif_per_hari), status_ruangan, req.params.id]
    );
    await logAudit(req, { aksi: 'UPDATE_RUANGAN', modul: 'admin', entitas_id: req.params.id, detail: { nama_ruangan } });
    res.json({ message: 'Data ruangan berhasil diperbarui.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 6. Medical Service Tariffs
router.get('/tarif', async (_req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM tarif_layanan ORDER BY kategori ASC, nama_layanan ASC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/tarif', async (req, res) => {
  const { kode_tarif, nama_layanan, kategori = 'Tindakan', tarif = 0 } = req.body || {};
  if (!kode_tarif || !nama_layanan) {
    return res.status(400).json({ message: 'Kode tarif dan nama layanan wajib diisi.' });
  }
  try {
    const [ins] = await db.query(
      'INSERT INTO tarif_layanan (kode_tarif, nama_layanan, kategori, tarif, aktif) VALUES (?, ?, ?, ?, 1)',
      [String(kode_tarif).toUpperCase(), nama_layanan, kategori, Number(tarif) || 0]
    );
    await logAudit(req, { aksi: 'CREATE_TARIF', modul: 'admin', entitas_id: ins.insertId, detail: { kode_tarif, nama_layanan } });
    res.status(201).json({ id_tarif: ins.insertId, message: 'Tarif layanan medis berhasil ditambahkan.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Kode tarif sudah terdaftar!' });
    }
    res.status(500).json({ message: err.message });
  }
});

router.put('/tarif/:id', async (req, res) => {
  const { nama_layanan, kategori = 'Tindakan', tarif = 0, aktif = 1 } = req.body || {};
  try {
    await db.query(
      'UPDATE tarif_layanan SET nama_layanan = ?, kategori = ?, tarif = ?, aktif = ? WHERE id_tarif = ?',
      [nama_layanan, kategori, Number(tarif) || 0, Number(aktif) ? 1 : 0, req.params.id]
    );
    await logAudit(req, { aksi: 'UPDATE_TARIF', modul: 'admin', entitas_id: req.params.id, detail: { nama_layanan, tarif } });
    res.json({ message: 'Tarif layanan medis berhasil diperbarui.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 7. Hospital & Document Template Settings
router.get('/pengaturan', async (_req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM pengaturan_rs ORDER BY kunci ASC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/pengaturan', async (req, res) => {
  const { settings } = req.body || {};
  if (!settings || typeof settings !== 'object') {
    return res.status(400).json({ message: 'Format pengaturan tidak valid.' });
  }
  try {
    for (const [kunci, nilai] of Object.entries(settings)) {
      await db.query(
        `INSERT INTO pengaturan_rs (kunci, nilai) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE nilai = VALUES(nilai)`,
        [kunci, String(nilai)]
      );
    }
    await logAudit(req, { aksi: 'UPDATE_PENGATURAN_RS', modul: 'admin', detail: settings });
    res.json({ message: 'Pengaturan profil rumah sakit & template dokumen berhasil disimpan.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 8. Activity Audit Logs
router.get('/audit-logs', async (req, res) => {
  const { modul = '', q = '', limit = '100' } = req.query;
  try {
    const conds = ['1=1'];
    const params = [];
    if (modul) {
      conds.push('modul = ?');
      params.push(modul);
    }
    if (q) {
      conds.push('(username LIKE ? OR aksi LIKE ? OR COALESCE(detail, "") LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const [rows] = await db.query(
      `SELECT * FROM audit_logs WHERE ${conds.join(' AND ')} ORDER BY id_log DESC LIMIT ?`,
      [...params, Math.min(500, Math.max(10, parseInt(limit, 10) || 100))]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 9. Database SQL Backup Export
router.get('/backup-sql', async (req, res) => {
  try {
    const tables = [
      'pengaturan_rs',
      'poliklinik',
      'dokter',
      'jadwal_dokter',
      'users',
      'role_permissions',
      'tarif_layanan',
      'pasien',
      'ruangan',
      'obat',
      'kunjungan',
      'rekam_medis',
      'riwayat_rekam_medis',
      'rawat_inap',
      'resep',
      'detail_resep',
      'mutasi_stok',
      'pembayaran',
      'dokumen_rs',
      'audit_logs',
    ];

    let sql = `-- =========================================================\n`;
    sql += `-- MEDCORE DB2 Enterprise SIMRS — Database Backup Snapshot\n`;
    sql += `-- Generated at: ${new Date().toISOString()}\n`;
    sql += `-- Exported by: ${req.user.username} (${req.user.role})\n`;
    sql += `-- =========================================================\n\n`;
    sql += `SET FOREIGN_KEY_CHECKS = 0;\n\n`;

    for (const tbl of tables) {
      const [rows] = await db.query(`SELECT * FROM \`${tbl}\``);
      sql += `-- Table: ${tbl} (${rows.length} rows)\n`;
      if (rows.length > 0) {
        const cols = Object.keys(rows[0]).map((c) => `\`${c}\``).join(', ');
        for (const r of rows) {
          const vals = Object.values(r)
            .map((v) => {
              if (v === null || v === undefined) return 'NULL';
              if (typeof v === 'number') return String(v);
              return `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
            })
            .join(', ');
          sql += `REPLACE INTO \`${tbl}\` (${cols}) VALUES (${vals});\n`;
        }
      }
      sql += `\n`;
    }
    sql += `SET FOREIGN_KEY_CHECKS = 1;\n`;

    await logAudit(req, {
      aksi: 'EXPORT_BACKUP_SQL',
      modul: 'admin',
      detail: `Backup database diekspor (${tables.length} tabel)`,
    });

    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="medcore_db2_backup_${new Date().toISOString().slice(0, 10)}.sql"`
    );
    res.send(sql);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
