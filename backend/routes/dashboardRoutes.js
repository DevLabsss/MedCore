const express = require('express');
const db = require('../config/db');
const { verifyToken } = require('../middleware/authMiddleware');
const { calculateVisitBilling } = require('../utils/billing');

const router = express.Router();

router.use(verifyToken);

router.get('/stats', async (req, res) => {
  const { start_date, end_date } = req.query;
  try {
    const visitDateFilter = [];
    const visitParams = [];
    if (start_date) {
      visitDateFilter.push('DATE(tgl_kunjungan) >= ?');
      visitParams.push(start_date);
    }
    if (end_date) {
      visitDateFilter.push('DATE(tgl_kunjungan) <= ?');
      visitParams.push(end_date);
    }
    const visitWhere = visitDateFilter.length ? `WHERE ${visitDateFilter.join(' AND ')}` : '';

    const [[{ total_pasien }]] = await db.query(
      'SELECT COUNT(*) AS total_pasien FROM pasien WHERE status_aktif = 1'
    );
    const [[{ total_kunjungan }]] = await db.query(
      `SELECT COUNT(*) AS total_kunjungan FROM kunjungan ${visitWhere}`,
      visitParams
    );
    const [[{ rawat_jalan_aktif }]] = await db.query(
      `SELECT COUNT(*) AS rawat_jalan_aktif FROM kunjungan
       WHERE jenis_kunjungan IN ('Rawat Jalan', 'IGD')
         AND status IN ('Terdaftar', 'Menunggu', 'Dipanggil', 'Diperiksa')`
    );
    const [[{ rawat_inap_aktif }]] = await db.query(
      `SELECT COUNT(*) AS rawat_inap_aktif FROM rawat_inap WHERE tgl_keluar IS NULL`
    );
    const [[{ stok_kritis }]] = await db.query(
      `SELECT COUNT(*) AS stok_kritis FROM obat WHERE stok <= stok_minimum`
    );
    const [[{ obat_kadaluarsa_dekat }]] = await db.query(
      `SELECT COUNT(*) AS obat_kadaluarsa_dekat FROM obat
       WHERE tgl_kadaluarsa IS NOT NULL AND tgl_kadaluarsa <= DATE_ADD(CURDATE(), INTERVAL 90 DAY)`
    );

    const payFilter = ["status IN ('Lunas', 'Sebagian')"];
    const payParams = [];
    if (start_date) {
      payFilter.push('DATE(tgl_bayar) >= ?');
      payParams.push(start_date);
    }
    if (end_date) {
      payFilter.push('DATE(tgl_bayar) <= ?');
      payParams.push(end_date);
    }
    // Deduplicate legacy repeated seed rows by counting actual received amount per payment transaction
    const [[{ total_pendapatan, transaksi_lunas_count }]] = await db.query(
      `SELECT
         COALESCE(SUM(CASE WHEN jumlah_dibayar > 0 THEN (jumlah_dibayar - COALESCE(kembalian, 0)) ELSE total_biaya END), 0) AS total_pendapatan,
         COUNT(*) AS transaksi_lunas_count
       FROM pembayaran
       WHERE ${payFilter.join(' AND ')}`,
      payParams
    );

    // Calculate outstanding visits & balance accurately from completed/examined visits without a 'Lunas' payment
    const [unpaidVisits] = await db.query(`
      SELECT k.id_kunjungan
      FROM kunjungan k
      WHERE k.status != 'Batal'
        AND NOT EXISTS (
          SELECT 1 FROM pembayaran pb
          WHERE pb.id_kunjungan = k.id_kunjungan AND pb.status = 'Lunas'
        )
    `);

    let estimasi_piutang = 0;
    let kunjungan_belum_lunas = 0;
    for (const uv of unpaidVisits) {
      const bill = await calculateVisitBilling(db, uv.id_kunjungan);
      if (bill && bill.sisa_tagihan > 0) {
        kunjungan_belum_lunas += 1;
        estimasi_piutang += bill.sisa_tagihan;
      }
    }

    const [poli_stats] = await db.query(`
      SELECT pl.id_poli, pl.kode_poli, pl.nama_poli,
             COUNT(k.id_kunjungan) AS jumlah,
             SUM(CASE WHEN k.status IN ('Terdaftar','Menunggu','Dipanggil','Diperiksa') THEN 1 ELSE 0 END) AS aktif
      FROM poliklinik pl
      LEFT JOIN kunjungan k ON pl.id_poli = k.id_poli
      GROUP BY pl.id_poli, pl.kode_poli, pl.nama_poli
      ORDER BY jumlah DESC
    `);

    const [status_stats] = await db.query(`
      SELECT status, COUNT(*) AS jumlah
      FROM kunjungan
      ${visitWhere}
      GROUP BY status
    `, visitParams);

    const [[okupansi]] = await db.query(`
      SELECT
        COALESCE(SUM(r.kapasitas), 0) AS total_kapasitas,
        (SELECT COUNT(*) FROM rawat_inap WHERE tgl_keluar IS NULL) AS bed_terisi
      FROM ruangan r
      WHERE r.status_ruangan = 'Tersedia'
    `);

    const [obat_kritis_list] = await db.query(`
      SELECT id_obat, kode_obat, nama_obat, satuan, stok, stok_minimum, tgl_kadaluarsa
      FROM obat
      WHERE stok <= stok_minimum
         OR (tgl_kadaluarsa IS NOT NULL AND tgl_kadaluarsa <= DATE_ADD(CURDATE(), INTERVAL 90 DAY))
      ORDER BY stok ASC
      LIMIT 10
    `);

    const [kunjungan_terbaru] = await db.query(
      `SELECT * FROM v_laporan_kunjungan ${visitWhere} ORDER BY tgl_kunjungan DESC, id_kunjungan DESC LIMIT 25`,
      visitParams
    );

    res.json({
      total_pasien,
      total_kunjungan,
      rawat_jalan_aktif,
      rawat_inap_aktif,
      stok_kritis,
      obat_kadaluarsa_dekat,
      total_pendapatan: Number(total_pendapatan || 0),
      transaksi_lunas_count: Number(transaksi_lunas_count || 0),
      kunjungan_belum_lunas,
      estimasi_piutang,
      okupansi_ruangan: {
        total_kapasitas: Number(okupansi.total_kapasitas || 0),
        bed_terisi: Number(okupansi.bed_terisi || 0),
        bed_tersedia: Math.max(0, Number(okupansi.total_kapasitas || 0) - Number(okupansi.bed_terisi || 0)),
      },
      poli_stats,
      status_stats,
      obat_kritis_list,
      kunjungan_terbaru,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
