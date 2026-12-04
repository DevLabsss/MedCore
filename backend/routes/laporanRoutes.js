const express = require('express');
const db = require('../config/db');
const { verifyToken, verifyRole } = require('../middleware/authMiddleware');
const { calculateVisitBilling } = require('../utils/billing');

const router = express.Router();

router.use(verifyToken);
router.use(verifyRole(['admin', 'dokter', 'apoteker', 'kasir']));

router.get('/:jenis', async (req, res) => {
  const { jenis } = req.params;
  const {
    start_date = '',
    end_date = '',
    id_dokter = '',
    id_poli = '',
    q = '',
    page = '1',
    limit = '50',
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(500, Math.max(5, parseInt(limit, 10) || 50));

  try {
    let rows = [];
    let summary = {};

    if (jenis === 'registrasi-pasien') {
      const conds = ['1=1'];
      const params = [];
      if (start_date) {
        conds.push('tgl_daftar >= ?');
        params.push(start_date);
      }
      if (end_date) {
        conds.push('tgl_daftar <= ?');
        params.push(end_date);
      }
      if (q) {
        conds.push('(no_rm LIKE ? OR nik LIKE ? OR nama_pasien LIKE ?)');
        params.push(`%${q}%`, `%${q}%`, `%${q}%`);
      }
      const [data] = await db.query(
        `SELECT p.*,
                (SELECT COUNT(*) FROM kunjungan k WHERE k.id_pasien = p.id_pasien) AS total_kunjungan
         FROM pasien p
         WHERE ${conds.join(' AND ')}
         ORDER BY p.tgl_daftar DESC, p.id_pasien DESC`,
        params
      );
      rows = data;
      summary = {
        total_pasien: rows.length,
        laki_laki: rows.filter((r) => r.jenis_kelamin === 'L').length,
        perempuan: rows.filter((r) => r.jenis_kelamin === 'P').length,
        aktif: rows.filter((r) => Number(r.status_aktif) === 1).length,
      };
    } else if (jenis === 'kunjungan-rajal') {
      const conds = ['1=1'];
      const params = [];
      if (start_date) {
        conds.push('DATE(tgl_kunjungan) >= ?');
        params.push(start_date);
      }
      if (end_date) {
        conds.push('DATE(tgl_kunjungan) <= ?');
        params.push(end_date);
      }
      if (id_dokter) {
        conds.push('id_dokter = ?');
        params.push(id_dokter);
      }
      if (id_poli) {
        conds.push('id_poli = ?');
        params.push(id_poli);
      }
      if (q) {
        conds.push('(no_rm LIKE ? OR nama_pasien LIKE ? OR COALESCE(no_registrasi, "") LIKE ?)');
        params.push(`%${q}%`, `%${q}%`, `%${q}%`);
      }
      const [data] = await db.query(
        `SELECT * FROM v_laporan_kunjungan WHERE ${conds.join(' AND ')} ORDER BY tgl_kunjungan DESC`,
        params
      );
      rows = data;
      summary = {
        total_kunjungan: rows.length,
        rawat_jalan: rows.filter((r) => r.jenis_kunjungan === 'Rawat Jalan').length,
        igd: rows.filter((r) => r.jenis_kunjungan === 'IGD').length,
        selesai: rows.filter((r) => r.status === 'Selesai').length,
      };
    } else if (jenis === 'aktivitas-dokter') {
      const dateCond = [];
      const params = [];
      if (start_date) {
        dateCond.push('DATE(k.tgl_kunjungan) >= ?');
        params.push(start_date);
      }
      if (end_date) {
        dateCond.push('DATE(k.tgl_kunjungan) <= ?');
        params.push(end_date);
      }
      const joinDateSql = dateCond.length ? `AND ${dateCond.join(' AND ')}` : '';

      const filterCond = ['1=1'];
      if (id_poli) {
        filterCond.push('d.id_poli = ?');
        params.push(id_poli);
      }
      if (id_dokter) {
        filterCond.push('d.id_dokter = ?');
        params.push(id_dokter);
      }
      if (q) {
        filterCond.push('(d.nama_dokter LIKE ? OR d.spesialisasi LIKE ?)');
        params.push(`%${q}%`, `%${q}%`);
      }

      const [data] = await db.query(
        `SELECT d.id_dokter, d.nama_dokter, d.spesialisasi, d.no_str, pl.nama_poli,
                COUNT(DISTINCT k.id_kunjungan) AS total_pasien_ditangani,
                SUM(CASE WHEN k.status = 'Selesai' THEN 1 ELSE 0 END) AS kunjungan_selesai,
                COUNT(DISTINCT rm.id_rekam) AS rekam_medis_diisi,
                COUNT(DISTINCT rsp.id_resep) AS resep_diterbitkan
         FROM dokter d
         JOIN poliklinik pl ON d.id_poli = pl.id_poli
         LEFT JOIN kunjungan k ON d.id_dokter = k.id_dokter ${joinDateSql}
         LEFT JOIN rekam_medis rm ON k.id_kunjungan = rm.id_kunjungan
         LEFT JOIN resep rsp ON k.id_kunjungan = rsp.id_kunjungan
         WHERE ${filterCond.join(' AND ')}
         GROUP BY d.id_dokter
         ORDER BY total_pasien_ditangani DESC`,
        params
      );
      rows = data;
      summary = {
        total_dokter: rows.length,
        total_pelayanan: rows.reduce((a, b) => a + Number(b.total_pasien_ditangani || 0), 0),
        total_rekam_medis: rows.reduce((a, b) => a + Number(b.rekam_medis_diisi || 0), 0),
      };
    } else if (jenis === 'aktivitas-poliklinik') {
      const dateCond = [];
      const params = [];
      if (start_date) {
        dateCond.push('DATE(k.tgl_kunjungan) >= ?');
        params.push(start_date);
      }
      if (end_date) {
        dateCond.push('DATE(k.tgl_kunjungan) <= ?');
        params.push(end_date);
      }
      const joinDateSql = dateCond.length ? `AND ${dateCond.join(' AND ')}` : '';

      const [data] = await db.query(
        `SELECT pl.id_poli, pl.kode_poli, pl.nama_poli, pl.lokasi, pl.tarif_konsultasi,
                COUNT(DISTINCT d.id_dokter) AS jumlah_dokter,
                COUNT(DISTINCT k.id_kunjungan) AS total_kunjungan,
                SUM(CASE WHEN k.status = 'Selesai' THEN 1 ELSE 0 END) AS selesai,
                SUM(CASE WHEN k.status IN ('Terdaftar','Menunggu','Dipanggil','Diperiksa') THEN 1 ELSE 0 END) AS antrian_aktif
         FROM poliklinik pl
         LEFT JOIN dokter d ON pl.id_poli = d.id_poli AND d.status_aktif = 1
         LEFT JOIN kunjungan k ON pl.id_poli = k.id_poli ${joinDateSql}
         GROUP BY pl.id_poli
         ORDER BY total_kunjungan DESC`,
        params
      );
      rows = data;
      summary = {
        total_poliklinik: rows.length,
        total_kunjungan: rows.reduce((a, b) => a + Number(b.total_kunjungan || 0), 0),
      };
    } else if (jenis === 'inventori-obat') {
      const conds = ['1=1'];
      const params = [];
      if (q) {
        conds.push('(nama_obat LIKE ? OR COALESCE(kode_obat, "") LIKE ? OR kategori LIKE ?)');
        params.push(`%${q}%`, `%${q}%`, `%${q}%`);
      }
      const [data] = await db.query(
        `SELECT o.*,
                (o.stok * o.harga_beli) AS nilai_aset_beli,
                (o.stok * o.harga) AS nilai_jual,
                CASE WHEN o.stok <= o.stok_minimum THEN 'KRITIS' ELSE 'AMAN' END AS status_stok
         FROM obat o
         WHERE ${conds.join(' AND ')}
         ORDER BY o.stok ASC`,
        params
      );
      rows = data;
      summary = {
        total_item_obat: rows.length,
        stok_kritis: rows.filter((r) => r.status_stok === 'KRITIS').length,
        total_nilai_aset: rows.reduce((a, b) => a + Number(b.nilai_aset_beli || 0), 0),
        total_potensi_jual: rows.reduce((a, b) => a + Number(b.nilai_jual || 0), 0),
      };
    } else if (jenis === 'mutasi-stok') {
      const conds = ['1=1'];
      const params = [];
      if (start_date) {
        conds.push('DATE(m.created_at) >= ?');
        params.push(start_date);
      }
      if (end_date) {
        conds.push('DATE(m.created_at) <= ?');
        params.push(end_date);
      }
      if (q) {
        conds.push('(o.nama_obat LIKE ? OR COALESCE(m.referensi, "") LIKE ? OR m.jenis_mutasi LIKE ?)');
        params.push(`%${q}%`, `%${q}%`, `%${q}%`);
      }
      const [data] = await db.query(
        `SELECT m.*, o.kode_obat, o.nama_obat, o.satuan, u.nama_lengkap AS petugas
         FROM mutasi_stok m
         JOIN obat o ON m.id_obat = o.id_obat
         LEFT JOIN users u ON m.id_user = u.id_user
         WHERE ${conds.join(' AND ')}
         ORDER BY m.id_mutasi DESC`,
        params
      );
      rows = data;
      summary = {
        total_mutasi: rows.length,
        total_masuk: rows.filter((r) => r.jenis_mutasi === 'MASUK' || r.jenis_mutasi === 'RETUR_RESEP').reduce((a, b) => a + Number(b.jumlah), 0),
        total_keluar: rows.filter((r) => r.jenis_mutasi === 'KELUAR_RESEP').reduce((a, b) => a + Number(b.jumlah), 0),
      };
    } else if (jenis === 'okupansi-ranap') {
      const conds = ['1=1'];
      const params = [];
      if (start_date) {
        conds.push('ri.tgl_masuk >= ?');
        params.push(start_date);
      }
      if (end_date) {
        conds.push('ri.tgl_masuk <= ?');
        params.push(end_date);
      }
      if (q) {
        conds.push('(p.nama_pasien LIKE ? OR p.no_rm LIKE ? OR r.nama_ruangan LIKE ?)');
        params.push(`%${q}%`, `%${q}%`, `%${q}%`);
      }
      const [data] = await db.query(
        `SELECT ri.*, p.no_rm, p.nama_pasien, d.nama_dokter,
                r.nama_ruangan, r.kelas, r.tarif_per_hari,
                GREATEST(1, DATEDIFF(COALESCE(ri.tgl_keluar, CURDATE()), ri.tgl_masuk)) AS lama_rawat,
                (GREATEST(1, DATEDIFF(COALESCE(ri.tgl_keluar, CURDATE()), ri.tgl_masuk)) * r.tarif_per_hari) AS total_biaya_kamar
         FROM rawat_inap ri
         JOIN kunjungan k ON ri.id_kunjungan = k.id_kunjungan
         JOIN pasien p ON k.id_pasien = p.id_pasien
         JOIN dokter d ON k.id_dokter = d.id_dokter
         JOIN ruangan r ON ri.id_ruangan = r.id_ruangan
         WHERE ${conds.join(' AND ')}
         ORDER BY ri.id_rawat_inap DESC`,
        params
      );
      rows = data;
      summary = {
        total_admisi: rows.length,
        masih_dirawat: rows.filter((r) => !r.tgl_keluar).length,
        total_hari_rawat: rows.reduce((a, b) => a + Number(b.lama_rawat || 0), 0),
        estimasi_pendapatan_kamar: rows.reduce((a, b) => a + Number(b.total_biaya_kamar || 0), 0),
      };
    } else if (jenis === 'keuangan' || jenis === 'transaksi-pembayaran') {
      const conds = ['1=1'];
      const params = [];
      if (start_date) {
        conds.push('DATE(pb.tgl_bayar) >= ?');
        params.push(start_date);
      }
      if (end_date) {
        conds.push('DATE(pb.tgl_bayar) <= ?');
        params.push(end_date);
      }
      if (q) {
        conds.push('(p.nama_pasien LIKE ? OR p.no_rm LIKE ? OR COALESCE(pb.no_invoice, "") LIKE ? OR pb.metode LIKE ?)');
        params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
      }
      const [data] = await db.query(
        `SELECT pb.*, p.no_rm, p.nama_pasien, k.no_registrasi, k.jenis_kunjungan,
                pl.nama_poli, d.nama_dokter, u.nama_lengkap AS kasir
         FROM pembayaran pb
         JOIN kunjungan k ON pb.id_kunjungan = k.id_kunjungan
         JOIN pasien p ON k.id_pasien = p.id_pasien
         JOIN poliklinik pl ON k.id_poli = pl.id_poli
         JOIN dokter d ON k.id_dokter = d.id_dokter
         LEFT JOIN users u ON pb.id_user = u.id_user
         WHERE ${conds.join(' AND ')}
         ORDER BY pb.tgl_bayar DESC, pb.id_pembayaran DESC`,
        params
      );
      rows = data;
      const validRows = rows.filter((r) => r.status === 'Lunas' || r.status === 'Sebagian');
      summary = {
        total_transaksi: rows.length,
        total_penerimaan: validRows.reduce(
          (a, b) => a + (Number(b.jumlah_dibayar) > 0 ? Number(b.jumlah_dibayar) - Number(b.kembalian || 0) : Number(b.total_biaya || 0)),
          0
        ),
        tunai: validRows.filter((r) => r.metode === 'Tunai').reduce((a, b) => a + Number(b.total_biaya || 0), 0),
        non_tunai_jaminan: validRows.filter((r) => r.metode !== 'Tunai').reduce((a, b) => a + Number(b.total_biaya || 0), 0),
      };
    } else if (jenis === 'piutang') {
      const [unpaidVisits] = await db.query(`
        SELECT k.id_kunjungan
        FROM kunjungan k
        WHERE k.status != 'Batal'
          AND NOT EXISTS (
            SELECT 1 FROM pembayaran pb
            WHERE pb.id_kunjungan = k.id_kunjungan AND pb.status = 'Lunas'
          )
        ORDER BY k.tgl_kunjungan DESC
      `);
      const list = [];
      for (const uv of unpaidVisits) {
        const bill = await calculateVisitBilling(db, uv.id_kunjungan);
        if (bill && !bill.cancelled && bill.sisa_tagihan > 0) {
          const item = {
            id_kunjungan: bill.visit.id_kunjungan,
            no_registrasi: bill.visit.no_registrasi,
            tgl_kunjungan: bill.visit.tgl_kunjungan,
            no_rm: bill.visit.no_rm,
            nama_pasien: bill.visit.nama_pasien,
            nama_poli: bill.visit.nama_poli,
            nama_dokter: bill.visit.nama_dokter,
            total_tagihan: bill.total_tagihan,
            sudah_dibayar: bill.sudah_dibayar,
            sisa_tagihan: bill.sisa_tagihan,
            status_tagihan: bill.status_tagihan,
          };
          const matchQ =
            !q ||
            item.nama_pasien.toLowerCase().includes(q.toLowerCase()) ||
            item.no_rm.toLowerCase().includes(q.toLowerCase());
          const matchStart = !start_date || String(item.tgl_kunjungan).slice(0, 10) >= start_date;
          const matchEnd = !end_date || String(item.tgl_kunjungan).slice(0, 10) <= end_date;
          if (matchQ && matchStart && matchEnd) {
            list.push(item);
          }
        }
      }
      rows = list;
      summary = {
        jumlah_tagihan_terbuka: rows.length,
        total_piutang: rows.reduce((a, b) => a + Number(b.sisa_tagihan || 0), 0),
      };
    } else {
      return res.status(400).json({ message: 'Kategori laporan tidak ditemukan.' });
    }

    const total = rows.length;
    const paginated = rows.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    res.json({
      jenis,
      summary,
      total,
      page: pageNum,
      limit: limitNum,
      data: paginated,
      all_data: rows,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
