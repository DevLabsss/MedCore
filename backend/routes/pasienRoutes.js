const express = require('express');
const db = require('../config/db');
const { verifyToken, verifyRole } = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/audit');

const router = express.Router();

router.use(verifyToken);

async function generateNextNoRm(conn) {
  const [rows] = await conn.query(`SELECT no_rm FROM pasien`);
  let maxNum = 3000;
  for (const r of rows) {
    const match = String(r.no_rm || '').match(/(\d+)/);
    if (match) {
      const val = parseInt(match[1], 10);
      if (!Number.isNaN(val) && val > maxNum) maxNum = val;
    }
  }
  return `RM-${String(maxNum + 1).padStart(4, '0')}`;
}

router.get('/next-rm', async (_req, res) => {
  try {
    const next_rm = await generateNextNoRm(db);
    res.json({ no_rm: next_rm });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/', async (req, res) => {
  const { q = '', jenis_kelamin = '', gol_darah = '', status_aktif = '', paginate } = req.query;
  try {
    const conds = ['(no_rm LIKE ? OR nik LIKE ? OR nama_pasien LIKE ? OR COALESCE(no_hp, "") LIKE ?)'];
    const params = [`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`];

    if (jenis_kelamin) {
      conds.push('jenis_kelamin = ?');
      params.push(jenis_kelamin);
    }
    if (gol_darah) {
      conds.push('gol_darah = ?');
      params.push(gol_darah);
    }
    if (status_aktif === '0' || status_aktif === '1') {
      conds.push('status_aktif = ?');
      params.push(Number(status_aktif));
    }

    const whereSql = `WHERE ${conds.join(' AND ')}`;

    if (paginate === '1') {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(5, parseInt(req.query.limit, 10) || 15));
      const offset = (page - 1) * limit;

      const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM pasien ${whereSql}`, params);
      const [rows] = await db.query(
        `SELECT * FROM pasien ${whereSql} ORDER BY id_pasien DESC LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      );
      return res.json({ data: rows, total, page, limit });
    }

    const [rows] = await db.query(
      `SELECT * FROM pasien ${whereSql} ORDER BY id_pasien DESC`,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/:id/profile', async (req, res) => {
  const idPasien = Number(req.params.id);
  const canViewClinical = ['admin', 'dokter', 'perawat'].includes(req.user.role);

  try {
    const [pasienRows] = await db.query('SELECT * FROM pasien WHERE id_pasien = ?', [idPasien]);
    if (pasienRows.length === 0) {
      return res.status(404).json({ message: 'Data pasien tidak ditemukan.' });
    }

    const [kunjungan] = await db.query(
      `SELECT k.*, d.nama_dokter, d.spesialisasi, pl.nama_poli, pl.kode_poli
       FROM kunjungan k
       JOIN dokter d ON k.id_dokter = d.id_dokter
       JOIN poliklinik pl ON k.id_poli = pl.id_poli
       WHERE k.id_pasien = ?
       ORDER BY k.tgl_kunjungan DESC, k.id_kunjungan DESC`,
      [idPasien]
    );

    let rekam_medis = [];
    if (canViewClinical) {
      const [rmRows] = await db.query(
        `SELECT rm.*, k.no_registrasi, k.tgl_kunjungan, k.jenis_kunjungan, d.nama_dokter, pl.nama_poli
         FROM rekam_medis rm
         JOIN kunjungan k ON rm.id_kunjungan = k.id_kunjungan
         JOIN dokter d ON k.id_dokter = d.id_dokter
         JOIN poliklinik pl ON k.id_poli = pl.id_poli
         WHERE k.id_pasien = ?
         ORDER BY k.tgl_kunjungan DESC`,
        [idPasien]
      );
      rekam_medis = rmRows;
    }

    const [resepRows] = await db.query(
      `SELECT r.*, k.no_registrasi, d.nama_dokter
       FROM resep r
       JOIN kunjungan k ON r.id_kunjungan = k.id_kunjungan
       JOIN dokter d ON k.id_dokter = d.id_dokter
       WHERE k.id_pasien = ?
       ORDER BY r.tgl_resep DESC`,
      [idPasien]
    );

    for (const rsp of resepRows) {
      const [items] = await db.query(
        `SELECT dr.*, o.kode_obat, o.nama_obat, o.satuan, o.harga
         FROM detail_resep dr
         JOIN obat o ON dr.id_obat = o.id_obat
         WHERE dr.id_resep = ?`,
        [rsp.id_resep]
      );
      rsp.items = items;
    }

    const [rawat_inap] = await db.query(
      `SELECT ri.*, r.nama_ruangan, r.kelas, r.tarif_per_hari, k.no_registrasi, d.nama_dokter,
              GREATEST(1, DATEDIFF(COALESCE(ri.tgl_keluar, CURDATE()), ri.tgl_masuk)) AS durasi_hari
       FROM rawat_inap ri
       JOIN kunjungan k ON ri.id_kunjungan = k.id_kunjungan
       JOIN ruangan r ON ri.id_ruangan = r.id_ruangan
       JOIN dokter d ON k.id_dokter = d.id_dokter
       WHERE k.id_pasien = ?
       ORDER BY ri.id_rawat_inap DESC`,
      [idPasien]
    );

    const [pembayaran] = await db.query(
      `SELECT pb.*, k.no_registrasi, k.tgl_kunjungan, u.nama_lengkap AS nama_kasir
       FROM pembayaran pb
       JOIN kunjungan k ON pb.id_kunjungan = k.id_kunjungan
       LEFT JOIN users u ON pb.id_user = u.id_user
       WHERE k.id_pasien = ?
       ORDER BY pb.id_pembayaran DESC`,
      [idPasien]
    );

    const [dokumen] = await db.query(
      `SELECT doc.*, d.nama_dokter, u.nama_lengkap AS pembuat
       FROM dokumen_rs doc
       LEFT JOIN dokter d ON doc.id_dokter = d.id_dokter
       LEFT JOIN users u ON doc.dibuat_oleh = u.id_user
       WHERE doc.id_pasien = ?
       ORDER BY doc.created_at DESC`,
      [idPasien]
    );

    res.json({
      identitas: pasienRows[0],
      clinical_access: canViewClinical,
      kunjungan,
      rekam_medis,
      resep: resepRows,
      rawat_inap,
      pembayaran,
      dokumen,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

function validatePatientPayload(body) {
  const { nik, nama_pasien, tgl_lahir, jenis_kelamin, gol_darah } = body;
  if (!nik || !/^\d{16}$/.test(String(nik).trim())) {
    return 'NIK wajib terdiri dari tepat 16 digit angka.';
  }
  if (!nama_pasien || String(nama_pasien).trim().length < 2) {
    return 'Nama lengkap pasien wajib diisi (minimal 2 karakter).';
  }
  if (!tgl_lahir || Number.isNaN(Date.parse(tgl_lahir))) {
    return 'Tanggal lahir pasien tidak valid.';
  }
  if (new Date(tgl_lahir) > new Date()) {
    return 'Tanggal lahir tidak boleh di masa depan.';
  }
  if (!['L', 'P'].includes(jenis_kelamin)) {
    return 'Jenis kelamin harus L atau P.';
  }
  if (gol_darah && !['A', 'B', 'AB', 'O', '-'].includes(gol_darah)) {
    return 'Golongan darah tidak valid.';
  }
  return null;
}

router.post('/', verifyRole(['admin', 'perawat', 'kasir']), async (req, res) => {
  const validationError = validatePatientPayload(req.body || {});
  if (validationError) {
    return res.status(400).json({ message: validationError });
  }

  const {
    no_rm,
    nik,
    nama_pasien,
    tgl_lahir,
    jenis_kelamin,
    gol_darah = '-',
    alamat = '',
    no_hp = '',
    alergi = null,
    kontak_darurat = null,
    catatan_pasien = null,
  } = req.body;

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const finalNoRm = no_rm && String(no_rm).trim() !== '' ? String(no_rm).trim().toUpperCase() : await generateNextNoRm(conn);

    const [dup] = await conn.query(
      'SELECT id_pasien, no_rm, nik FROM pasien WHERE nik = ? OR no_rm = ? LIMIT 1',
      [String(nik).trim(), finalNoRm]
    );
    if (dup.length > 0) {
      await conn.rollback();
      const reason = dup[0].nik === String(nik).trim() ? `NIK ${nik}` : `No. RM ${finalNoRm}`;
      return res.status(400).json({ message: `Pendaftaran ditolak: ${reason} sudah terdaftar di sistem!` });
    }

    const [result] = await conn.query(
      `INSERT INTO pasien
        (no_rm, nik, nama_pasien, tgl_lahir, jenis_kelamin, gol_darah, alamat, no_hp, alergi, kontak_darurat, catatan_pasien, status_aktif)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        finalNoRm,
        String(nik).trim(),
        String(nama_pasien).trim(),
        tgl_lahir,
        jenis_kelamin,
        gol_darah || '-',
        alamat,
        no_hp,
        alergi || null,
        kontak_darurat || null,
        catatan_pasien || null,
      ]
    );

    await conn.commit();

    await logAudit(req, {
      aksi: 'REGISTER_PASIEN',
      modul: 'pasien',
      entitas_id: result.insertId,
      detail: { no_rm: finalNoRm, nama_pasien },
    });

    res.status(201).json({
      id_pasien: result.insertId,
      no_rm: finalNoRm,
      message: `Pasien berhasil didaftarkan dengan No. RM ${finalNoRm}`,
    });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'No. RM atau NIK sudah terdaftar di sistem!' });
    }
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

router.put('/:id', verifyRole(['admin', 'perawat', 'kasir']), async (req, res) => {
  const idPasien = Number(req.params.id);
  const validationError = validatePatientPayload(req.body || {});
  if (validationError) {
    return res.status(400).json({ message: validationError });
  }

  const {
    nik,
    nama_pasien,
    tgl_lahir,
    jenis_kelamin,
    gol_darah = '-',
    alamat = '',
    no_hp = '',
    alergi = null,
    kontak_darurat = null,
    catatan_pasien = null,
  } = req.body;

  try {
    const [existing] = await db.query('SELECT id_pasien, no_rm FROM pasien WHERE id_pasien = ?', [idPasien]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Data pasien tidak ditemukan.' });
    }

    const [dupNik] = await db.query(
      'SELECT id_pasien FROM pasien WHERE nik = ? AND id_pasien != ? LIMIT 1',
      [String(nik).trim(), idPasien]
    );
    if (dupNik.length > 0) {
      return res.status(400).json({ message: `NIK ${nik} sudah digunakan oleh pasien lain.` });
    }

    await db.query(
      `UPDATE pasien
       SET nik = ?, nama_pasien = ?, tgl_lahir = ?, jenis_kelamin = ?, gol_darah = ?,
           alamat = ?, no_hp = ?, alergi = ?, kontak_darurat = ?, catatan_pasien = ?
       WHERE id_pasien = ?`,
      [
        String(nik).trim(),
        String(nama_pasien).trim(),
        tgl_lahir,
        jenis_kelamin,
        gol_darah || '-',
        alamat,
        no_hp,
        alergi || null,
        kontak_darurat || null,
        catatan_pasien || null,
        idPasien,
      ]
    );

    await logAudit(req, {
      aksi: 'UPDATE_PASIEN',
      modul: 'pasien',
      entitas_id: idPasien,
      detail: { no_rm: existing[0].no_rm, nama_pasien },
    });

    res.json({ message: 'Informasi pasien berhasil diperbarui.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.patch('/:id/status', verifyRole(['admin']), async (req, res) => {
  const idPasien = Number(req.params.id);
  const { status_aktif } = req.body;
  const flag = Number(status_aktif) === 1 ? 1 : 0;

  try {
    await db.query('UPDATE pasien SET status_aktif = ? WHERE id_pasien = ?', [flag, idPasien]);
    await logAudit(req, {
      aksi: flag ? 'ACTIVATE_PASIEN' : 'DEACTIVATE_PASIEN',
      modul: 'pasien',
      entitas_id: idPasien,
      detail: `status_aktif=${flag}`,
    });
    res.json({
      message: flag ? 'Rekam pasien diaktifkan kembali.' : 'Rekam pasien dinonaktifkan sesuai kebijakan retensi data.',
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete('/:id', verifyRole(['admin']), async (req, res) => {
  const idPasien = Number(req.params.id);
  try {
    await db.query('DELETE FROM pasien WHERE id_pasien = ?', [idPasien]);
    await logAudit(req, {
      aksi: 'DELETE_PASIEN',
      modul: 'pasien',
      entitas_id: idPasien,
      detail: 'Pasien tanpa riwayat klinis dihapus',
    });
    res.json({ message: 'Data pasien berhasil dihapus.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(400).json({
        message: 'Tidak dapat menghapus permanen: Pasien memiliki riwayat medis/kunjungan. Gunakan fitur Nonaktifkan untuk retensi rekam medis.',
      });
    }
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
