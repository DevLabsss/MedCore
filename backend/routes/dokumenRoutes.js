const express = require('express');
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');
const { calculateVisitBilling } = require('../utils/billing');
const { logAudit } = require('../utils/audit');

const router = express.Router();

router.use(verifyToken);

const DOC_CONFIG = {
  SURAT_SAKIT: {
    prefix: 'SKS',
    label: 'Surat Keterangan Sakit',
    format: 'A4',
    allowedRoles: ['admin', 'dokter'],
    requiresVisit: true,
    requiresRekamMedis: true,
  },
  SURAT_SEHAT: {
    prefix: 'SKSH',
    label: 'Surat Keterangan Sehat',
    format: 'A4',
    allowedRoles: ['admin', 'dokter'],
    requiresVisit: true,
    requiresRekamMedis: true,
  },
  SURAT_RUJUKAN: {
    prefix: 'SRJ',
    label: 'Surat Rujukan Pasien',
    format: 'A4',
    allowedRoles: ['admin', 'dokter'],
    requiresVisit: true,
    requiresRekamMedis: true,
  },
  RESEP_OBAT: {
    prefix: 'SRO',
    label: 'Salinan Resep Obat',
    format: 'A4',
    allowedRoles: ['admin', 'dokter', 'apoteker'],
    requiresResep: true,
  },
  INVOICE: {
    prefix: 'DOC-INV',
    label: 'Invoice Tagihan Layanan Medis',
    format: 'A4',
    allowedRoles: ['admin', 'kasir'],
    requiresVisit: true,
  },
  KWITANSI: {
    prefix: 'KWT',
    label: 'Kwitansi Bukti Pembayaran',
    format: 'RECEIPT',
    allowedRoles: ['admin', 'kasir'],
    requiresPembayaran: true,
  },
  RINGKASAN_RM: {
    prefix: 'RRM',
    label: 'Ringkasan Rekam Medis (Resume Medis)',
    format: 'A4',
    allowedRoles: ['admin', 'dokter'],
    requiresVisit: true,
    requiresRekamMedis: true,
  },
  SURAT_KELUAR_RI: {
    prefix: 'SKRI',
    label: 'Surat Keterangan Keluar Rawat Inap',
    format: 'A4',
    allowedRoles: ['admin', 'dokter', 'perawat', 'kasir'],
    requiresRawatInap: true,
  },
  PENGANTAR_LAB: {
    prefix: 'LAB',
    label: 'Surat Pengantar Pemeriksaan Laboratorium',
    format: 'A4',
    allowedRoles: ['admin', 'dokter', 'perawat'],
    requiresVisit: true,
  },
  PENGANTAR_RADIOLOGI: {
    prefix: 'RAD',
    label: 'Surat Pengantar Pemeriksaan Radiologi',
    format: 'A4',
    allowedRoles: ['admin', 'dokter', 'perawat'],
    requiresVisit: true,
  },
  KARTU_PASIEN: {
    prefix: 'KIP',
    label: 'Kartu Identitas Berobat Pasien',
    format: 'CARD',
    allowedRoles: ['admin', 'perawat', 'kasir'],
    requiresPasienOnly: true,
  },
  LABEL_PASIEN: {
    prefix: 'LBL',
    label: 'Label Identitas Rekam Medis Pasien',
    format: 'LABEL',
    allowedRoles: ['admin', 'dokter', 'perawat', 'apoteker', 'kasir'],
    requiresPasienOnly: true,
  },
};

async function getHospitalSettings(conn) {
  const [rows] = await conn.query('SELECT kunci, nilai FROM pengaturan_rs');
  const map = {};
  for (const r of rows) map[r.kunci] = r.nilai;
  return map;
}

