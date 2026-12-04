const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/audit');

const router = express.Router();

async function getHospitalSettingsMap() {
  const [rows] = await db.query('SELECT kunci, nilai FROM pengaturan_rs');
  const map = {};
  for (const r of rows) map[r.kunci] = r.nilai;
  return map;
}

router.get('/public-info', async (_req, res) => {
  try {
    const rs = await getHospitalSettingsMap();
    const [dokter] = await db.query(`
      SELECT d.id_dokter, d.nama_dokter, d.spesialisasi, d.no_str, d.id_poli, d.kuota_harian,
             p.nama_poli, p.kode_poli, p.lokasi,
             GROUP_CONCAT(
               CASE WHEN j.status_jadwal = 'Aktif'
                 THEN CONCAT(j.hari, ' (', TIME_FORMAT(j.jam_mulai, '%H:%i'), '-', TIME_FORMAT(j.jam_selesai, '%H:%i'), ')')
                 ELSE NULL END
               ORDER BY FIELD(j.hari,'Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'), j.jam_mulai
               SEPARATOR ', '
             ) AS jadwal
      FROM dokter d
      JOIN poliklinik p ON d.id_poli = p.id_poli
      LEFT JOIN jadwal_dokter j ON d.id_dokter = j.id_dokter
      WHERE d.status_aktif = 1
      GROUP BY d.id_dokter
      ORDER BY p.id_poli ASC, d.nama_dokter ASC
    `);
    res.json({ rs, dokter });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat informasi rumah sakit.' });
  }
});

router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ message: 'Username dan password wajib diisi.' });
  }

  const hashedPassword = crypto.createHash('sha256').update(String(password)).digest('hex');

  try {
    const [rows] = await db.query(
      'SELECT id_user, username, nama_lengkap, role, id_dokter, is_active FROM users WHERE username = ? AND password = ?',
      [String(username).trim(), hashedPassword]
    );
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Username atau password salah!' });
    }

    const user = rows[0];
    if (Number(user.is_active) === 0) {
      return res.status(403).json({ message: 'Akun pengguna ini telah dinonaktifkan oleh Administrator.' });
    }

    const [permissions] = await db.query(
      'SELECT module, can_view, can_create, can_edit, can_delete, can_print FROM role_permissions WHERE role = ?',
      [user.role]
    );
    const rs = await getHospitalSettingsMap();

    const token = jwt.sign(
      {
        id_user: user.id_user,
        username: user.username,
        nama_lengkap: user.nama_lengkap,
        role: user.role,
        id_dokter: user.id_dokter || null,
      },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    req.user = user;
    await logAudit(req, {
      aksi: 'LOGIN',
      modul: 'auth',
      entitas_id: user.id_user,
      detail: `Login berhasil sebagai ${user.role}`,
    });

    res.json({
      message: 'Login berhasil',
      token,
      user: {
        id_user: user.id_user,
        username: user.username,
        nama_lengkap: user.nama_lengkap,
        role: user.role,
        id_dokter: user.id_dokter || null,
      },
      permissions,
      rs,
    });
  } catch (err) {
    res.status(500).json({ message: 'Terjadi kesalahan pada layanan autentikasi.' });
  }
});

router.get('/me', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id_user, username, nama_lengkap, role, id_dokter, is_active FROM users WHERE id_user = ?',
      [req.user.id_user]
    );
    if (rows.length === 0 || Number(rows[0].is_active) === 0) {
      return res.status(401).json({ message: 'Akun tidak ditemukan atau tidak aktif.' });
    }
    const [permissions] = await db.query(
      'SELECT module, can_view, can_create, can_edit, can_delete, can_print FROM role_permissions WHERE role = ?',
      [rows[0].role]
    );
    const rs = await getHospitalSettingsMap();
    res.json({ user: rows[0], permissions, rs });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memverifikasi profil sesi.' });
  }
});

module.exports = router;
