import { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import {
  PageHeader,
  Toast,
  StatusText,
  StatStrip,
  DataTable,
  FormField,
  Button,
  PaginationBar,
  PatientRmButton,
} from '../components/ui';
import { formatDate, formatDateTime, formatRupiah, exportRowsToExcelCsv } from '../utils/format';

const REPORT_CATEGORIES = [
  { id: 'registrasi-pasien', label: '1. Laporan registrasi pasien' },
  { id: 'kunjungan-rajal', label: '2. Laporan kunjungan rawat jalan & IGD' },
  { id: 'aktivitas-dokter', label: '3. Laporan aktivitas dokter' },
  { id: 'aktivitas-poliklinik', label: '4. Laporan aktivitas poliklinik' },
  { id: 'inventori-obat', label: '5. Laporan inventori & nilai obat' },
  { id: 'mutasi-stok', label: '6. Laporan mutasi stok farmasi' },
  { id: 'okupansi-ranap', label: '7. Laporan okupansi rawat inap' },
  { id: 'keuangan', label: '8. Laporan transaksi keuangan' },
  { id: 'piutang', label: '9. Laporan tagihan belum lunas (piutang)' },
];

export default function LaporanPage({ onOpenPatientProfile }) {
  const [jenis, setJenis] = useState('kunjungan-rajal');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [idDokter, setIdDokter] = useState('');
  const [idPoli, setIdPoli] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const limit = 15;

  const [dokterList, setDokterList] = useState([]);
  const [poliList, setPoliList] = useState([]);
  const [report, setReport] = useState({ summary: {}, total: 0, data: [], all_data: [] });
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [notif, setNotif] = useState(null);

  useEffect(() => {
    Promise.all([api.get('/dokter'), api.get('/dokter/poliklinik')])
      .then(([dRes, pRes]) => {
        setDokterList(dRes.data);
        setPoliList(pRes.data);
      })
      .catch(() => {});
  }, []);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.get(`/laporan/${jenis}`, {
        params: {
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          id_dokter: idDokter || undefined,
          id_poli: idPoli || undefined,
          q: search || undefined,
          page,
          limit,
        },
      });
      setReport(res.data);
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal memuat laporan.';
      setLoadError(msg);
      setNotif({ type: 'err', text: msg });
    } finally {
      setLoading(false);
    }
  }, [jenis, startDate, endDate, idDokter, idPoli, search, page]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const getColumns = () => {
    switch (jenis) {
      case 'registrasi-pasien':
        return [
          { label: 'No. RM', accessor: 'no_rm' },
          { label: 'NIK', accessor: 'nik' },
          { label: 'Nama pasien', accessor: 'nama_pasien' },
          { label: 'Gender', accessor: 'jenis_kelamin' },
          { label: 'Gol. darah', accessor: 'gol_darah' },
          { label: 'Tgl daftar', accessor: (r) => formatDate(r.tgl_daftar) },
          { label: 'Total kunjungan', accessor: 'total_kunjungan', align: 'right' },
        ];
      case 'kunjungan-rajal':
        return [
          { label: 'No. registrasi', accessor: (r) => r.no_registrasi || `#${r.id_kunjungan}` },
          { label: 'Tanggal', accessor: (r) => formatDateTime(r.tgl_kunjungan) },
          { label: 'No. RM', accessor: 'no_rm' },
          { label: 'Nama pasien', accessor: 'nama_pasien' },
          { label: 'Poliklinik', accessor: 'nama_poli' },
          { label: 'Dokter', accessor: 'nama_dokter' },
          { label: 'Jenis', accessor: 'jenis_kunjungan' },
          { label: 'Status', accessor: 'status' },
        ];
      case 'aktivitas-dokter':
        return [
          { label: 'Nama dokter', accessor: 'nama_dokter' },
          { label: 'No. STR', accessor: 'no_str' },
          { label: 'Spesialisasi', accessor: 'spesialisasi' },
          { label: 'Poliklinik', accessor: 'nama_poli' },
          { label: 'Pasien ditangani', accessor: 'total_pasien_ditangani', align: 'right' },
          { label: 'Selesai', accessor: 'kunjungan_selesai', align: 'right' },
          { label: 'RM terisi', accessor: 'rekam_medis_diisi', align: 'right' },
          { label: 'Resep', accessor: 'resep_diterbitkan', align: 'right' },
        ];
      case 'aktivitas-poliklinik':
        return [
          { label: 'Kode', accessor: 'kode_poli' },
          { label: 'Nama poliklinik', accessor: 'nama_poli' },
          { label: 'Lokasi', accessor: 'lokasi' },
          { label: 'Tarif konsultasi', accessor: (r) => formatRupiah(r.tarif_konsultasi), align: 'right' },
          { label: 'Dokter aktif', accessor: 'jumlah_dokter', align: 'right' },
          { label: 'Total kunjungan', accessor: 'total_kunjungan', align: 'right' },
          { label: 'Antrian aktif', accessor: 'antrian_aktif', align: 'right' },
        ];
      case 'inventori-obat':
        return [
          { label: 'Kode', accessor: 'kode_obat' },
          { label: 'Nama obat', accessor: 'nama_obat' },
          { label: 'Kategori', accessor: 'kategori' },
          { label: 'Stok', accessor: (r) => `${r.stok} ${r.satuan}`, align: 'right' },
          { label: 'Min. stok', accessor: 'stok_minimum', align: 'right' },
          { label: 'Harga jual', accessor: (r) => formatRupiah(r.harga), align: 'right' },
          { label: 'Nilai aset beli', accessor: (r) => formatRupiah(r.nilai_aset_beli), align: 'right' },
          { label: 'Status', accessor: 'status_stok' },
        ];
      case 'mutasi-stok':
        return [
          { label: 'Waktu', accessor: (r) => formatDateTime(r.created_at) },
          { label: 'Nama obat', accessor: 'nama_obat' },
          { label: 'Jenis mutasi', accessor: 'jenis_mutasi' },
          { label: 'Jumlah', accessor: (r) => `${r.jumlah} ${r.satuan}`, align: 'right' },
          { label: 'Saldo', accessor: (r) => `${r.stok_sebelum} → ${r.stok_sesudah}`, align: 'right' },
          { label: 'Referensi', accessor: (r) => r.referensi || '-' },
          { label: 'Keterangan', accessor: 'keterangan' },
        ];
      case 'okupansi-ranap':
        return [
          { label: 'No. RM', accessor: 'no_rm' },
          { label: 'Nama pasien', accessor: 'nama_pasien' },
          { label: 'Ruangan', accessor: (r) => `${r.nama_ruangan} (Kls ${r.kelas})` },
          { label: 'Tgl masuk', accessor: (r) => formatDate(r.tgl_masuk) },
          { label: 'Tgl keluar', accessor: (r) => (r.tgl_keluar ? formatDate(r.tgl_keluar) : 'Masih dirawat') },
          { label: 'Lama rawat (hr)', accessor: 'lama_rawat', align: 'right' },
          { label: 'Biaya kamar', accessor: (r) => formatRupiah(r.total_biaya_kamar), align: 'right' },
        ];
      case 'keuangan':
        return [
          { label: 'No. invoice', accessor: (r) => r.no_invoice || `#${r.id_pembayaran}` },
          { label: 'Tanggal', accessor: (r) => formatDateTime(r.tgl_bayar) },
          { label: 'No. RM', accessor: 'no_rm' },
          { label: 'Nama pasien', accessor: 'nama_pasien' },
          { label: 'Metode', accessor: 'metode' },
          { label: 'Total biaya', accessor: (r) => formatRupiah(r.total_biaya), align: 'right' },
          { label: 'Status', accessor: 'status' },
          { label: 'Kasir', accessor: (r) => r.kasir || '-' },
        ];
      case 'piutang':
        return [
          { label: 'No. reg', accessor: 'no_registrasi' },
          { label: 'Tanggal', accessor: (r) => formatDateTime(r.tgl_kunjungan) },
          { label: 'No. RM', accessor: 'no_rm' },
          { label: 'Nama pasien', accessor: 'nama_pasien' },
          { label: 'Poli', accessor: 'nama_poli' },
          { label: 'Total tagihan', accessor: (r) => formatRupiah(r.total_tagihan), align: 'right' },
          { label: 'Sisa tagihan', accessor: (r) => formatRupiah(r.sisa_tagihan), align: 'right' },
          { label: 'Status', accessor: 'status_tagihan' },
        ];
      default:
        return [];
    }
  };

  const columns = getColumns();
  const activeLabel = REPORT_CATEGORIES.find((c) => c.id === jenis)?.label || 'Laporan';

  const handleExportExcel = () => {
    exportRowsToExcelCsv(
      `medcore_laporan_${jenis}_${new Date().toISOString().slice(0, 10)}.csv`,
      columns,
      report.all_data || report.data || []
    );
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const summaryItems = Object.entries(report.summary || {}).map(([k, v]) => {
    const isMoney = /pendapatan|penerimaan|aset|jual|piutang|tunai|biaya/i.test(k);
    const labelRaw = k.replace(/_/g, ' ');
    const label = labelRaw.charAt(0).toUpperCase() + labelRaw.slice(1);
    return {
      key: k,
      label,
      value: isMoney ? formatRupiah(v) : Number(v).toLocaleString('id-ID'),
    };
  });

  const tableColumns = columns.map((c) => ({
    key: c.label,
    label: c.label,
    align: c.align,
    render: (row) => {
      const val = typeof c.accessor === 'function' ? c.accessor(row) : row[c.accessor];
      if (c.accessor === 'no_rm' && row.id_pasien) {
        return (
          <PatientRmButton
            idPasien={row.id_pasien}
            noRm={val}
            onSelectPatient={onOpenPatientProfile}
          />
        );
      }
      if (
        c.accessor === 'status' ||
        c.accessor === 'status_stok' ||
        c.accessor === 'status_tagihan' ||
        c.accessor === 'jenis_mutasi'
      ) {
        return <StatusText status={val} />;
      }
      return val ?? '-';
    },
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan & analitik"
        subtitle={`Rekap data operasional rumah sakit (${report.total || 0} baris data)`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleExportExcel}>
              Ekspor Excel (CSV)
            </Button>
            <Button variant="primary" onClick={handlePrintPdf}>
              Cetak / simpan PDF
            </Button>
          </div>
        }
      />

      {notif && <Toast type={notif.type} message={notif.text} onClose={() => setNotif(null)} />}

      <section className="space-y-3 pb-4 border-b border-[var(--border-divider)] no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <FormField label="Pilih jenis laporan" htmlFor="lap-jenis" className="lg:col-span-2">
            <select
              id="lap-jenis"
              value={jenis}
              onChange={(e) => {
                setJenis(e.target.value);
                setPage(1);
              }}
              className="mc-input"
            >
              {REPORT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Dari tanggal" htmlFor="lap-start">
            <input
              id="lap-start"
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="mc-input"
            />
          </FormField>

          <FormField label="Sampai tanggal" htmlFor="lap-end">
            <input
              id="lap-end"
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="mc-input"
            />
          </FormField>

          <FormField label="Poliklinik" htmlFor="lap-poli">
            <select
              id="lap-poli"
              value={idPoli}
              onChange={(e) => {
                setIdPoli(e.target.value);
                setPage(1);
              }}
              className="mc-input"
            >
              <option value="">Semua poli</option>
              {poliList.map((p) => (
                <option key={p.id_poli} value={p.id_poli}>{p.nama_poli}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Dokter" htmlFor="lap-dokter">
            <select
              id="lap-dokter"
              value={idDokter}
              onChange={(e) => {
                setIdDokter(e.target.value);
                setPage(1);
              }}
              className="mc-input"
            >
              <option value="">Semua dokter</option>
              {dokterList.map((d) => (
                <option key={d.id_dokter} value={d.id_dokter}>{d.nama_dokter}</option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <FormField label="Cari pada laporan" htmlFor="lap-search" className="w-full sm:w-[320px]">
            <input
              id="lap-search"
              placeholder="Cari kata kunci pada laporan ini"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="mc-input"
            />
          </FormField>
          <Button
            variant="secondary"
            onClick={() => {
              setStartDate('');
              setEndDate('');
              setIdDokter('');
              setIdPoli('');
              setSearch('');
              setPage(1);
            }}
          >
            Reset semua filter
          </Button>
        </div>
      </section>

      {summaryItems.length > 0 && <StatStrip items={summaryItems} />}

      <section className="space-y-4">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{activeLabel}</h2>

        <DataTable
          caption={activeLabel}
          columns={tableColumns}
          rows={report.data || []}
          keyField={(_, idx) => idx}
          loading={loading}
          error={loadError}
          onRetry={fetchReport}
          loadingLabel="Menghasilkan laporan..."
          emptyTitle="Data laporan kosong untuk filter yang dipilih"
          dense
        />

        <PaginationBar page={page} total={report.total || 0} limit={limit} onPageChange={setPage} />
      </section>
    </div>
  );
}
