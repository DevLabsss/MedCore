const express = require('express');
const db = require('../config/db');
const { verifyToken, verifyRole } = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/audit');

const router = express.Router();

router.use(verifyToken);

router.get('/eligible-visits', verifyRole(['admin', 'dokter', 'perawat']), async (_req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT k.id_kunjungan, k.no_registrasi, k.no_antrian, k.tgl_kunjungan, k.jenis_kunjungan,
             k.keluhan, k.status,
             p.id_pasien, p.no_rm, p.nik, p.nama_pasien, p.tgl_lahir, p.jenis_kelamin, p.gol_darah, p.alergi,
             d.id_dokter, d.nama_dokter, d.spesialisasi,
             pl.id_poli, pl.nama_poli
      FROM kunjungan k
      JOIN pasien p ON k.id_pasien = p.id_pasien
      JOIN dokter d ON k.id_dokter = d.id_dokter
      JOIN poliklinik pl ON k.id_poli = pl.id_poli
      LEFT JOIN rekam_medis rm ON k.id_kunjungan = rm.id_kunjungan
      WHERE rm.id_rekam IS NULL AND k.status != 'Batal'
      ORDER BY k.tgl_kunjungan DESC, k.id_kunjungan DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/', verifyRole(['admin', 'dokter', 'perawat']), async (req, res) => {
  const { q = '', id_pasien = '', id_dokter = '' } = req.query;
  try {
    const conds = [];
    const params = [];

    if (q) {
      conds.push('(p.no_rm LIKE ? OR p.nama_pasien LIKE ? OR rm.diagnosa LIKE ? OR d.nama_dokter LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (id_pasien) {
      conds.push('p.id_pasien = ?');
      params.push(id_pasien);
    }
    if (id_dokter) {
      conds.push('d.id_dokter = ?');
      params.push(id_dokter);
    }

    const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await db.query(
      `SELECT rm.*,
              p.id_pasien, p.no_rm, p.nama_pasien, p.jenis_kelamin, p.gol_darah, p.alergi,
              d.id_dokter, d.nama_dokter, d.spesialisasi,
              pl.nama_poli,
              k.no_registrasi, k.tgl_kunjungan, k.jenis_kunjungan, k.keluhan,
              (SELECT COUNT(*) FROM riwayat_rekam_medis rrm WHERE rrm.id_rekam = rm.id_rekam) AS jumlah_revisi
       FROM rekam_medis rm
       JOIN kunjungan k ON rm.id_kunjungan = k.id_kunjungan
       JOIN pasien p ON k.id_pasien = p.id_pasien
       JOIN dokter d ON k.id_dokter = d.id_dokter
       JOIN poliklinik pl ON k.id_poli = pl.id_poli
       ${whereSql}
       ORDER BY rm.id_rekam DESC`,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/:id_rekam/riwayat', verifyRole(['admin', 'dokter']), async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT rrm.*, u.nama_lengkap AS nama_pengubah, u.role AS role_pengubah
       FROM riwayat_rekam_medis rrm
       LEFT JOIN users u ON rrm.diubah_oleh = u.id_user
       WHERE rrm.id_rekam = ?
       ORDER BY rrm.created_at DESC`,
      [req.params.id_rekam]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/', verifyRole(['admin', 'dokter']), async (req, res) => {
  const {
    id_kunjungan,
    diagnosa,
    tindakan = '',
    catatan = '',
    tekanan_darah = null,
    suhu_tubuh = null,
    berat_badan = null,
    biaya_tindakan = 0,
    resep_items = [],
  } = req.body || {};

  if (!id_kunjungan) {
    return res.status(400).json({ message: 'Kunjungan pasien wajib dipilih.' });
  }
  if (!diagnosa || String(diagnosa).trim().length < 3) {
    return res.status(400).json({ message: 'Diagnosa klinis wajib diisi secara jelas (minimal 3 karakter).' });
  }
  if (Number(biaya_tindakan) < 0) {
    return res.status(400).json({ message: 'Biaya tindakan medis tidak boleh bernilai negatif.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [visitRows] = await conn.query(
      'SELECT id_kunjungan, id_dokter, status FROM kunjungan WHERE id_kunjungan = ? FOR UPDATE',
      [id_kunjungan]
    );
    if (visitRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Kunjungan tidak ditemukan.' });
    }
    if (visitRows[0].status === 'Batal') {
      await conn.rollback();
      return res.status(400).json({ message: 'Tidak dapat membuat rekam medis untuk kunjungan yang telah dibatalkan.' });
    }

    const [dupRm] = await conn.query('SELECT id_rekam FROM rekam_medis WHERE id_kunjungan = ?', [id_kunjungan]);
    if (dupRm.length > 0) {
      await conn.rollback();
      return res.status(400).json({ message: 'Kunjungan ini sudah memiliki rekam medis!' });
    }

    const [rmRes] = await conn.query(
      `INSERT INTO rekam_medis
        (id_kunjungan, diagnosa, tindakan, catatan, tekanan_darah, suhu_tubuh, berat_badan, biaya_tindakan, id_dokter_pemeriksa, is_locked)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        id_kunjungan,
        String(diagnosa).trim(),
        tindakan || null,
        catatan || null,
        tekanan_darah || null,
        suhu_tubuh !== '' && suhu_tubuh !== null ? Number(suhu_tubuh) : null,
        berat_badan !== '' && berat_badan !== null ? Number(berat_badan) : null,
        Number(biaya_tindakan) || 0,
        visitRows[0].id_dokter,
      ]
    );

    let createdResepId = null;
    if (Array.isArray(resep_items) && resep_items.length > 0) {
      const validItems = resep_items.filter((it) => it.id_obat && Number(it.jumlah) > 0);
      if (validItems.length > 0) {
        const [rspRes] = await conn.query(
          `INSERT INTO resep (id_kunjungan, status_resep, catatan_resep) VALUES (?, 'Menunggu', ?)`,
          [id_kunjungan, `Resep pemeriksaan klinis kunjungan #${id_kunjungan}`]
        );
        createdResepId = rspRes.insertId;
        const compactDate = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const noResep = `RSP-${compactDate}-${String(createdResepId).padStart(4, '0')}`;
        await conn.query('UPDATE resep SET no_resep = ? WHERE id_resep = ?', [noResep, createdResepId]);

        for (const item of validItems) {
          await conn.query(
            `INSERT INTO detail_resep (id_resep, id_obat, jumlah, dosis, aturan_pakai)
             VALUES (?, ?, ?, ?, ?)`,
            [
              createdResepId,
              item.id_obat,
              Number(item.jumlah),
              item.dosis || null,
              item.aturan_pakai || 'Sesuai petunjuk dokter',
            ]
          );
        }
      }
    }

    await conn.query(
      `UPDATE kunjungan SET status = 'Selesai', waktu_selesai = COALESCE(waktu_selesai, NOW()) WHERE id_kunjungan = ?`,
      [id_kunjungan]
    );

    await conn.commit();

    await logAudit(req, {
      aksi: 'CREATE_REKAM_MEDIS',
      modul: 'rekam_medis',
      entitas_id: rmRes.insertId,
      detail: { id_kunjungan, id_resep: createdResepId },
    });

    res.status(201).json({
      id_rekam: rmRes.insertId,
      id_resep: createdResepId,
      message: createdResepId
        ? 'Rekam medis & resep obat berhasil disimpan. Status kunjungan diperbarui menjadi Selesai.'
        : 'Rekam medis berhasil disimpan & status kunjungan diperbarui menjadi Selesai.',
    });
  } catch (err) {
    await conn.rollback();
    if (err.sqlState === '45000') {
      return res.status(400).json({ message: err.sqlMessage });
    }
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Kunjungan ini sudah memiliki rekam medis!' });
    }
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

router.put('/:id_rekam', verifyRole(['admin', 'dokter']), async (req, res) => {
  const idRekam = Number(req.params.id_rekam);
  const {
    diagnosa,
    tindakan = '',
    catatan = '',
    tekanan_darah = null,
    suhu_tubuh = null,
    berat_badan = null,
    biaya_tindakan = 0,
    alasan_perubahan = '',
  } = req.body || {};

  if (!diagnosa || String(diagnosa).trim().length < 3) {
    return res.status(400).json({ message: 'Diagnosa klinis wajib diisi.' });
  }
  if (!alasan_perubahan || String(alasan_perubahan).trim().length < 5) {
    return res.status(400).json({
      message: 'Rekam medis terkunci: cantumkan alasan adendum/revisi klinis (minimal 5 karakter) untuk jejak audit.',
    });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [existing] = await conn.query('SELECT * FROM rekam_medis WHERE id_rekam = ? FOR UPDATE', [idRekam]);
    if (existing.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Rekam medis tidak ditemukan.' });
    }

    const oldRec = existing[0];
    await conn.query(
      `INSERT INTO riwayat_rekam_medis
        (id_rekam, diagnosa_lama, tindakan_lama, catatan_lama, alasan_perubahan, diubah_oleh)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        idRekam,
        oldRec.diagnosa,
        oldRec.tindakan,
        oldRec.catatan,
        String(alasan_perubahan).trim(),
        req.user.id_user,
      ]
    );

    await conn.query(
      `UPDATE rekam_medis
       SET diagnosa = ?, tindakan = ?, catatan = ?, tekanan_darah = ?, suhu_tubuh = ?, berat_badan = ?, biaya_tindakan = ?
       WHERE id_rekam = ?`,
      [
        String(diagnosa).trim(),
        tindakan || null,
        catatan || null,
        tekanan_darah || null,
        suhu_tubuh !== '' && suhu_tubuh !== null ? Number(suhu_tubuh) : null,
        berat_badan !== '' && berat_badan !== null ? Number(berat_badan) : null,
        Number(biaya_tindakan) || 0,
        idRekam,
      ]
    );

    await conn.commit();

    await logAudit(req, {
      aksi: 'AMEND_REKAM_MEDIS',
      modul: 'rekam_medis',
      entitas_id: idRekam,
      detail: { alasan_perubahan },
    });

    res.json({ message: 'Adendum rekam medis tersimpan dan riwayat perubahan berhasil dicatat.' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

module.exports = router;
