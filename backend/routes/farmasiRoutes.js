const express = require('express');
const db = require('../config/db');
const { verifyToken, verifyRole } = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/audit');

const router = express.Router();

router.use(verifyToken);

router.get('/obat', async (req, res) => {
  const { q = '', kategori = '', kritis = '' } = req.query;
  try {
    const conds = ['(nama_obat LIKE ? OR COALESCE(kode_obat, "") LIKE ? OR kategori LIKE ?)'];
    const params = [`%${q}%`, `%${q}%`, `%${q}%`];
    if (kategori) {
      conds.push('kategori = ?');
      params.push(kategori);
    }
    if (kritis === '1') {
      conds.push('stok <= stok_minimum');
    }

    const [rows] = await db.query(
      `SELECT o.*,
              (o.stok <= o.stok_minimum) AS is_low_stock,
              (o.tgl_kadaluarsa IS NOT NULL AND o.tgl_kadaluarsa <= DATE_ADD(CURDATE(), INTERVAL 90 DAY)) AS is_expiring_soon,
              (o.tgl_kadaluarsa IS NOT NULL AND o.tgl_kadaluarsa < CURDATE()) AS is_expired
       FROM obat o
       WHERE ${conds.join(' AND ')}
       ORDER BY o.nama_obat ASC`,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/obat', verifyRole(['admin', 'apoteker']), async (req, res) => {
  const {
    kode_obat,
    nama_obat,
    kategori = 'Obat Umum',
    satuan = 'strip',
    harga_beli = 0,
    harga,
    stok = 0,
    stok_minimum = 20,
    tgl_kadaluarsa = null,
  } = req.body || {};

  if (!nama_obat || String(nama_obat).trim().length < 2) {
    return res.status(400).json({ message: 'Nama obat wajib diisi.' });
  }
  if (harga === undefined || Number(harga) <= 0) {
    return res.status(400).json({ message: 'Harga jual obat harus lebih dari 0.' });
  }
  if (Number(stok) < 0 || Number(harga_beli) < 0 || Number(stok_minimum) < 0) {
    return res.status(400).json({ message: 'Stok dan harga tidak boleh negatif.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [insRes] = await conn.query(
      `INSERT INTO obat (kode_obat, nama_obat, kategori, satuan, harga_beli, harga, stok, stok_minimum, tgl_kadaluarsa)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        kode_obat && String(kode_obat).trim() !== '' ? String(kode_obat).trim().toUpperCase() : null,
        String(nama_obat).trim(),
        kategori || 'Obat Umum',
        satuan || 'strip',
        Number(harga_beli) || 0,
        Number(harga),
        Number(stok) || 0,
        Number(stok_minimum) || 20,
        tgl_kadaluarsa || null,
      ]
    );

    const idObat = insRes.insertId;
    const finalKode =
      kode_obat && String(kode_obat).trim() !== ''
        ? String(kode_obat).trim().toUpperCase()
        : `OBT-${String(idObat).padStart(4, '0')}`;

    await conn.query('UPDATE obat SET kode_obat = ? WHERE id_obat = ?', [finalKode, idObat]);

    if (Number(stok) > 0) {
      await conn.query(
        `INSERT INTO mutasi_stok (id_obat, jenis_mutasi, jumlah, stok_sebelum, stok_sesudah, referensi, keterangan, id_user)
         VALUES (?, 'MASUK', ?, 0, ?, ?, 'Saldo awal master obat baru', ?)`,
        [idObat, Number(stok), Number(stok), finalKode, req.user.id_user]
      );
    }

    await conn.commit();

    await logAudit(req, {
      aksi: 'CREATE_OBAT',
      modul: 'farmasi',
      entitas_id: idObat,
      detail: { kode_obat: finalKode, nama_obat, stok },
    });

    res.status(201).json({ id_obat: idObat, kode_obat: finalKode, message: `Master obat ${nama_obat} (${finalKode}) berhasil ditambahkan.` });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Kode obat sudah digunakan!' });
    }
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

router.put('/obat/:id', verifyRole(['admin', 'apoteker']), async (req, res) => {
  const idObat = Number(req.params.id);
  const {
    kode_obat,
    nama_obat,
    kategori = 'Obat Umum',
    satuan = 'strip',
    harga_beli = 0,
    harga,
    stok_minimum = 20,
    tgl_kadaluarsa = null,
  } = req.body || {};

  if (!nama_obat || Number(harga) <= 0) {
    return res.status(400).json({ message: 'Nama obat dan harga jual yang valid wajib diisi.' });
  }

  try {
    await db.query(
      `UPDATE obat
       SET kode_obat = COALESCE(?, kode_obat),
           nama_obat = ?,
           kategori = ?,
           satuan = ?,
           harga_beli = ?,
           harga = ?,
           stok_minimum = ?,
           tgl_kadaluarsa = ?
       WHERE id_obat = ?`,
      [
        kode_obat ? String(kode_obat).trim().toUpperCase() : null,
        String(nama_obat).trim(),
        kategori,
        satuan,
        Number(harga_beli) || 0,
        Number(harga),
        Number(stok_minimum) || 0,
        tgl_kadaluarsa || null,
        idObat,
      ]
    );

    await logAudit(req, {
      aksi: 'UPDATE_OBAT',
      modul: 'farmasi',
      entitas_id: idObat,
      detail: { nama_obat, harga },
    });

    res.json({ message: 'Data master obat berhasil diperbarui.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Kode obat sudah terdaftar pada item lain.' });
    }
    res.status(500).json({ message: err.message });
  }
});

router.post('/obat/:id/penyesuaian', verifyRole(['admin', 'apoteker']), async (req, res) => {
  const idObat = Number(req.params.id);
  const { jenis_mutasi = 'MASUK', jumlah, keterangan = '' } = req.body || {};

  if (!['MASUK', 'PENYESUAIAN'].includes(jenis_mutasi)) {
    return res.status(400).json({ message: 'Jenis mutasi harus MASUK atau PENYESUAIAN.' });
  }
  const qty = Number(jumlah);
  if (!Number.isInteger(qty) || qty === 0) {
    return res.status(400).json({ message: 'Jumlah perubahan stok harus berupa bilangan bulat bukan nol.' });
  }
  if (jenis_mutasi === 'MASUK' && qty < 0) {
    return res.status(400).json({ message: 'Penerimaan stok masuk harus bernilai positif.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query('SELECT id_obat, kode_obat, nama_obat, stok FROM obat WHERE id_obat = ? FOR UPDATE', [
      idObat,
    ]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Data obat tidak ditemukan.' });
    }

    const stokSebelum = Number(rows[0].stok);
    const stokSesudah = stokSebelum + qty;
    if (stokSesudah < 0) {
      await conn.rollback();
      return res.status(400).json({
        message: `Penyesuaian ditolak: Stok tidak boleh negatif (stok saat ini: ${stokSebelum}).`,
      });
    }

    await conn.query('UPDATE obat SET stok = ? WHERE id_obat = ?', [stokSesudah, idObat]);
    await conn.query(
      `INSERT INTO mutasi_stok (id_obat, jenis_mutasi, jumlah, stok_sebelum, stok_sesudah, referensi, keterangan, id_user)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        idObat,
        jenis_mutasi,
        Math.abs(qty),
        stokSebelum,
        stokSesudah,
        jenis_mutasi === 'MASUK' ? 'RESTOCK' : 'OPNAME',
        keterangan || (jenis_mutasi === 'MASUK' ? 'Penerimaan stok farmasi' : 'Penyesuaian stok opname'),
        req.user.id_user,
      ]
    );

    await conn.commit();

    await logAudit(req, {
      aksi: 'ADJUST_STOK_OBAT',
      modul: 'farmasi',
      entitas_id: idObat,
      detail: { nama_obat: rows[0].nama_obat, stokSebelum, stokSesudah, jenis_mutasi },
    });

    res.json({
      stok_sebelum: stokSebelum,
      stok_sesudah: stokSesudah,
      message: `Stok ${rows[0].nama_obat} diperbarui (${stokSebelum} → ${stokSesudah}).`,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

router.get('/mutasi', async (req, res) => {
  const { id_obat = '', jenis_mutasi = '', start_date = '', end_date = '' } = req.query;
  try {
    const conds = [];
    const params = [];
    if (id_obat) {
      conds.push('m.id_obat = ?');
      params.push(id_obat);
    }
    if (jenis_mutasi) {
      conds.push('m.jenis_mutasi = ?');
      params.push(jenis_mutasi);
    }
    if (start_date) {
      conds.push('DATE(m.created_at) >= ?');
      params.push(start_date);
    }
    if (end_date) {
      conds.push('DATE(m.created_at) <= ?');
      params.push(end_date);
    }
    const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await db.query(
      `SELECT m.*, o.kode_obat, o.nama_obat, o.satuan, u.nama_lengkap AS petugas
       FROM mutasi_stok m
       JOIN obat o ON m.id_obat = o.id_obat
       LEFT JOIN users u ON m.id_user = u.id_user
       ${whereSql}
       ORDER BY m.id_mutasi DESC
       LIMIT 200`,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/resep', async (_req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT r.id_resep, r.no_resep, r.id_kunjungan, r.tgl_resep, r.status_resep, r.catatan_resep,
             k.no_registrasi,
             p.id_pasien, p.no_rm, p.nama_pasien,
             d.id_dokter, d.nama_dokter,
             COUNT(dr.id_detail) AS jumlah_item,
             COALESCE(SUM(dr.jumlah * o.harga), 0) AS total_harga_obat
      FROM resep r
      JOIN kunjungan k ON r.id_kunjungan = k.id_kunjungan
      JOIN pasien p ON k.id_pasien = p.id_pasien
      JOIN dokter d ON k.id_dokter = d.id_dokter
      LEFT JOIN detail_resep dr ON r.id_resep = dr.id_resep
      LEFT JOIN obat o ON dr.id_obat = o.id_obat
      GROUP BY r.id_resep
      ORDER BY r.id_resep DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/resep/:id_resep/detail', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT dr.*, o.kode_obat, o.nama_obat, o.satuan, o.harga, (dr.jumlah * o.harga) AS subtotal
       FROM detail_resep dr
       JOIN obat o ON dr.id_obat = o.id_obat
       WHERE dr.id_resep = ?`,
      [req.params.id_resep]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/resep', verifyRole(['admin', 'dokter', 'apoteker']), async (req, res) => {
  const { id_kunjungan, catatan_resep = '', status_resep = 'Menunggu', items = [] } = req.body || {};
  if (!id_kunjungan) {
    return res.status(400).json({ message: 'Kunjungan pasien wajib dipilih untuk membuat resep.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [visits] = await conn.query('SELECT id_kunjungan, status FROM kunjungan WHERE id_kunjungan = ?', [
      id_kunjungan,
    ]);
    if (visits.length === 0 || visits[0].status === 'Batal') {
      await conn.rollback();
      return res.status(400).json({ message: 'Kunjungan pasien tidak valid atau telah dibatalkan.' });
    }

    const [result] = await conn.query(
      `INSERT INTO resep (id_kunjungan, status_resep, catatan_resep, id_apoteker)
       VALUES (?, ?, ?, ?)`,
      [
        id_kunjungan,
        ['Menunggu', 'Diproses', 'Diserahkan'].includes(status_resep) ? status_resep : 'Menunggu',
        catatan_resep || null,
        req.user.role === 'apoteker' ? req.user.id_user : null,
      ]
    );
    const idResep = result.insertId;
    const compactDate = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const noResep = `RSP-${compactDate}-${String(idResep).padStart(4, '0')}`;
    await conn.query('UPDATE resep SET no_resep = ? WHERE id_resep = ?', [noResep, idResep]);

    if (Array.isArray(items)) {
      for (const it of items) {
        if (it.id_obat && Number(it.jumlah) > 0) {
          await conn.query(
            `INSERT INTO detail_resep (id_resep, id_obat, jumlah, dosis, aturan_pakai)
             VALUES (?, ?, ?, ?, ?)`,
            [idResep, it.id_obat, Number(it.jumlah), it.dosis || null, it.aturan_pakai || '3 x 1 sesudah makan']
          );
        }
      }
    }

    await conn.commit();

    await logAudit(req, {
      aksi: 'CREATE_RESEP',
      modul: 'farmasi',
      entitas_id: idResep,
      detail: { no_resep: noResep, id_kunjungan },
    });

    res.status(201).json({
      id_resep: idResep,
      no_resep: noResep,
      message: `Resep ${noResep} berhasil dibuat.`,
    });
  } catch (err) {
    await conn.rollback();
    if (err.sqlState === '45000') {
      return res.status(400).json({ message: err.sqlMessage });
    }
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

// Trigger trg_kurangi_stok otomatis dieksekusi oleh MySQL dan mencatat mutasi_stok
router.post('/resep/detail', verifyRole(['admin', 'dokter', 'apoteker']), async (req, res) => {
  const { id_resep, id_obat, jumlah, dosis = '', aturan_pakai } = req.body || {};
  if (!id_resep || !id_obat || !jumlah || Number(jumlah) <= 0) {
    return res.status(400).json({ message: 'Resep, obat, dan jumlah (> 0) wajib diisi.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [resepRows] = await conn.query('SELECT id_resep, status_resep FROM resep WHERE id_resep = ? FOR UPDATE', [
      id_resep,
    ]);
    if (resepRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Header resep tidak ditemukan.' });
    }
    if (resepRows[0].status_resep === 'Batal') {
      await conn.rollback();
      return res.status(400).json({ message: 'Tidak dapat menambahkan obat ke resep yang telah dibatalkan.' });
    }

    const [obatRows] = await conn.query('SELECT nama_obat, tgl_kadaluarsa FROM obat WHERE id_obat = ?', [id_obat]);
    if (obatRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Obat tidak ditemukan.' });
    }
    if (obatRows[0].tgl_kadaluarsa && String(obatRows[0].tgl_kadaluarsa) < new Date().toISOString().slice(0, 10)) {
      await conn.rollback();
      return res.status(400).json({
        message: `Peringatan Keamanan: Obat ${obatRows[0].nama_obat} telah melewati tanggal kadaluarsa (${obatRows[0].tgl_kadaluarsa})!`,
      });
    }

    // Prevent accidental duplicate medicine entry on same prescription unless explicitly adding another line: merge or warn
    const [dupItem] = await conn.query(
      'SELECT id_detail FROM detail_resep WHERE id_resep = ? AND id_obat = ?',
      [id_resep, id_obat]
    );
    if (dupItem.length > 0) {
      await conn.rollback();
      return res.status(400).json({
        message: `Obat ${obatRows[0].nama_obat} sudah tercatat dalam resep ini. Hapus item sebelumnya jika ingin mengubah kuantitas.`,
      });
    }

    const [ins] = await conn.query(
      'INSERT INTO detail_resep (id_resep, id_obat, jumlah, dosis, aturan_pakai) VALUES (?, ?, ?, ?, ?)',
      [id_resep, id_obat, Number(jumlah), dosis || null, aturan_pakai || '3 x 1 sesudah makan']
    );

    await conn.commit();

    await logAudit(req, {
      aksi: 'DISPENSE_RESEP_ITEM',
      modul: 'farmasi',
      entitas_id: ins.insertId,
      detail: { id_resep, id_obat, jumlah },
    });

    res.status(201).json({
      id_detail: ins.insertId,
      message: 'Obat ditambahkan ke resep & stok otomatis dikurangi serta tercatat di kartu mutasi stok.',
    });
  } catch (err) {
    await conn.rollback();
    if (err.sqlState === '45000') {
      return res.status(400).json({ message: err.sqlMessage });
    }
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

router.patch('/resep/:id_resep/status', verifyRole(['admin', 'apoteker']), async (req, res) => {
  const idResep = Number(req.params.id_resep);
  const { status_resep } = req.body || {};
  if (!['Menunggu', 'Diproses', 'Diserahkan', 'Batal'].includes(status_resep)) {
    return res.status(400).json({ message: 'Status resep tidak valid.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [resepRows] = await conn.query('SELECT * FROM resep WHERE id_resep = ? FOR UPDATE', [idResep]);
    if (resepRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Resep tidak ditemukan.' });
    }

    if (status_resep === 'Batal' && resepRows[0].status_resep !== 'Batal') {
      // Deleting detail_resep triggers trg_kembalikan_stok automatically for every item!
      await conn.query('DELETE FROM detail_resep WHERE id_resep = ?', [idResep]);
    }

    await conn.query(
      'UPDATE resep SET status_resep = ?, id_apoteker = COALESCE(id_apoteker, ?) WHERE id_resep = ?',
      [status_resep, req.user.id_user, idResep]
    );

    await conn.commit();

    await logAudit(req, {
      aksi: 'UPDATE_STATUS_RESEP',
      modul: 'farmasi',
      entitas_id: idResep,
      detail: { status_resep },
    });

    res.json({
      message:
        status_resep === 'Batal'
          ? 'Resep dibatalkan dan seluruh stok obat telah dikembalikan ke inventori.'
          : `Status penyerahan resep diperbarui menjadi ${status_resep}.`,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

// Trigger trg_kembalikan_stok otomatis dieksekusi oleh MySQL
router.delete('/resep/detail/:id_detail', verifyRole(['admin', 'apoteker']), async (req, res) => {
  try {
    await db.query('DELETE FROM detail_resep WHERE id_detail = ?', [req.params.id_detail]);
    await logAudit(req, {
      aksi: 'CANCEL_RESEP_ITEM',
      modul: 'farmasi',
      entitas_id: req.params.id_detail,
      detail: 'Item resep dibatalkan & stok dikembalikan',
    });
    res.json({ message: 'Item resep dibatalkan & stok otomatis dikembalikan ke inventori.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
