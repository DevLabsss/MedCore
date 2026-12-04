const express = require('express');
const db = require('../config/db');
const { verifyToken, verifyRole } = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/audit');

const router = express.Router();

router.use(verifyToken);

const VALID_STATUSES = ['Terdaftar', 'Menunggu', 'Dipanggil', 'Diperiksa', 'Selesai', 'Batal', 'Terlewat'];

router.get('/laporan', async (req, res) => {
  const {
    q = '',
    status = '',
    id_poli = '',
    id_dokter = '',
    jenis_kunjungan = '',
    start_date = '',
    end_date = '',
  } = req.query;

  try {
    const conds = [];
    const params = [];

    if (q) {
      conds.push('(no_rm LIKE ? OR nama_pasien LIKE ? OR COALESCE(no_registrasi, "") LIKE ? OR COALESCE(no_antrian, "") LIKE ? OR nama_dokter LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (status) {
      conds.push('status = ?');
      params.push(status);
    }
    if (id_poli) {
      conds.push('id_poli = ?');
      params.push(id_poli);
    }
    if (id_dokter) {
      conds.push('id_dokter = ?');
      params.push(id_dokter);
    }
    if (jenis_kunjungan) {
      conds.push('jenis_kunjungan = ?');
      params.push(jenis_kunjungan);
    }
    if (start_date) {
      conds.push('DATE(tgl_kunjungan) >= ?');
      params.push(start_date);
    }
    if (end_date) {
      conds.push('DATE(tgl_kunjungan) <= ?');
      params.push(end_date);
    }

    const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await db.query(
      `SELECT * FROM v_laporan_kunjungan ${whereSql} ORDER BY tgl_kunjungan DESC, id_kunjungan DESC`,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/antrian', async (req, res) => {
  const { tanggal, id_poli, id_dokter } = req.query;
  const targetDate = tanggal || new Date().toISOString().slice(0, 10);

  try {
    const conds = ['DATE(k.tgl_kunjungan) = ?'];
    const params = [targetDate];
    if (id_poli) {
      conds.push('k.id_poli = ?');
      params.push(id_poli);
    }
    if (id_dokter) {
      conds.push('k.id_dokter = ?');
      params.push(id_dokter);
    }

    const [rows] = await db.query(
      `SELECT k.*, p.no_rm, p.nama_pasien, p.jenis_kelamin,
              d.nama_dokter, d.spesialisasi,
              pl.nama_poli, pl.kode_poli, pl.lokasi,
              TIMESTAMPDIFF(MINUTE, k.tgl_kunjungan, COALESCE(k.waktu_panggil, NOW())) AS menit_tunggu
       FROM kunjungan k
       JOIN pasien p ON k.id_pasien = p.id_pasien
       JOIN dokter d ON k.id_dokter = d.id_dokter
       JOIN poliklinik pl ON k.id_poli = pl.id_poli
       WHERE ${conds.join(' AND ')}
       ORDER BY k.id_poli ASC, COALESCE(k.urutan_antrian, k.id_kunjungan) ASC`,
      params
    );

    // Compute dynamic queue position & estimated wait time per polyclinic
    const waitingIdxByPoli = {};
    const enriched = rows.map((item) => {
      let estimasi_menit = 0;
      if (['Terdaftar', 'Menunggu'].includes(item.status)) {
        waitingIdxByPoli[item.id_poli] = (waitingIdxByPoli[item.id_poli] || 0) + 1;
        estimasi_menit = (waitingIdxByPoli[item.id_poli] - 1) * 12 + 5;
      }
      return {
        ...item,
        estimasi_menit,
      };
    });

    const [poliSummary] = await db.query(
      `SELECT pl.id_poli, pl.kode_poli, pl.nama_poli, pl.lokasi,
              SUM(CASE WHEN DATE(k.tgl_kunjungan) = ? AND k.status IN ('Terdaftar','Menunggu') THEN 1 ELSE 0 END) AS menunggu,
              SUM(CASE WHEN DATE(k.tgl_kunjungan) = ? AND k.status IN ('Dipanggil','Diperiksa') THEN 1 ELSE 0 END) AS aktif_dilayani,
              SUM(CASE WHEN DATE(k.tgl_kunjungan) = ? AND k.status = 'Selesai' THEN 1 ELSE 0 END) AS selesai,
              (SELECT k2.no_antrian FROM kunjungan k2
               WHERE k2.id_poli = pl.id_poli AND DATE(k2.tgl_kunjungan) = ? AND k2.status IN ('Dipanggil','Diperiksa')
               ORDER BY k2.waktu_panggil DESC, k2.id_kunjungan ASC LIMIT 1) AS antrian_saat_ini
       FROM poliklinik pl
       LEFT JOIN kunjungan k ON pl.id_poli = k.id_poli
       WHERE pl.status_aktif = 1
       GROUP BY pl.id_poli, pl.kode_poli, pl.nama_poli, pl.lokasi
       ORDER BY pl.id_poli ASC`,
      [targetDate, targetDate, targetDate, targetDate]
    );

    res.json({
      tanggal: targetDate,
      poli_summary: poliSummary,
      daftar_antrian: enriched,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/', verifyRole(['admin', 'perawat', 'kasir']), async (req, res) => {
  const {
    id_pasien,
    id_dokter,
    id_poli,
    jenis_kunjungan = 'Rawat Jalan',
    keluhan,
    tgl_kunjungan,
  } = req.body || {};

  if (!id_pasien || !id_dokter || !id_poli) {
    return res.status(400).json({ message: 'Pasien, dokter, dan poliklinik wajib dipilih.' });
  }
  if (!keluhan || String(keluhan).trim().length < 3) {
    return res.status(400).json({ message: 'Keluhan utama pasien wajib diisi (minimal 3 karakter).' });
  }
  if (!['Rawat Jalan', 'Rawat Inap', 'IGD'].includes(jenis_kunjungan)) {
    return res.status(400).json({ message: 'Jenis kunjungan tidak valid.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Verify active patient
    const [pasienRows] = await conn.query(
      'SELECT id_pasien, no_rm, nama_pasien, status_aktif FROM pasien WHERE id_pasien = ?',
      [id_pasien]
    );
    if (pasienRows.length === 0) {
      await conn.rollback();
      return res.status(400).json({ message: 'Pasien tidak ditemukan di dalam sistem.' });
    }
    if (Number(pasienRows[0].status_aktif) === 0) {
      await conn.rollback();
      return res.status(400).json({ message: 'Rekam pasien berstatus nonaktif. Aktifkan terlebih dahulu.' });
    }

    // 2. Verify doctor and polyclinic relationship
    const [dokterRows] = await conn.query(
      `SELECT d.id_dokter, d.nama_dokter, d.id_poli, d.kuota_harian, d.status_aktif,
              p.nama_poli, p.kode_poli
       FROM dokter d
       JOIN poliklinik p ON d.id_poli = p.id_poli
       WHERE d.id_dokter = ?`,
      [id_dokter]
    );
    if (dokterRows.length === 0 || Number(dokterRows[0].status_aktif) === 0) {
      await conn.rollback();
      return res.status(400).json({ message: 'Dokter tidak ditemukan atau sedang tidak aktif.' });
    }
    if (Number(dokterRows[0].id_poli) !== Number(id_poli)) {
      await conn.rollback();
      return res.status(400).json({
        message: `Penugasan tidak valid: ${dokterRows[0].nama_dokter} terdaftar di ${dokterRows[0].nama_poli}, bukan poliklinik yang dipilih.`,
      });
    }

    const visitDateStr = tgl_kunjungan ? String(tgl_kunjungan).slice(0, 10) : new Date().toISOString().slice(0, 10);

    // 3. Prevent duplicate active visit for the same patient on the same date & polyclinic
    const [dupActive] = await conn.query(
      `SELECT id_kunjungan, no_registrasi, no_antrian, status
       FROM kunjungan
       WHERE id_pasien = ? AND id_poli = ? AND DATE(tgl_kunjungan) = ?
         AND status IN ('Terdaftar', 'Menunggu', 'Dipanggil', 'Diperiksa')
       LIMIT 1`,
      [id_pasien, id_poli, visitDateStr]
    );
    if (dupActive.length > 0) {
      await conn.rollback();
      return res.status(400).json({
        message: `Pasien sudah memiliki kunjungan aktif hari ini di ${dokterRows[0].nama_poli} (${dupActive[0].no_antrian} - ${dupActive[0].status}).`,
      });
    }

    // 4. Check daily doctor slot quota (except emergency IGD)
    if (jenis_kunjungan !== 'IGD') {
      const [[{ beban_dokter }]] = await conn.query(
        `SELECT COUNT(*) AS beban_dokter
         FROM kunjungan
         WHERE id_dokter = ? AND DATE(tgl_kunjungan) = ? AND status != 'Batal'`,
        [id_dokter, visitDateStr]
      );
      if (beban_dokter >= Number(dokterRows[0].kuota_harian || 25)) {
        await conn.rollback();
        return res.status(400).json({
          message: `Kuota antrian harian ${dokterRows[0].nama_dokter} (${dokterRows[0].kuota_harian} pasien) telah penuh untuk tanggal tersebut.`,
        });
      }
    }

    // 5. Generate sequential queue number per polyclinic per day (locked inside transaction)
    const [[{ max_urut }]] = await conn.query(
      `SELECT COALESCE(MAX(urutan_antrian), 0) AS max_urut
       FROM kunjungan
       WHERE id_poli = ? AND DATE(tgl_kunjungan) = ?
       FOR UPDATE`,
      [id_poli, visitDateStr]
    );
    const nextUrut = Number(max_urut) + 1;
    const kodePoli = dokterRows[0].kode_poli || `PL${id_poli}`;
    const noAntrian = `${kodePoli}-${String(nextUrut).padStart(3, '0')}`;

    const [insertRes] = await conn.query(
      `INSERT INTO kunjungan
        (id_pasien, id_dokter, id_poli, tgl_kunjungan, jenis_kunjungan, keluhan, status, no_antrian, urutan_antrian)
       VALUES (?, ?, ?, COALESCE(?, NOW()), ?, ?, 'Menunggu', ?, ?)`,
      [
        id_pasien,
        id_dokter,
        id_poli,
        tgl_kunjungan || null,
        jenis_kunjungan,
        String(keluhan).trim(),
        noAntrian,
        nextUrut,
      ]
    );

    const idKunjungan = insertRes.insertId;
    const compactDate = visitDateStr.replace(/-/g, '');
    const noRegistrasi = `REG-${compactDate}-${String(idKunjungan).padStart(4, '0')}`;

    await conn.query('UPDATE kunjungan SET no_registrasi = ? WHERE id_kunjungan = ?', [
      noRegistrasi,
      idKunjungan,
    ]);

    await conn.commit();

    await logAudit(req, {
      aksi: 'REGISTER_KUNJUNGAN',
      modul: 'kunjungan',
      entitas_id: idKunjungan,
      detail: { no_registrasi: noRegistrasi, no_antrian: noAntrian, pasien: pasienRows[0].nama_pasien },
    });

    res.status(201).json({
      id_kunjungan: idKunjungan,
      no_registrasi: noRegistrasi,
      no_antrian: noAntrian,
      message: `Registrasi berhasil (${noRegistrasi}) • Nomor Antrian: ${noAntrian}`,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

router.post('/antrian/panggil-berikutnya', verifyRole(['admin', 'dokter', 'perawat']), async (req, res) => {
  const { id_poli, id_dokter, tanggal } = req.body || {};
  if (!id_poli) {
    return res.status(400).json({ message: 'Poliklinik wajib dipilih untuk memanggil antrian berikutnya.' });
  }
  const targetDate = tanggal || new Date().toISOString().slice(0, 10);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const conds = [
      'k.id_poli = ?',
      'DATE(k.tgl_kunjungan) = ?',
      "k.status IN ('Terdaftar', 'Menunggu')",
    ];
    const params = [id_poli, targetDate];
    if (id_dokter) {
      conds.push('k.id_dokter = ?');
      params.push(id_dokter);
    }

    const [nextRows] = await conn.query(
      `SELECT k.id_kunjungan, k.no_antrian, k.no_registrasi, p.nama_pasien, p.no_rm
       FROM kunjungan k
       JOIN pasien p ON k.id_pasien = p.id_pasien
       WHERE ${conds.join(' AND ')}
       ORDER BY COALESCE(k.urutan_antrian, k.id_kunjungan) ASC
       LIMIT 1
       FOR UPDATE`,
      params
    );

    if (nextRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Tidak ada antrian pasien yang sedang menunggu di poliklinik ini.' });
    }

    const called = nextRows[0];
    await conn.query(
      `UPDATE kunjungan SET status = 'Dipanggil', waktu_panggil = NOW() WHERE id_kunjungan = ?`,
      [called.id_kunjungan]
    );

    await conn.commit();

    await logAudit(req, {
      aksi: 'CALL_NEXT_QUEUE',
      modul: 'antrian',
      entitas_id: called.id_kunjungan,
      detail: { no_antrian: called.no_antrian, nama_pasien: called.nama_pasien },
    });

    res.json({
      called,
      message: `Memanggil antrian ${called.no_antrian} — ${called.nama_pasien} (${called.no_rm})`,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

router.patch('/:id/status', verifyRole(['admin', 'dokter', 'perawat']), async (req, res) => {
  const { status } = req.body || {};
  const idKunjungan = Number(req.params.id);

  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ message: `Status kunjungan '${status}' tidak valid.` });
  }

  try {
    const [rows] = await db.query('SELECT id_kunjungan, status, no_antrian FROM kunjungan WHERE id_kunjungan = ?', [
      idKunjungan,
    ]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Data kunjungan tidak ditemukan.' });
    }

    const currentStatus = rows[0].status;
    if (currentStatus === 'Selesai' && status !== 'Selesai') {
      return res.status(400).json({
        message: 'Kunjungan yang telah Selesai tidak dapat diproses ulang untuk menjaga integritas rekam medis.',
      });
    }
    if (currentStatus === 'Batal' && status !== 'Batal') {
      return res.status(400).json({
        message: 'Kunjungan yang telah Dibatalkan tidak dapat diaktifkan kembali. Buat tiket kunjungan baru.',
      });
    }

    let extraSql = '';
    if (status === 'Dipanggil') extraSql = ', waktu_panggil = COALESCE(waktu_panggil, NOW())';
    if (status === 'Diperiksa') extraSql = ', waktu_periksa = COALESCE(waktu_periksa, NOW())';
    if (status === 'Selesai') extraSql = ', waktu_selesai = COALESCE(waktu_selesai, NOW())';

    await db.query(`UPDATE kunjungan SET status = ? ${extraSql} WHERE id_kunjungan = ?`, [
      status,
      idKunjungan,
    ]);

    await logAudit(req, {
      aksi: 'UPDATE_STATUS_KUNJUNGAN',
      modul: 'kunjungan',
      entitas_id: idKunjungan,
      detail: `${currentStatus} -> ${status}`,
    });

    res.json({ message: `Status kunjungan diperbarui menjadi ${status}.` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