async function hydrateDocumentPayload(conn, docRow, role) {
  const rs = await getHospitalSettings(conn);
  const canSeeClinical = ['admin', 'dokter', 'perawat'].includes(role);

  const [pasienRows] = await conn.query('SELECT * FROM pasien WHERE id_pasien = ?', [docRow.id_pasien]);
  const pasien = pasienRows[0] || null;

  let kunjungan = null;
  let dokter = null;
  let rekam_medis = null;
  let billing = null;

  if (docRow.id_kunjungan) {
    const [kRows] = await conn.query(
      `SELECT k.*, pl.nama_poli, pl.kode_poli, pl.lokasi,
              d.id_dokter, d.nama_dokter, d.spesialisasi, d.no_str, d.no_hp AS hp_dokter
       FROM kunjungan k
       JOIN poliklinik pl ON k.id_poli = pl.id_poli
       JOIN dokter d ON k.id_dokter = d.id_dokter
       WHERE k.id_kunjungan = ?`,
      [docRow.id_kunjungan]
    );
    kunjungan = kRows[0] || null;
    if (kunjungan) {
      dokter = {
        id_dokter: kunjungan.id_dokter,
        nama_dokter: kunjungan.nama_dokter,
        spesialisasi: kunjungan.spesialisasi,
        no_str: kunjungan.no_str,
      };
    }

    if (canSeeClinical || ['SURAT_SAKIT', 'SURAT_SEHAT', 'SURAT_RUJUKAN', 'RINGKASAN_RM', 'SURAT_KELUAR_RI'].includes(docRow.jenis_dokumen)) {
      const [rmRows] = await conn.query('SELECT * FROM rekam_medis WHERE id_kunjungan = ?', [docRow.id_kunjungan]);
      rekam_medis = rmRows[0] || null;
      // Redact detailed clinical diagnosis on Surat Sakit per patient privacy norms unless explicitly needed on clinical documents
      if (docRow.jenis_dokumen === 'SURAT_SAKIT' && !canSeeClinical && rekam_medis) {
        rekam_medis = { ...rekam_medis, diagnosa: 'Rahasia Medis' };
      }
    }

    if (['INVOICE', 'KWITANSI', 'SURAT_KELUAR_RI'].includes(docRow.jenis_dokumen)) {
      billing = await calculateVisitBilling(conn, docRow.id_kunjungan);
    }
  }

  if (!dokter && docRow.id_dokter) {
    const [dRows] = await conn.query('SELECT * FROM dokter WHERE id_dokter = ?', [docRow.id_dokter]);
    dokter = dRows[0] || null;
  }

  let resep = null;
  if (docRow.id_resep || (docRow.id_kunjungan && ['RESEP_OBAT', 'RINGKASAN_RM'].includes(docRow.jenis_dokumen))) {
    const [rRows] = docRow.id_resep
      ? await conn.query('SELECT * FROM resep WHERE id_resep = ?', [docRow.id_resep])
      : await conn.query('SELECT * FROM resep WHERE id_kunjungan = ? ORDER BY id_resep DESC LIMIT 1', [
          docRow.id_kunjungan,
        ]);
    if (rRows.length > 0) {
      resep = rRows[0];
      const [items] = await conn.query(
        `SELECT dr.*, o.kode_obat, o.nama_obat, o.satuan, o.harga
         FROM detail_resep dr
         JOIN obat o ON dr.id_obat = o.id_obat
         WHERE dr.id_resep = ?`,
        [resep.id_resep]
      );
      resep.items = items;
    }
  }

  let pembayaran = null;
  if (docRow.id_pembayaran) {
    const [pRows] = await conn.query(
      `SELECT pb.*, u.nama_lengkap AS nama_kasir
       FROM pembayaran pb
       LEFT JOIN users u ON pb.id_user = u.id_user
       WHERE pb.id_pembayaran = ?`,
      [docRow.id_pembayaran]
    );
    pembayaran = pRows[0] || null;
  }

  let rawat_inap = null;
  if (docRow.id_rawat_inap || (docRow.id_kunjungan && docRow.jenis_dokumen === 'SURAT_KELUAR_RI')) {
    const [riRows] = docRow.id_rawat_inap
      ? await conn.query(
          `SELECT ri.*, r.nama_ruangan, r.kelas, r.tarif_per_hari,
                  GREATEST(1, DATEDIFF(COALESCE(ri.tgl_keluar, CURDATE()), ri.tgl_masuk)) AS durasi_hari
           FROM rawat_inap ri
           JOIN ruangan r ON ri.id_ruangan = r.id_ruangan
           WHERE ri.id_rawat_inap = ?`,
          [docRow.id_rawat_inap]
        )
      : await conn.query(
          `SELECT ri.*, r.nama_ruangan, r.kelas, r.tarif_per_hari,
                  GREATEST(1, DATEDIFF(COALESCE(ri.tgl_keluar, CURDATE()), ri.tgl_masuk)) AS durasi_hari
           FROM rawat_inap ri
           JOIN ruangan r ON ri.id_ruangan = r.id_ruangan
           WHERE ri.id_kunjungan = ?
           ORDER BY ri.id_rawat_inap DESC LIMIT 1`,
          [docRow.id_kunjungan]
        );
    rawat_inap = riRows[0] || null;
  }

  let parameter = {};
  if (docRow.parameter_json) {
    try {
      parameter = JSON.parse(docRow.parameter_json);
    } catch {
      parameter = {};
    }
  }

  return {
    meta: {
      ...docRow,
      label_dokumen: DOC_CONFIG[docRow.jenis_dokumen]?.label || docRow.jenis_dokumen,
      format_cetak: DOC_CONFIG[docRow.jenis_dokumen]?.format || 'A4',
    },
    rs,
    pasien,
    kunjungan,
    dokter,
    rekam_medis,
    resep,
    pembayaran,
    rawat_inap,
    billing,
    parameter,
  };
}

