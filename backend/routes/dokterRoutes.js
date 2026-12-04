const express = require('express');
const db = require('../config/db');
const { verifyToken, verifyRole } = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/audit');

const router = express.Router();

const HARI_VALID = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

router.get('/poliklinik', async (_req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, COUNT(d.id_dokter) AS jumlah_dokter
      FROM poliklinik p
      LEFT JOIN dokter d ON p.id_poli = d.id_poli AND d.status_aktif = 1
      GROUP BY p.id_poli
      ORDER BY p.id_poli ASC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/', async (req, res) => {
  const { include_inactive } = req.query;
  try {
    const whereSql = include_inactive === '1' ? '' : 'WHERE d.status_aktif = 1';
    const [rows] = await db.query(`
      SELECT d.*, p.nama_poli, p.kode_poli, p.lokasi, p.tarif_konsultasi,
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
      ${whereSql}
      GROUP BY d.id_dokter
      ORDER BY d.id_dokter ASC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/jadwal', verifyToken, async (req, res) => {
  const { id_dokter, id_poli, hari } = req.query;
  try {
    const conds = [];
    const params = [];
    if (id_dokter) {
      conds.push('j.id_dokter = ?');
      params.push(id_dokter);
    }
    if (id_poli) {
      conds.push('d.id_poli = ?');
      params.push(id_poli);
    }
    if (hari) {
      conds.push('j.hari = ?');
      params.push(hari);
    }
    const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await db.query(
      `SELECT j.*, d.nama_dokter, d.spesialisasi, d.id_poli, p.nama_poli, p.kode_poli, p.lokasi
       FROM jadwal_dokter j
       JOIN dokter d ON j.id_dokter = d.id_dokter
       JOIN poliklinik p ON d.id_poli = p.id_poli
       ${whereSql}
       ORDER BY FIELD(j.hari,'Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'), j.jam_mulai ASC`,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/jadwal', verifyToken, verifyRole(['admin']), async (req, res) => {
  const { id_dokter, hari, jam_mulai, jam_selesai, kuota_slot = 20, status_jadwal = 'Aktif' } = req.body;
  if (!id_dokter || !hari || !jam_mulai || !jam_selesai) {
    return res.status(400).json({ message: 'Dokter, hari, jam mulai, dan jam selesai wajib diisi.' });
  }
  if (!HARI_VALID.includes(hari)) {
    return res.status(400).json({ message: 'Hari praktik tidak valid.' });
  }
  if (String(jam_mulai) >= String(jam_selesai)) {
    return res.status(400).json({ message: 'Jam selesai harus lebih besar dari jam mulai.' });
  }

  try {
    const [overlaps] = await db.query(
      `SELECT id_jadwal, jam_mulai, jam_selesai
       FROM jadwal_dokter
       WHERE id_dokter = ? AND hari = ? AND (? < jam_selesai AND ? > jam_mulai)`,
      [id_dokter, hari, jam_mulai, jam_selesai]
    );
    if (overlaps.length > 0) {
      return res.status(400).json({
        message: `Jadwal bentrok dengan jadwal aktif dokter pada hari ${hari} (${overlaps[0].jam_mulai.slice(0, 5)}-${overlaps[0].jam_selesai.slice(0, 5)}).`,
      });
    }

    const [result] = await db.query(
      `INSERT INTO jadwal_dokter (id_dokter, hari, jam_mulai, jam_selesai, kuota_slot, status_jadwal)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id_dokter, hari, jam_mulai, jam_selesai, Number(kuota_slot) || 20, status_jadwal]
    );

    await logAudit(req, {
      aksi: 'CREATE_JADWAL_DOKTER',
      modul: 'jadwal_dokter',
      entitas_id: result.insertId,
      detail: { id_dokter, hari, jam_mulai, jam_selesai },
    });

    res.status(201).json({ id_jadwal: result.insertId, message: 'Jadwal praktik dokter berhasil ditambahkan.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/jadwal/:id', verifyToken, verifyRole(['admin']), async (req, res) => {
  const { id_dokter, hari, jam_mulai, jam_selesai, kuota_slot = 20, status_jadwal = 'Aktif' } = req.body;
  const idJadwal = Number(req.params.id);
  if (!id_dokter || !hari || !jam_mulai || !jam_selesai) {
    return res.status(400).json({ message: 'Data jadwal tidak lengkap.' });
  }
  if (String(jam_mulai) >= String(jam_selesai)) {
    return res.status(400).json({ message: 'Jam selesai harus lebih besar dari jam mulai.' });
  }

  try {
    const [overlaps] = await db.query(
      `SELECT id_jadwal, jam_mulai, jam_selesai
       FROM jadwal_dokter
       WHERE id_dokter = ? AND hari = ? AND id_jadwal != ? AND (? < jam_selesai AND ? > jam_mulai)`,
      [id_dokter, hari, idJadwal, jam_mulai, jam_selesai]
    );
    if (overlaps.length > 0) {
      return res.status(400).json({
        message: `Perubahan jadwal bentrok dengan sesi lain pada hari ${hari}.`,
      });
    }

    await db.query(
      `UPDATE jadwal_dokter
       SET id_dokter = ?, hari = ?, jam_mulai = ?, jam_selesai = ?, kuota_slot = ?, status_jadwal = ?
       WHERE id_jadwal = ?`,
      [id_dokter, hari, jam_mulai, jam_selesai, Number(kuota_slot) || 20, status_jadwal, idJadwal]
    );

    await logAudit(req, {
      aksi: 'UPDATE_JADWAL_DOKTER',
      modul: 'jadwal_dokter',
      entitas_id: idJadwal,
      detail: { id_dokter, hari, jam_mulai, jam_selesai, status_jadwal },
    });

    res.json({ message: 'Jadwal praktik dokter berhasil diperbarui.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete('/jadwal/:id', verifyToken, verifyRole(['admin']), async (req, res) => {
  try {
    await db.query('DELETE FROM jadwal_dokter WHERE id_jadwal = ?', [req.params.id]);
    await logAudit(req, {
      aksi: 'DELETE_JADWAL_DOKTER',
      modul: 'jadwal_dokter',
      entitas_id: req.params.id,
      detail: 'Jadwal praktik dihapus',
    });
    res.json({ message: 'Jadwal praktik dokter berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
