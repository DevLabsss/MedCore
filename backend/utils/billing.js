async function calculateVisitBilling(conn, id_kunjungan) {
  const [visits] = await conn.query(
    `SELECT k.*,
            p.no_rm, p.nik, p.nama_pasien, p.alamat, p.no_hp,
            d.nama_dokter, d.spesialisasi, d.tarif_dokter,
            pl.nama_poli, pl.kode_poli, pl.tarif_konsultasi,
            rm.id_rekam, rm.diagnosa, rm.tindakan, rm.biaya_tindakan AS rm_biaya_tindakan
     FROM kunjungan k
     JOIN pasien p ON k.id_pasien = p.id_pasien
     JOIN dokter d ON k.id_dokter = d.id_dokter
     JOIN poliklinik pl ON k.id_poli = pl.id_poli
     LEFT JOIN rekam_medis rm ON k.id_kunjungan = rm.id_kunjungan
     WHERE k.id_kunjungan = ?`,
    [id_kunjungan]
  );

  if (visits.length === 0) {
    return null;
  }

  const visit = visits[0];
  if (visit.status === 'Batal') {
    return { visit, cancelled: true };
  }

  // 1. Admin fee from pengaturan_rs + consultation fee from poliklinik & dokter
  const [adminSetting] = await conn.query(
    `SELECT nilai FROM pengaturan_rs WHERE kunci = 'tarif_admin_default' LIMIT 1`
  );
  const biayaAdmin = Number(adminSetting[0]?.nilai || 15000);
  const tarifPoli = Number(visit.tarif_konsultasi || 0);
  const tarifDokter = Number(visit.tarif_dokter || 0);
  const igdSurcharge = visit.jenis_kunjungan === 'IGD' ? 50000 : 0;
  const biaya_konsultasi = biayaAdmin + tarifPoli + tarifDokter + igdSurcharge;

  // 2. Medical procedure fee from rekam_medis / tarif_layanan
  let biaya_tindakan = Number(visit.rm_biaya_tindakan || 0);
  let rincian_tindakan = [];
  if (visit.id_rekam) {
    if (biaya_tindakan > 0) {
      rincian_tindakan.push({
        deskripsi: visit.tindakan || 'Tindakan Medis Klinis',
        biaya: biaya_tindakan,
      });
    } else if (visit.tindakan && visit.tindakan.trim() !== '') {
      // Match against tarif_layanan if exact/partial match exists, otherwise base clinical procedure tariff
      const [tarifRows] = await conn.query(
        `SELECT nama_layanan, tarif FROM tarif_layanan WHERE aktif = 1 AND kategori = 'Tindakan'`
      );
      const lowerTindakan = visit.tindakan.toLowerCase();
      const matched = tarifRows.find((t) =>
        lowerTindakan.includes(t.nama_layanan.toLowerCase().split(' ')[1] || '___')
      );
      biaya_tindakan = matched ? Number(matched.tarif) : 35000;
      rincian_tindakan.push({
        deskripsi: visit.tindakan,
        biaya: biaya_tindakan,
      });
    }
  }

  // 3. Pharmacy / prescription items
  const [obatItems] = await conn.query(
    `SELECT dr.id_detail, r.id_resep, r.no_resep, r.status_resep,
            o.kode_obat, o.nama_obat, o.satuan, o.harga, dr.jumlah, dr.dosis, dr.aturan_pakai,
            (dr.jumlah * o.harga) AS subtotal
     FROM resep r
     JOIN detail_resep dr ON r.id_resep = dr.id_resep
     JOIN obat o ON dr.id_obat = o.id_obat
     WHERE r.id_kunjungan = ? AND r.status_resep != 'Batal'`,
    [id_kunjungan]
  );
  const biaya_obat = obatItems.reduce((acc, item) => acc + Number(item.subtotal || 0), 0);

  // 4. Inpatient room charges
  const [inapRows] = await conn.query(
    `SELECT ri.*, r.nama_ruangan, r.kelas, r.tarif_per_hari,
            GREATEST(1, DATEDIFF(COALESCE(ri.tgl_keluar, CURDATE()), ri.tgl_masuk)) AS durasi_hari
     FROM rawat_inap ri
     JOIN ruangan r ON ri.id_ruangan = r.id_ruangan
     WHERE ri.id_kunjungan = ?`,
    [id_kunjungan]
  );
  const rincian_rawat_inap = inapRows.map((ri) => {
    const hari = Number(ri.durasi_hari || 1);
    const tarif = Number(ri.tarif_per_hari || 0);
    return {
      id_rawat_inap: ri.id_rawat_inap,
      nama_ruangan: ri.nama_ruangan,
      kelas: ri.kelas,
      tgl_masuk: ri.tgl_masuk,
      tgl_keluar: ri.tgl_keluar,
      status_rawat: ri.status_rawat,
      durasi_hari: hari,
      tarif_per_hari: tarif,
      subtotal: hari * tarif,
    };
  });
  const biaya_rawat_inap = rincian_rawat_inap.reduce((acc, r) => acc + r.subtotal, 0);

  const total_tagihan = biaya_konsultasi + biaya_tindakan + biaya_obat + biaya_rawat_inap;

  // 5. Existing payments for this visit
  const [payments] = await conn.query(
    `SELECT pb.*, u.nama_lengkap AS nama_kasir
     FROM pembayaran pb
     LEFT JOIN users u ON pb.id_user = u.id_user
     WHERE pb.id_kunjungan = ?
     ORDER BY pb.id_pembayaran ASC`,
    [id_kunjungan]
  );

  const activePayments = payments.filter((p) => p.status === 'Lunas' || p.status === 'Sebagian');
  const hasFullLunasRecord = activePayments.some((p) => p.status === 'Lunas');

  const rawPaid = activePayments.reduce((acc, p) => {
    const paidVal = Number(p.jumlah_dibayar) > 0 ? Number(p.jumlah_dibayar) - Number(p.kembalian || 0) : Number(p.total_biaya || 0);
    return acc + paidVal;
  }, 0);

  const sudah_dibayar = hasFullLunasRecord ? Math.max(rawPaid, total_tagihan) : rawPaid;
  const sisa_tagihan = hasFullLunasRecord ? 0 : Math.max(0, total_tagihan - sudah_dibayar);

  let status_tagihan = 'Belum Lunas';
  if (hasFullLunasRecord || (total_tagihan > 0 && sisa_tagihan <= 0)) {
    status_tagihan = 'Lunas';
  } else if (sudah_dibayar > 0) {
    status_tagihan = 'Sebagian';
  }

  return {
    visit: {
      id_kunjungan: visit.id_kunjungan,
      no_registrasi: visit.no_registrasi,
      no_antrian: visit.no_antrian,
      tgl_kunjungan: visit.tgl_kunjungan,
      jenis_kunjungan: visit.jenis_kunjungan,
      status_kunjungan: visit.status,
      id_pasien: visit.id_pasien,
      no_rm: visit.no_rm,
      nik: visit.nik,
      nama_pasien: visit.nama_pasien,
      alamat: visit.alamat,
      no_hp: visit.no_hp,
      id_dokter: visit.id_dokter,
      nama_dokter: visit.nama_dokter,
      spesialisasi: visit.spesialisasi,
      nama_poli: visit.nama_poli,
      diagnosa: visit.diagnosa,
      tindakan: visit.tindakan,
    },
    rincian: {
      biaya_admin: biayaAdmin,
      tarif_poli: tarifPoli,
      tarif_dokter: tarifDokter,
      igd_surcharge: igdSurcharge,
      biaya_konsultasi,
      biaya_tindakan,
      rincian_tindakan,
      biaya_obat,
      rincian_obat: obatItems,
      biaya_rawat_inap,
      rincian_rawat_inap,
    },
    total_tagihan,
    sudah_dibayar,
    sisa_tagihan,
    status_tagihan,
    riwayat_pembayaran: payments,
  };
}

module.exports = { calculateVisitBilling };
