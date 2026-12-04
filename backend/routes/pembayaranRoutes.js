const express = require('express');
const db = require('../config/db');
const { verifyToken, verifyRole } = require('../middleware/authMiddleware');
const { calculateVisitBilling } = require('../utils/billing');
const { logAudit } = require('../utils/audit');

const router = express.Router();

router.use(verifyToken);

const VALID_METHODS = ['Tunai', 'Transfer', 'Debit', 'BPJS', 'Asuransi'];

router.get('/belum-lunas', verifyRole(['admin', 'kasir']), async (_req, res) => {
  try {
    const [visits] = await db.query(`
      SELECT k.id_kunjungan
      FROM kunjungan k
      WHERE k.status != 'Batal'
        AND NOT EXISTS (
          SELECT 1 FROM pembayaran pb
          WHERE pb.id_kunjungan = k.id_kunjungan AND pb.status = 'Lunas'
        )
      ORDER BY k.tgl_kunjungan DESC, k.id_kunjungan DESC
    `);

    const items = [];
    for (const v of visits) {
      const bill = await calculateVisitBilling(db, v.id_kunjungan);
      if (bill && !bill.cancelled && bill.sisa_tagihan > 0) {
        items.push({
          ...bill.visit,
          total_tagihan: bill.total_tagihan,
          sudah_dibayar: bill.sudah_dibayar,
          sisa_tagihan: bill.sisa_tagihan,
          status_tagihan: bill.status_tagihan,
          rincian: bill.rincian,
        });
      }
    }
    res.json(items);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/tagihan/:id_kunjungan', verifyRole(['admin', 'kasir', 'dokter']), async (req, res) => {
  try {
    const bill = await calculateVisitBilling(db, Number(req.params.id_kunjungan));
    if (!bill) {
      return res.status(404).json({ message: 'Data kunjungan tidak ditemukan.' });
    }
    if (bill.cancelled) {
      return res.status(400).json({ message: 'Kunjungan ini telah dibatalkan sehingga tidak memiliki tagihan.' });
    }
    res.json(bill);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/', verifyRole(['admin', 'kasir']), async (req, res) => {
  const { q = '', status = '', metode = '', start_date = '', end_date = '' } = req.query;
  try {
    const conds = [];
    const params = [];

    if (q) {
      conds.push('(p.no_rm LIKE ? OR p.nama_pasien LIKE ? OR COALESCE(pb.no_invoice, "") LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (status) {
      conds.push('pb.status = ?');
      params.push(status);
    }
    if (metode) {
      conds.push('pb.metode = ?');
      params.push(metode);
    }
    if (start_date) {
      conds.push('DATE(pb.tgl_bayar) >= ?');
      params.push(start_date);
    }
    if (end_date) {
      conds.push('DATE(pb.tgl_bayar) <= ?');
      params.push(end_date);
    }

    const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const [rows] = await db.query(
      `SELECT pb.*,
              k.id_pasien, k.no_registrasi, k.jenis_kunjungan,
              p.no_rm, p.nama_pasien,
              d.nama_dokter, pl.nama_poli,
              u.nama_lengkap AS kasir
       FROM pembayaran pb
       JOIN kunjungan k ON pb.id_kunjungan = k.id_kunjungan
       JOIN pasien p ON k.id_pasien = p.id_pasien
       JOIN dokter d ON k.id_dokter = d.id_dokter
       JOIN poliklinik pl ON k.id_poli = pl.id_poli
       LEFT JOIN users u ON pb.id_user = u.id_user
       ${whereSql}
       ORDER BY pb.id_pembayaran DESC`,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/', verifyRole(['admin', 'kasir']), async (req, res) => {
  const { id_kunjungan, metode = 'Tunai', jumlah_dibayar, catatan_kasir = '' } = req.body || {};

  if (!id_kunjungan) {
    return res.status(400).json({ message: 'Kunjungan pasien wajib dipilih.' });
  }
  if (!VALID_METHODS.includes(metode)) {
    return res.status(400).json({ message: 'Metode pembayaran tidak valid.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Lock visit row to serialize payment processing and prevent duplicate concurrent settlement
    await conn.query('SELECT id_kunjungan FROM kunjungan WHERE id_kunjungan = ? FOR UPDATE', [id_kunjungan]);

    const bill = await calculateVisitBilling(conn, Number(id_kunjungan));
    if (!bill) {
      await conn.rollback();
      return res.status(404).json({ message: 'Kunjungan tidak ditemukan.' });
    }
    if (bill.cancelled) {
      await conn.rollback();
      return res.status(400).json({ message: 'Tidak dapat memproses pembayaran pada kunjungan yang telah dibatalkan.' });
    }
    if (bill.sisa_tagihan <= 0) {
      await conn.rollback();
      return res.status(400).json({
        message: 'Tagihan kunjungan ini sudah berstatus LUNAS. Pembayaran ganda ditolak.',
      });
    }

    const nominalBayar =
      jumlah_dibayar !== undefined && jumlah_dibayar !== ''
        ? Number(jumlah_dibayar)
        : bill.sisa_tagihan;

    if (Number.isNaN(nominalBayar) || nominalBayar <= 0) {
      await conn.rollback();
      return res.status(400).json({ message: 'Nominal pembayaran harus lebih besar dari Rp 0.' });
    }

    if (metode !== 'Tunai' && nominalBayar > bill.sisa_tagihan) {
      await conn.rollback();
      return res.status(400).json({
        message: `Pembayaran non-tunai (${metode}) tidak boleh melebihi sisa tagihan Rp ${bill.sisa_tagihan.toLocaleString('id-ID')}.`,
      });
    }

    let statusPembayaran = 'Lunas';
    let kembalian = 0;

    if (nominalBayar < bill.sisa_tagihan) {
      statusPembayaran = 'Sebagian';
    } else if (metode === 'Tunai' && nominalBayar > bill.sisa_tagihan) {
      kembalian = nominalBayar - bill.sisa_tagihan;
    }

    const [ins] = await conn.query(
      `INSERT INTO pembayaran
        (id_kunjungan, id_user, total_biaya, biaya_konsultasi, biaya_tindakan, biaya_obat, biaya_rawat_inap,
         jumlah_dibayar, kembalian, metode, status, catatan_kasir, tgl_bayar)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        id_kunjungan,
        req.user.id_user,
        bill.total_tagihan,
        bill.rincian.biaya_konsultasi,
        bill.rincian.biaya_tindakan,
        bill.rincian.biaya_obat,
        bill.rincian.biaya_rawat_inap,
        nominalBayar,
        kembalian,
        metode,
        statusPembayaran,
        catatan_kasir || null,
      ]
    );

    const idPembayaran = ins.insertId;
    const compactDate = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const noInvoice = `INV-${compactDate}-${String(idPembayaran).padStart(4, '0')}`;
    await conn.query('UPDATE pembayaran SET no_invoice = ? WHERE id_pembayaran = ?', [noInvoice, idPembayaran]);

    if (statusPembayaran === 'Lunas') {
      await conn.query(
        `UPDATE kunjungan SET status = 'Selesai', waktu_selesai = COALESCE(waktu_selesai, NOW())
         WHERE id_kunjungan = ? AND status != 'Selesai'`,
        [id_kunjungan]
      );
    }

    await conn.commit();

    await logAudit(req, {
      aksi: 'PROCESS_PAYMENT',
      modul: 'pembayaran',
      entitas_id: idPembayaran,
      detail: {
        no_invoice: noInvoice,
        id_kunjungan,
        total_tagihan: bill.total_tagihan,
        nominalBayar,
        kembalian,
        status: statusPembayaran,
      },
    });

    res.status(201).json({
      id_pembayaran: idPembayaran,
      no_invoice: noInvoice,
      total_tagihan: bill.total_tagihan,
      jumlah_dibayar: nominalBayar,
      kembalian,
      status: statusPembayaran,
      message:
        statusPembayaran === 'Lunas'
          ? `Pembayaran ${noInvoice} berhasil dilunasi (${metode}).`
          : `Pembayaran sebagian ${noInvoice} berhasil dicatat. Sisa tagihan: Rp ${(bill.sisa_tagihan - nominalBayar).toLocaleString('id-ID')}.`,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

router.patch('/:id/status', verifyRole(['admin', 'kasir']), async (req, res) => {
  const idPembayaran = Number(req.params.id);
  const { status, catatan_kasir = '' } = req.body || {};

  if (!['Batal', 'Refund'].includes(status)) {
    return res.status(400).json({ message: 'Perubahan status transaksi hanya mendukung Batal atau Refund.' });
  }
  if (!catatan_kasir || String(catatan_kasir).trim().length < 5) {
    return res.status(400).json({ message: 'Alasan pembatalan/refund wajib dicantumkan (minimal 5 karakter).' });
  }

  try {
    await db.query(
      'UPDATE pembayaran SET status = ?, catatan_kasir = ? WHERE id_pembayaran = ?',
      [status, String(catatan_kasir).trim(), idPembayaran]
    );
    await logAudit(req, {
      aksi: `PAYMENT_${status.toUpperCase()}`,
      modul: 'pembayaran',
      entitas_id: idPembayaran,
      detail: { status, catatan_kasir },
    });
    res.json({ message: `Status transaksi #${idPembayaran} diperbarui menjadi ${status}.` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
