const express = require('express');
const db = require('../config/db');
const { verifyToken, verifyRole } = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/audit');

const router = express.Router();

router.use(verifyToken);

router.get('/ruangan', async (_req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT r.*,
             COUNT(ri.id_rawat_inap) AS terisi,
             GREATEST(0, (r.kapasitas - COUNT(ri.id_rawat_inap))) AS sisa_bed
      FROM ruangan r
      LEFT JOIN rawat_inap ri ON r.id_ruangan = ri.id_ruangan AND ri.tgl_keluar IS NULL
      GROUP BY r.id_ruangan
      ORDER BY FIELD(r.kelas, 'VIP', 'I', 'II', 'III'), r.nama_ruangan ASC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/', async (req, res) => {
  const { status = '', q = '' } = req.query;
  try {
    const conds = [];
    const params = [];
    if (status === 'aktif') {
      conds.push('ri.tgl_keluar IS NULL');
    } else if (status === 'pulang') {
      conds.push('ri.tgl_keluar IS NOT NULL');
    }
    if (q) {
      conds.push('(p.no_rm LIKE ? OR p.nama_pasien LIKE ? OR r.nama_ruangan LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    const [rows] = await db.query(
      `SELECT ri.*,
              k.id_pasien, k.no_registrasi, k.keluhan,
              p.no_rm, p.nama_pasien, p.jenis_kelamin,
              d.id_dokter, d.nama_dokter,
              r.nama_ruangan, r.kelas, r.tarif_per_hari,
              GREATEST(1, DATEDIFF(COALESCE(ri.tgl_keluar, CURDATE()), ri.tgl_masuk)) AS durasi_hari,
              (GREATEST(1, DATEDIFF(COALESCE(ri.tgl_keluar, CURDATE()), ri.tgl_masuk)) * r.tarif_per_hari) AS total_biaya_kamar
       FROM rawat_inap ri
       JOIN kunjungan k ON ri.id_kunjungan = k.id_kunjungan
       JOIN pasien p ON k.id_pasien = p.id_pasien
       JOIN dokter d ON k.id_dokter = d.id_dokter
       JOIN ruangan r ON ri.id_ruangan = r.id_ruangan
       ${whereSql}
       ORDER BY (ri.tgl_keluar IS NULL) DESC, ri.id_rawat_inap DESC`,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/', verifyRole(['admin', 'dokter', 'perawat']), async (req, res) => {
  const { id_kunjungan, id_ruangan, tgl_masuk, catatan_perawatan = '' } = req.body || {};
  if (!id_kunjungan || !id_ruangan || !tgl_masuk) {
    return res.status(400).json({ message: 'Kunjungan pasien, ruangan, dan tanggal masuk wajib diisi.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Validate visit & patient
    const [visitRows] = await conn.query(
      `SELECT k.id_kunjungan, k.id_pasien, k.status, p.nama_pasien, p.no_rm
       FROM kunjungan k
       JOIN pasien p ON k.id_pasien = p.id_pasien
       WHERE k.id_kunjungan = ?
       FOR UPDATE`,
      [id_kunjungan]
    );
    if (visitRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Data kunjungan tidak ditemukan.' });
    }
    if (visitRows[0].status === 'Batal') {
      await conn.rollback();
      return res.status(400).json({ message: 'Tidak dapat melakukan admisi pada kunjungan yang telah dibatalkan.' });
    }

    // 2. Prevent duplicate active admission for the same patient or same visit
    const [dupAdmission] = await conn.query(
      `SELECT ri.id_rawat_inap, r.nama_ruangan
       FROM rawat_inap ri
       JOIN kunjungan k ON ri.id_kunjungan = k.id_kunjungan
       JOIN ruangan r ON ri.id_ruangan = r.id_ruangan
       WHERE (k.id_pasien = ? OR ri.id_kunjungan = ?) AND ri.tgl_keluar IS NULL
       LIMIT 1`,
      [visitRows[0].id_pasien, id_kunjungan]
    );
    if (dupAdmission.length > 0) {
      await conn.rollback();
      return res.status(400).json({
        message: `Pasien ${visitRows[0].nama_pasien} masih terdaftar aktif di ruang ${dupAdmission[0].nama_ruangan}!`,
      });
    }

    // 3. Lock room & check availability and capacity
    const [roomRows] = await conn.query(
      'SELECT * FROM ruangan WHERE id_ruangan = ? FOR UPDATE',
      [id_ruangan]
    );
    if (roomRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Ruangan rawat inap tidak ditemukan.' });
    }
    const room = roomRows[0];
    if (room.status_ruangan && room.status_ruangan !== 'Tersedia') {
      await conn.rollback();
      return res.status(400).json({ message: `Ruangan ${room.nama_ruangan} sedang tidak tersedia (${room.status_ruangan}).` });
    }

    const [[{ occupied }]] = await conn.query(
      'SELECT COUNT(*) AS occupied FROM rawat_inap WHERE id_ruangan = ? AND tgl_keluar IS NULL',
      [id_ruangan]
    );
    if (Number(occupied) >= Number(room.kapasitas)) {
      await conn.rollback();
      return res.status(400).json({
        message: `Kapasitas penuh: Ruangan ${room.nama_ruangan} (Kelas ${room.kelas}) sudah terisi ${occupied}/${room.kapasitas} bed!`,
      });
    }

    const [insRes] = await conn.query(
      `INSERT INTO rawat_inap (id_kunjungan, id_ruangan, tgl_masuk, catatan_perawatan, status_rawat)
       VALUES (?, ?, ?, ?, 'Dirawat')`,
      [id_kunjungan, id_ruangan, tgl_masuk, catatan_perawatan || null]
    );

    await conn.query(
      `UPDATE kunjungan SET jenis_kunjungan = 'Rawat Inap' WHERE id_kunjungan = ?`,
      [id_kunjungan]
    );

    await conn.commit();

    await logAudit(req, {
      aksi: 'CHECKIN_RAWAT_INAP',
      modul: 'rawat_inap',
      entitas_id: insRes.insertId,
      detail: { pasien: visitRows[0].nama_pasien, ruangan: room.nama_ruangan, tgl_masuk },
    });

    res.status(201).json({
      id_rawat_inap: insRes.insertId,
      message: `Pasien ${visitRows[0].nama_pasien} berhasil check-in ke kamar ${room.nama_ruangan} (Kelas ${room.kelas}).`,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

router.patch('/:id/checkout', verifyRole(['admin', 'dokter', 'perawat', 'kasir']), async (req, res) => {
  const idRawatInap = Number(req.params.id);
  const { tgl_keluar, status_rawat = 'Pulang', catatan_perawatan } = req.body || {};
  const checkoutDate = tgl_keluar || new Date().toISOString().slice(0, 10);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT ri.*, r.nama_ruangan, r.tarif_per_hari, p.nama_pasien
       FROM rawat_inap ri
       JOIN ruangan r ON ri.id_ruangan = r.id_ruangan
       JOIN kunjungan k ON ri.id_kunjungan = k.id_kunjungan
       JOIN pasien p ON k.id_pasien = p.id_pasien
       WHERE ri.id_rawat_inap = ?
       FOR UPDATE`,
      [idRawatInap]
    );

    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Data admisi rawat inap tidak ditemukan.' });
    }
    if (rows[0].tgl_keluar) {
      await conn.rollback();
      return res.status(400).json({ message: 'Pasien sudah checkout sebelumnya.' });
    }
    if (String(checkoutDate) < String(rows[0].tgl_masuk).slice(0, 10)) {
      await conn.rollback();
      return res.status(400).json({
        message: `Tanggal checkout (${checkoutDate}) tidak boleh lebih awal dari tanggal masuk (${rows[0].tgl_masuk}).`,
      });
    }

    await conn.query(
      `UPDATE rawat_inap
       SET tgl_keluar = ?,
           status_rawat = ?,
           catatan_perawatan = COALESCE(?, catatan_perawatan)
       WHERE id_rawat_inap = ?`,
      [checkoutDate, ['Pulang', 'Dirujuk'].includes(status_rawat) ? status_rawat : 'Pulang', catatan_perawatan || null, idRawatInap]
    );

    const [[calc]] = await conn.query(
      `SELECT GREATEST(1, DATEDIFF(?, ?)) AS hari`,
      [checkoutDate, rows[0].tgl_masuk]
    );
    const durasiHari = Number(calc.hari || 1);
    const totalBiayaKamar = durasiHari * Number(rows[0].tarif_per_hari || 0);

    await conn.commit();

    await logAudit(req, {
      aksi: 'CHECKOUT_RAWAT_INAP',
      modul: 'rawat_inap',
      entitas_id: idRawatInap,
      detail: { pasien: rows[0].nama_pasien, ruangan: rows[0].nama_ruangan, durasiHari, totalBiayaKamar },
    });

    res.json({
      durasi_hari: durasiHari,
      total_biaya_kamar: totalBiayaKamar,
      message: `Pasien berhasil checkout (${durasiHari} hari • Biaya kamar Rp ${totalBiayaKamar.toLocaleString('id-ID')}).`,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

module.exports = router;
