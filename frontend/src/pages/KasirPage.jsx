import { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import {
  PageHeader,
  Toast,
  StatusText,
  Modal,
  EmptyState,
  DataTable,
  FilterBar,
  FormField,
  FormSection,
  Button,
  PaginationBar,
  PatientRmButton,
} from '../components/ui';
import { formatRupiah, formatDateTime } from '../utils/format';

export default function KasirPage({ onOpenPatientProfile, onQuickDocument }) {
  const [unpaidVisits, setUnpaidVisits] = useState([]);
  const [pembayaran, setPembayaran] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedVisitId, setSelectedVisitId] = useState('');
  const [billingDetail, setBillingDetail] = useState(null);
  const [notif, setNotif] = useState(null);

  const [metode, setMetode] = useState('Tunai');
  const [jumlahDibayar, setJumlahDibayar] = useState('');
  const [catatanKasir, setCatatanKasir] = useState('');

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const [refundModal, setRefundModal] = useState(null);
  const [refundReason, setRefundReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [unpaidRes, payRes] = await Promise.all([
        api.get('/pembayaran/belum-lunas'),
        api.get('/pembayaran', { params: { q: search || undefined } }),
      ]);
      setUnpaidVisits(unpaidRes.data);
      setPembayaran(payRes.data);
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal memuat data kasir & pembayaran.';
      setLoadError(msg);
      setNotif({ type: 'err', text: msg });
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loadBillingBreakdown = async (idKunjungan) => {
    setSelectedVisitId(String(idKunjungan));
    if (!idKunjungan) {
      setBillingDetail(null);
      setJumlahDibayar('');
      return;
    }
    try {
      const res = await api.get(`/pembayaran/tagihan/${idKunjungan}`);
      setBillingDetail(res.data);
      setJumlahDibayar(String(res.data.sisa_tagihan || 0));
    } catch (err) {
      setBillingDetail(null);
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menghitung rincian tagihan.' });
    }
  };

  const handleBayar = async (e) => {
    e.preventDefault();
    if (!selectedVisitId) return;
    try {
      const res = await api.post('/pembayaran', {
        id_kunjungan: Number(selectedVisitId),
        metode,
        jumlah_dibayar: Number(jumlahDibayar),
        catatan_kasir: catatanKasir,
      });
      setNotif({ type: 'ok', text: res.data.message });
      setSelectedVisitId('');
      setBillingDetail(null);
      setJumlahDibayar('');
      setCatatanKasir('');
      loadData();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal memproses transaksi pembayaran.' });
    }
  };

  const submitRefund = async (e) => {
    e.preventDefault();
    if (!refundModal) return;
    try {
      const res = await api.patch(`/pembayaran/${refundModal.id_pembayaran}/status`, {
        status: refundModal.nextStatus,
        catatan_kasir: refundReason,
      });
      setNotif({ type: 'ok', text: res.data.message });
      setRefundModal(null);
      setRefundReason('');
      loadData();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal memperbarui status pembayaran.' });
    }
  };

  const sisa = billingDetail?.sisa_tagihan || 0;
  const nominalInput = Number(jumlahDibayar || 0);
  const estimasiKembalian = metode === 'Tunai' && nominalInput > sisa ? nominalInput - sisa : 0;
  const paged = pembayaran.slice((page - 1) * limit, page * limit);

  const paymentColumns = [
    {
      key: 'invoice',
      label: 'No. invoice',
      cellClassName: 'tabular-nums font-medium whitespace-nowrap',
      render: (pb) => pb.no_invoice || `INV-#${pb.id_pembayaran}`,
    },
    {
      key: 'waktu',
      label: 'Waktu bayar',
      cellClassName: 'tabular-nums whitespace-nowrap text-[var(--text-secondary)]',
      render: (pb) => formatDateTime(pb.tgl_bayar),
    },
    {
      key: 'pasien',
      label: 'Pasien',
      render: (pb) => (
        <div>
          <PatientRmButton
            idPasien={pb.id_pasien}
            noRm={pb.no_rm}
            onSelectPatient={onOpenPatientProfile}
          />
          <div className="font-medium text-[var(--text-primary)]">{pb.nama_pasien}</div>
        </div>
      ),
    },
    {
      key: 'total',
      label: 'Total tagihan',
      align: 'right',
      render: (pb) => <span className="font-medium">{formatRupiah(pb.total_biaya)}</span>,
    },
    {
      key: 'dibayar',
      label: 'Dibayar / metode',
      align: 'right',
      render: (pb) => (
        <div>
          <div className="font-semibold text-[var(--accent)]">
            {formatRupiah(Number(pb.jumlah_dibayar) > 0 ? pb.jumlah_dibayar : pb.total_biaya)}
          </div>
          <div className="text-[12px] text-[var(--text-secondary)]">{pb.metode}</div>
        </div>
      ),
    },
    {
      key: 'kasir',
      label: 'Petugas kasir',
      render: (pb) => pb.kasir || '-',
    },
    {
      key: 'status',
      label: 'Status',
      render: (pb) => <StatusText status={pb.status} />,
    },
    {
      key: 'aksi',
      label: 'Cetak & aksi',
      align: 'right',
      render: (pb) => (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {onQuickDocument && pb.status !== 'Batal' && (
            <>
              <Button
                variant="secondary"
                onClick={() =>
                  onQuickDocument({
                    jenis_dokumen: 'KWITANSI',
                    id_pembayaran: pb.id_pembayaran,
                    id_kunjungan: pb.id_kunjungan,
                    id_pasien: pb.id_pasien,
                  })
                }
              >
                Kwitansi
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  onQuickDocument({
                    jenis_dokumen: 'INVOICE',
                    id_kunjungan: pb.id_kunjungan,
                    id_pasien: pb.id_pasien,
                  })
                }
              >
                Invoice
              </Button>
            </>
          )}
          {(pb.status === 'Lunas' || pb.status === 'Sebagian') && (
            <Button
              variant="danger"
              onClick={() => {
                setRefundModal({ ...pb, nextStatus: 'Refund' });
                setRefundReason('');
              }}
            >
              Refund / batal
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Kasir & pembayaran"
        subtitle={`Perhitungan tagihan konsultasi, tindakan, farmasi, dan rawat inap (${unpaidVisits.length} menunggu pelunasan)`}
      />

      {notif && <Toast type={notif.type} message={notif.text} onClose={() => setNotif(null)} />}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Unpaid Visits Queue */}
        <div className="lg:col-span-5 space-y-2 max-h-[420px] lg:max-h-[calc(100vh-240px)] overflow-y-auto pr-1">
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)] pb-1">
            Daftar tagihan belum lunas ({unpaidVisits.length})
          </h2>

          {unpaidVisits.length === 0 ? (
            <EmptyState
              title="Tidak ada tagihan tertunda"
              description="Seluruh kunjungan pasien yang aktif atau selesai telah dilunasi."
            />
          ) : (
            <div className="space-y-2">
              {unpaidVisits.map((uv) => {
                const selected = String(uv.id_kunjungan) === String(selectedVisitId);
                return (
                  <button
                    key={uv.id_kunjungan}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => loadBillingBreakdown(uv.id_kunjungan)}
                    className={`w-full text-left p-3.5 rounded-[4px] border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] border-l-[3px] border-l-[var(--accent)]'
                        : 'bg-[var(--bg-page)] border-[var(--border-divider)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold tabular-nums text-[var(--text-primary)]">
                        {uv.no_registrasi || `Kunjungan #${uv.id_kunjungan}`}
                      </span>
                      <StatusText status={uv.status_tagihan} />
                    </div>
                    <p className="text-[14px] font-medium text-[var(--text-primary)] mt-1">
                      {uv.nama_pasien}{' '}
                      <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">({uv.no_rm})</span>
                    </p>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                      {uv.nama_poli} · {uv.nama_dokter}
                    </p>
                    <div className="flex items-center justify-between pt-2 mt-2 border-t border-[var(--border-row)] text-[13px] tabular-nums">
                      <span className="text-[var(--text-secondary)]">Sisa tagihan:</span>
                      <span className="font-semibold text-[var(--danger)]">{formatRupiah(uv.sisa_tagihan)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Itemized Invoice & Payment Form */}
        <div className="lg:col-span-7 space-y-6">
          {!billingDetail ? (
            <EmptyState
              title="Pilih kunjungan pasien di sebelah kiri"
              description="Rincian biaya konsultasi, tindakan medis, obat resep, dan kamar rawat inap akan ditampilkan di sini."
            />
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-divider)]">
                <div>
                  <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                    Rincian tagihan — {billingDetail.visit.nama_pasien} ({billingDetail.visit.no_rm})
                  </h2>
                  <p className="text-[13px] text-[var(--text-secondary)] tabular-nums mt-0.5">
                    {billingDetail.visit.no_registrasi} · {billingDetail.visit.nama_poli} ({billingDetail.visit.nama_dokter})
                  </p>
                </div>
                {onQuickDocument && (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      onQuickDocument({
                        jenis_dokumen: 'INVOICE',
                        id_kunjungan: billingDetail.visit.id_kunjungan,
                        id_pasien: billingDetail.visit.id_pasien,
                      })
                    }
                  >
                    Pratinjau invoice
                  </Button>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--text-primary)] text-[12px] font-medium text-[var(--text-secondary)]">
                      <th className="py-2.5 px-3">Komponen layanan</th>
                      <th className="py-2.5 px-3 text-right">Nominal (Rp)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-row)] text-[14px]">
                    <tr>
                      <td className="py-3 px-3">
                        <div className="font-medium text-[var(--text-primary)]">Administrasi &amp; jasa konsultasi medis</div>
                        <div className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                          Poli ({formatRupiah(billingDetail.rincian.tarif_poli)}) + Dokter ({formatRupiah(billingDetail.rincian.tarif_dokter)}) + Adm ({formatRupiah(billingDetail.rincian.biaya_admin)})
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-medium">
                        {formatRupiah(billingDetail.rincian.biaya_konsultasi)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-3">
                        <div className="font-medium text-[var(--text-primary)]">Tindakan medis klinis</div>
                        <div className="text-[12px] text-[var(--text-secondary)]">
                          {billingDetail.visit.tindakan || 'Tidak ada tindakan tambahan'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-medium">
                        {formatRupiah(billingDetail.rincian.biaya_tindakan)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-3">
                        <div className="font-medium text-[var(--text-primary)]">Resep &amp; obat farmasi</div>
                        {billingDetail.rincian.rincian_obat.length > 0 ? (
                          <ul className="text-[12px] text-[var(--text-secondary)] mt-0.5 space-y-0.5 tabular-nums">
                            {billingDetail.rincian.rincian_obat.map((ob) => (
                              <li key={ob.id_detail}>
                                · {ob.nama_obat} ({ob.jumlah} {ob.satuan} × {formatRupiah(ob.harga)})
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <div className="text-[12px] text-[var(--text-secondary)]">Tidak ada transaksi obat</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-medium">
                        {formatRupiah(billingDetail.rincian.biaya_obat)}
                      </td>
                    </tr>
                    {billingDetail.rincian.biaya_rawat_inap > 0 && (
                      <tr>
                        <td className="py-3 px-3">
                          <div className="font-medium text-[var(--text-primary)]">Akomodasi kamar rawat inap</div>
                          {billingDetail.rincian.rincian_rawat_inap.map((ri) => (
                            <div key={ri.id_rawat_inap} className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                              · {ri.nama_ruangan} (Kelas {ri.kelas}): {ri.durasi_hari} hari × {formatRupiah(ri.tarif_per_hari)}
                            </div>
                          ))}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums font-medium">
                          {formatRupiah(billingDetail.rincian.biaya_rawat_inap)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot className="border-t-2 border-[var(--text-primary)] tabular-nums">
                    <tr>
                      <td className="py-2.5 px-3 text-[13px] text-[var(--text-secondary)]">Total tagihan keseluruhan</td>
                      <td className="py-2.5 px-3 text-right text-[14px] font-semibold">
                        {formatRupiah(billingDetail.total_tagihan)}
                      </td>
                    </tr>
                    {billingDetail.sudah_dibayar > 0 && (
                      <tr>
                        <td className="py-1.5 px-3 text-[13px] text-[var(--accent)]">Telah dibayar sebelumnya</td>
                        <td className="py-1.5 px-3 text-right text-[13px] text-[var(--accent)]">
                          − {formatRupiah(billingDetail.sudah_dibayar)}
                        </td>
                      </tr>
                    )}
                    <tr className="border-t border-[var(--border-divider)] bg-[var(--warning-soft)]">
                      <td className="py-3 px-3 text-[14px] font-semibold text-[var(--text-primary)]">
                        Sisa tagihan harus dibayar
                      </td>
                      <td className="py-3 px-3 text-right text-[20px] font-semibold text-[var(--warning-text)]">
                        {formatRupiah(billingDetail.sisa_tagihan)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <form onSubmit={handleBayar} className="pt-2">
                <FormSection title="Pembayaran">
                  <FormField label="Metode pembayaran" htmlFor="kasir-metode" required>
                    <select
                      id="kasir-metode"
                      value={metode}
                      onChange={(e) => {
                        const m = e.target.value;
                        setMetode(m);
                        if (m !== 'Tunai' && billingDetail) {
                          setJumlahDibayar(String(billingDetail.sisa_tagihan));
                        }
                      }}
                      className="mc-input"
                    >
                      <option value="Tunai">Tunai (cash)</option>
                      <option value="Debit">Kartu debit / EDC</option>
                      <option value="Transfer">Transfer bank / QRIS</option>
                      <option value="BPJS">Jaminan BPJS Kesehatan</option>
                      <option value="Asuransi">Asuransi rekanan</option>
                    </select>
                  </FormField>

                  <FormField
                    label="Nominal diterima (Rp)"
                    htmlFor="kasir-nominal"
                    required
                    hint={
                      estimasiKembalian > 0
                        ? `Kembalian tunai: ${formatRupiah(estimasiKembalian)}`
                        : nominalInput > 0 && nominalInput < sisa
                          ? 'Dicatat sebagai pembayaran sebagian (termin)'
                          : ''
                    }
                  >
                    <input
                      id="kasir-nominal"
                      type="number"
                      min="1"
                      value={jumlahDibayar}
                      onChange={(e) => setJumlahDibayar(e.target.value)}
                      className="mc-input tabular-nums"
                      required
                    />
                  </FormField>

                  <FormField label="Catatan kasir / nomor referensi" htmlFor="kasir-catatan">
                    <input
                      id="kasir-catatan"
                      value={catatanKasir}
                      onChange={(e) => setCatatanKasir(e.target.value)}
                      className="mc-input"
                      placeholder="No. SEP / No. Ref EDC"
                    />
                  </FormField>

                  <div className="pt-2">
                    <Button type="submit" variant="primary">
                      Proses pembayaran &amp; terbitkan invoice
                    </Button>
                  </div>
                </FormSection>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Payment History Table */}
      <section className="space-y-4">
        <FilterBar>
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Riwayat transaksi pembayaran kasir
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Daftar seluruh invoice, pembayaran bertahap, pelunasan, dan cetak kwitansi.
            </p>
          </div>
          <FormField label="Cari transaksi" htmlFor="kasir-search">
            <input
              id="kasir-search"
              type="text"
              placeholder="Cari No. invoice, No. RM, pasien"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="mc-input w-full sm:w-[260px]"
            />
          </FormField>
        </FilterBar>

        <DataTable
          caption="Riwayat transaksi pembayaran kasir"
          columns={paymentColumns}
          rows={paged}
          keyField="id_pembayaran"
          loading={loading}
          error={loadError}
          onRetry={loadData}
          emptyTitle="Belum ada riwayat transaksi pembayaran"
          maxHeight="max-h-[460px]"
        />

        <PaginationBar page={page} total={pembayaran.length} limit={limit} onPageChange={setPage} />
      </section>

      <Modal
        open={Boolean(refundModal)}
        title={`Otorisasi refund / pembatalan transaksi (${refundModal?.no_invoice || ''})`}
        onClose={() => setRefundModal(null)}
        maxWidth="max-w-md"
      >
        {refundModal && (
          <form onSubmit={submitRefund} className="space-y-4">
            <FormSection>
              <FormField label="Tindakan koreksi kasir" htmlFor="ref-status">
                <select
                  id="ref-status"
                  value={refundModal.nextStatus}
                  onChange={(e) => setRefundModal({ ...refundModal, nextStatus: e.target.value })}
                  className="mc-input"
                >
                  <option value="Refund">Refund (pengembalian dana resmi)</option>
                  <option value="Batal">Batal (void kesalahan input)</option>
                </select>
              </FormField>
              <FormField label="Alasan otorisasi" htmlFor="ref-reason" required>
                <input
                  id="ref-reason"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  className="mc-input"
                  placeholder="Contoh: Koreksi klaim jaminan asuransi pasien"
                  required
                />
              </FormField>
            </FormSection>
            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-divider)]">
              <Button variant="secondary" onClick={() => setRefundModal(null)}>
                Tutup
              </Button>
              <Button type="submit" variant="danger">
                Konfirmasi perubahan status
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