router.get('/types', (req, res) => {
  const list = Object.entries(DOC_CONFIG).map(([key, cfg]) => ({
    jenis_dokumen: key,
    label: cfg.label,
    format: cfg.format,
    allowedRoles: cfg.allowedRoles,
    permitted: cfg.allowedRoles.includes(req.user.role),
  }));
  res.json(list);
});

router.get('/', async (req, res) => {
  const { jenis_dokumen = '', id_pasien = '', q = '' } = req.query;
  try {
    const conds = [];
    const params = [];
    if (jenis_dokumen) {
      conds.push('doc.jenis_dokumen = ?');
      params.push(jenis_dokumen);
    }
    if (id_pasien) {
      conds.push('doc.id_pasien = ?');
      params.push(id_pasien);
    }
    if (q) {
      conds.push('(doc.no_dokumen LIKE ? OR p.no_rm LIKE ? OR p.nama_pasien LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await db.query(
      `SELECT doc.*, p.no_rm, p.nama_pasien, d.nama_dokter, u.nama_lengkap AS pembuat
       FROM dokumen_rs doc
       JOIN pasien p ON doc.id_pasien = p.id_pasien
       LEFT JOIN dokter d ON doc.id_dokter = d.id_dokter
       LEFT JOIN users u ON doc.dibuat_oleh = u.id_user
       ${whereSql}
       ORDER BY doc.id_dokumen DESC
       LIMIT 150`,
      params
    );
    const formatted = rows.map((r) => ({
      ...r,
      label_dokumen: DOC_CONFIG[r.jenis_dokumen]?.label || r.jenis_dokumen,
      format_cetak: DOC_CONFIG[r.jenis_dokumen]?.format || 'A4',
    }));
    res.json(formatted);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT doc.*, u.nama_lengkap AS pembuat
       FROM dokumen_rs doc
       LEFT JOIN users u ON doc.dibuat_oleh = u.id_user
       WHERE doc.id_dokumen = ?`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Dokumen tidak ditemukan.' });
    }
    const docRow = rows[0];
    const cfg = DOC_CONFIG[docRow.jenis_dokumen];
    if (cfg && !cfg.allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Peran '${req.user.role}' tidak memiliki otorisasi untuk membuka ${cfg.label}.`,
      });
    }

    const payload = await hydrateDocumentPayload(db, docRow, req.user.role);
    res.json(payload);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/generate', async (req, res) => {
  const {
    jenis_dokumen,
    id_pasien: bodyPasien,
    id_kunjungan = null,
    id_resep = null,
    id_pembayaran = null,
    id_rawat_inap = null,
    parameter = {},
    catatan = '',
    terbitkan_ulang = false,
  } = req.body || {};

  const cfg = DOC_CONFIG[jenis_dokumen];
  if (!cfg) {
    return res.status(400).json({ message: 'Jenis dokumen tidak dikenali oleh sistem.' });
  }
  if (!cfg.allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      message: `Akses ditolak: peran '${req.user.role}' tidak berwenang menerbitkan ${cfg.label}.`,
    });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    let resolvedPasienId = bodyPasien ? Number(bodyPasien) : null;
    let resolvedKunjunganId = id_kunjungan ? Number(id_kunjungan) : null;
    let resolvedDokterId = null;
    let resolvedResepId = id_resep ? Number(id_resep) : null;
    let resolvedPembayaranId = id_pembayaran ? Number(id_pembayaran) : null;
    let resolvedRawatInapId = id_rawat_inap ? Number(id_rawat_inap) : null;

    // Resolve underlying relational records & validate strictly
    if (resolvedResepId) {
      const [rRows] = await conn.query(
        `SELECT r.*, k.id_pasien, k.id_dokter
         FROM resep r
         JOIN kunjungan k ON r.id_kunjungan = k.id_kunjungan
         WHERE r.id_resep = ?`,
        [resolvedResepId]
      );
      if (rRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ message: 'Data resep obat tidak ditemukan.' });
      }
      resolvedKunjunganId = rRows[0].id_kunjungan;
      resolvedPasienId = rRows[0].id_pasien;
      resolvedDokterId = rRows[0].id_dokter;
    }

    if (resolvedPembayaranId) {
      const [pRows] = await conn.query(
        `SELECT pb.*, k.id_pasien, k.id_dokter
         FROM pembayaran pb
         JOIN kunjungan k ON pb.id_kunjungan = k.id_kunjungan
         WHERE pb.id_pembayaran = ?`,
        [resolvedPembayaranId]
      );
      if (pRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ message: 'Data transaksi pembayaran tidak ditemukan.' });
      }
      if (pRows[0].status === 'Batal') {
        await conn.rollback();
        return res.status(400).json({ message: 'Tidak dapat menerbitkan kwitansi untuk pembayaran yang dibatalkan.' });
      }
      resolvedKunjunganId = pRows[0].id_kunjungan;
      resolvedPasienId = pRows[0].id_pasien;
      resolvedDokterId = pRows[0].id_dokter;
    }

    if (resolvedRawatInapId) {
      const [riRows] = await conn.query(
        `SELECT ri.*, k.id_pasien, k.id_dokter
         FROM rawat_inap ri
         JOIN kunjungan k ON ri.id_kunjungan = k.id_kunjungan
         WHERE ri.id_rawat_inap = ?`,
        [resolvedRawatInapId]
      );
      if (riRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ message: 'Data admisi rawat inap tidak ditemukan.' });
      }
      resolvedKunjunganId = riRows[0].id_kunjungan;
      resolvedPasienId = riRows[0].id_pasien;
      resolvedDokterId = riRows[0].id_dokter;
    }

    if (resolvedKunjunganId) {
      const [kRows] = await conn.query(
        'SELECT id_kunjungan, id_pasien, id_dokter, status FROM kunjungan WHERE id_kunjungan = ?',
        [resolvedKunjunganId]
      );
      if (kRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ message: 'Data kunjungan tidak ditemukan.' });
      }
      if (kRows[0].status === 'Batal') {
        await conn.rollback();
        return res.status(400).json({ message: 'Tidak dapat menerbitkan dokumen dari kunjungan yang berstatus Batal.' });
      }
      resolvedPasienId = kRows[0].id_pasien;
      resolvedDokterId = kRows[0].id_dokter;
    }

    if (cfg.requiresVisit && !resolvedKunjunganId) {
      await conn.rollback();
      return res.status(400).json({ message: `${cfg.label} wajib ditautkan pada data kunjungan pasien yang valid.` });
    }
    if (cfg.requiresResep && !resolvedResepId) {
      await conn.rollback();
      return res.status(400).json({ message: 'Pilih data resep obat terlebih dahulu.' });
    }
    if (cfg.requiresPembayaran && !resolvedPembayaranId) {
      await conn.rollback();
      return res.status(400).json({ message: 'Pilih data transaksi pembayaran yang sah untuk menerbitkan Kwitansi.' });
    }
    if (cfg.requiresRawatInap && !resolvedRawatInapId) {
      await conn.rollback();
      return res.status(400).json({ message: 'Pilih data admisi rawat inap pasien terlebih dahulu.' });
    }
    if (cfg.requiresRekamMedis) {
      const [rmCheck] = await conn.query('SELECT id_rekam FROM rekam_medis WHERE id_kunjungan = ?', [
        resolvedKunjunganId,
      ]);
      if (rmCheck.length === 0) {
        await conn.rollback();
        return res.status(400).json({
          message: `Penerbitan ${cfg.label} ditolak: Kunjungan ini belum memiliki pemeriksaan Rekam Medis dokter.`,
        });
      }
    }

    if (!resolvedPasienId) {
      await conn.rollback();
      return res.status(400).json({ message: 'Identitas pasien wajib dipilih.' });
    }

    // Duplicate issuance check (reuse existing document if already issued for exact same anchor unless terbitkan_ulang)
    if (!terbitkan_ulang) {
      let dupSql = 'SELECT id_dokumen, no_dokumen FROM dokumen_rs WHERE jenis_dokumen = ? AND id_pasien = ?';
      const dupParams = [jenis_dokumen, resolvedPasienId];

      if (resolvedPembayaranId) {
        dupSql += ' AND id_pembayaran = ?';
        dupParams.push(resolvedPembayaranId);
      } else if (resolvedResepId) {
        dupSql += ' AND id_resep = ?';
        dupParams.push(resolvedResepId);
      } else if (resolvedRawatInapId) {
        dupSql += ' AND id_rawat_inap = ?';
        dupParams.push(resolvedRawatInapId);
      } else if (resolvedKunjunganId) {
        dupSql += ' AND id_kunjungan = ?';
        dupParams.push(resolvedKunjunganId);
      }

      dupSql += ' ORDER BY id_dokumen DESC LIMIT 1';
      const [existingDocs] = await conn.query(dupSql, dupParams);
      if (existingDocs.length > 0 && !['PENGANTAR_LAB', 'PENGANTAR_RADIOLOGI'].includes(jenis_dokumen)) {
        await conn.commit();
        const [fullRow] = await db.query(
          `SELECT doc.*, u.nama_lengkap AS pembuat
           FROM dokumen_rs doc
           LEFT JOIN users u ON doc.dibuat_oleh = u.id_user
           WHERE doc.id_dokumen = ?`,
          [existingDocs[0].id_dokumen]
        );
        const payload = await hydrateDocumentPayload(db, fullRow[0], req.user.role);
        return res.status(200).json({
          reused: true,
          message: `Dokumen resmi telah diterbitkan sebelumnya (${existingDocs[0].no_dokumen}) — menampilkan salinan sah.`,
          dokumen: payload,
        });
      }
    }

    // Document-specific parameter validation
    if (jenis_dokumen === 'SURAT_SAKIT') {
      const hari = Number(parameter.jumlah_hari || 1);
      if (hari < 1 || hari > 60) {
        await conn.rollback();
        return res.status(400).json({ message: 'Jumlah hari istirahat sakit harus antara 1 hingga 60 hari.' });
      }
    }
    if (jenis_dokumen === 'SURAT_RUJUKAN' && (!parameter.rs_tujuan || String(parameter.rs_tujuan).trim() === '')) {
      await conn.rollback();
      return res.status(400).json({ message: 'Rumah Sakit / Fasilitas Kesehatan tujuan rujukan wajib diisi.' });
    }

    // Generate temporary unique placeholder then format official document number
    const tempNo = `TMP-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const [ins] = await conn.query(
      `INSERT INTO dokumen_rs
        (no_dokumen, jenis_dokumen, id_pasien, id_kunjungan, id_dokter, id_pembayaran, id_resep, id_rawat_inap, parameter_json, catatan, dibuat_oleh)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tempNo,
        jenis_dokumen,
        resolvedPasienId,
        resolvedKunjunganId,
        resolvedDokterId,
        resolvedPembayaranId,
        resolvedResepId,
        resolvedRawatInapId,
        JSON.stringify(parameter || {}),
        catatan || null,
        req.user.id_user,
      ]
    );

    const idDokumen = ins.insertId;
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const noDokumen = `${cfg.prefix}/${ym}/${String(idDokumen).padStart(4, '0')}/MEDCORE`;

    await conn.query('UPDATE dokumen_rs SET no_dokumen = ? WHERE id_dokumen = ?', [noDokumen, idDokumen]);
    await conn.commit();

    await logAudit(req, {
      aksi: 'GENERATE_DOKUMEN',
      modul: 'dokumen',
      entitas_id: idDokumen,
      detail: { no_dokumen: noDokumen, jenis_dokumen, id_pasien: resolvedPasienId },
    });

    const [createdRows] = await db.query(
      `SELECT doc.*, u.nama_lengkap AS pembuat
       FROM dokumen_rs doc
       LEFT JOIN users u ON doc.dibuat_oleh = u.id_user
       WHERE doc.id_dokumen = ?`,
      [idDokumen]
    );
    const payload = await hydrateDocumentPayload(db, createdRows[0], req.user.role);

    res.status(201).json({
      reused: false,
      message: `${cfg.label} berhasil diterbitkan (${noDokumen}).`,
      dokumen: payload,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

module.exports = router;
