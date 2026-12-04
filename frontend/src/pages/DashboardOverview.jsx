import { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import {
  PageHeader,
  StatStrip,
  DataTable,
  FormField,
  Button,
  StatusText,
  LoadingState,
  EmptyState,
  PaginationBar,
  PatientRmButton,
} from '../components/ui';
import { formatRupiah, formatDateTime } from '../utils/format';

export default function DashboardOverview({ onOpenPatientProfile, onNavigate }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard/stats', {
        params: {
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        },
      });
      setStats(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat ringkasan operasional.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading && !stats) {
    return <LoadingState label="Memuat data ringkasan operasional..." />;
  }

  const recentVisits = (stats?.kunjungan_terbaru || []).filter((item) => {
    const q = search.toLowerCase();
    const matchQ =
      !q ||
      String(item.nama_pasien || '').toLowerCase().includes(q) ||
      String(item.no_rm || '').toLowerCase().includes(q) ||
      String(item.nama_poli || '').toLowerCase().includes(q) ||
      String(item.nama_dokter || '').toLowerCase().includes(q) ||
      String(item.no_registrasi || '').toLowerCase().includes(q);
    const matchStatus = !statusFilter || item.status === statusFilter;
    return matchQ && matchStatus;
  });

  const pagedVisits = recentVisits.slice((page - 1) * limit, page * limit);
  const bedCap = Number(stats?.okupansi_ruangan?.total_kapasitas || 0);
  const bedUsed = Number(stats?.okupansi_ruangan?.bed_terisi || 0);

  const paidTotal = Number(stats?.total_pendapatan || 0);
  const unpaidTotal = Number(stats?.estimasi_piutang || 0);
  const combinedTotal = paidTotal + unpaidTotal;
  const paidPct = combinedTotal > 0 ? Math.round((paidTotal / combinedTotal) * 100) : 100;
  const unpaidPct = combinedTotal > 0 ? 100 - paidPct : 0;

  const poliStats = stats?.poli_stats || [];
  const maxPoliCount = Math.max(1, ...poliStats.map((pl) => Number(pl.jumlah || 0)));

  const kritList = stats?.obat_kritis_list || [];
  const stokKritisCount = Number(stats?.stok_kritis ?? kritList.length);
  const kadaluarsaCount = Number(stats?.obat_kadaluarsa_dekat ?? 0);

  const bedSlots = Array.from({ length: Math.min(bedCap, 24) }, (_, idx) => idx < bedUsed);

  const statItems = [
    {
      key: 'rawat-jalan',
      label: 'Rawat jalan aktif',
      value: stats?.rawat_jalan_aktif ?? 0,
      tone: (stats?.rawat_jalan_aktif || 0) > 0 ? 'accent' : 'default',
      description: 'Menunggu, dipanggil, diperiksa',
    },
    {
      key: 'rawat-inap',
      label: 'Rawat inap',
      value: stats?.rawat_inap_aktif ?? 0,
      suffix: `/ ${bedCap} bed`,
      indicator: bedCap > 0 ? (
        <div className="flex flex-wrap gap-1" aria-label={`${bedUsed} dari ${bedCap} bed terisi`}>
          {bedSlots.map((filled, idx) => (
            <span
              key={idx}
              className={`w-2.5 h-2.5 rounded-[2px] border ${
                filled
                  ? 'bg-[var(--accent)] border-[var(--accent)]'
                  : 'bg-[var(--bg-page)] border-[var(--border-input)]'
              }`}
            />
          ))}
        </div>
      ) : null,
      description: bedCap === 0 ? 'Belum ada kapasitas tempat tidur' : undefined,
    },
    {
      key: 'total-kunjungan',
      label: 'Total kunjungan',
      value: stats?.total_kunjungan ?? 0,
      description: `${stats?.rawat_jalan_aktif ?? 0} antrian rawat jalan/IGD aktif`,
    },
    {
      key: 'pasien-terdaftar',
      label: 'Pasien terdaftar',
      value: stats?.total_pasien ?? 0,
      description: 'Rekam medis aktif',
    },
  ];

  const visitColumns = [
    {
      key: 'no_reg',
      label: 'No. reg / antrian',
      render: (row) => (
        <div className="tabular-nums">
          <div className="font-medium text-[var(--text-primary)]">
            {row.no_antrian || `#${row.id_kunjungan}`}
          </div>
          {row.no_registrasi && (
            <div className="text-[12px] text-[var(--text-secondary)]">{row.no_registrasi}</div>
          )}
        </div>
      ),
    },
    {
      key: 'waktu',
      label: 'Waktu',
      cellClassName: 'whitespace-nowrap text-[var(--text-secondary)]',
      render: (row) => formatDateTime(row.tgl_kunjungan),
    },
    {
      key: 'no_rm',
      label: 'No. RM',
      render: (row) => (
        <PatientRmButton
          idPasien={row.id_pasien}
          noRm={row.no_rm}
          onSelectPatient={onOpenPatientProfile}
        />
      ),
    },
    {
      key: 'nama_pasien',
      label: 'Nama pasien',
      render: (row) => <span className="font-medium text-[var(--text-primary)]">{row.nama_pasien}</span>,
    },
    {
      key: 'poli_dokter',
      label: 'Poli & dokter',
      render: (row) => (
        <div>
          <span className="text-[var(--text-primary)]">{row.nama_poli}</span>
          <span className="text-[var(--text-secondary)]"> · {row.nama_dokter}</span>
        </div>
      ),
    },
    {
      key: 'jenis',
      label: 'Jenis',
      render: (row) => <StatusText status={row.jenis_kunjungan} />,
    },
    {
      key: 'diagnosa',
      label: 'Diagnosa',
      cellClassName: 'max-w-[220px] truncate text-[var(--text-secondary)]',
      render: (row) => row.diagnosa || '-',
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusText status={row.status} />,
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard operasional"
        subtitle="Pelayanan, rawat inap, farmasi, dan keuangan"
        actions={
          <div className="flex flex-wrap items-end gap-2">
            <FormField label="Dari" htmlFor="dash-start-date">
              <input
                id="dash-start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="mc-input w-full sm:!w-[164px]"
              />
            </FormField>
            <FormField label="Sampai" htmlFor="dash-end-date">
              <input
                id="dash-end-date"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="mc-input w-full sm:!w-[164px]"
              />
            </FormField>
            {(startDate || endDate) && (
              <Button
                variant="secondary"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                  setPage(1);
                }}
              >
                Reset
              </Button>
            )}
          </div>
        }
      />

      <StatStrip items={statItems} />

      {/* Middle Section: Polyclinic Breakdown & Billing / Pharmacy */}
      <section className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Kunjungan per poliklinik */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Kunjungan per poliklinik
            </h2>
            {onNavigate && (
              <Button variant="link" onClick={() => onNavigate('antrian')}>
                Buka antrian poli
              </Button>
            )}
          </div>

          {poliStats.length === 0 ? (
            <EmptyState
              title="Belum ada kunjungan poliklinik"
              description="Distribusi kunjungan akan tampil setelah registrasi tercatat."
            />
          ) : (
            <div className="overflow-x-auto max-h-[260px] overflow-y-auto">
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-[var(--bg-page)]">
                  <tr className="border-b border-[var(--border-divider)]">
                    <th className="py-2 pr-3 text-[12px] font-medium text-[var(--text-secondary)]">
                      Poli
                    </th>
                    <th className="py-2 px-3 text-[12px] font-medium text-[var(--text-secondary)] w-full">
                      Porsi
                    </th>
                    <th className="py-2 px-3 text-[12px] font-medium text-[var(--text-secondary)] text-right whitespace-nowrap">
                      Kunjungan
                    </th>
                    <th className="py-2 pl-3 text-[12px] font-medium text-[var(--text-secondary)] text-right whitespace-nowrap">
                      Aktif
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-row)]">
                  {poliStats.map((pl) => {
                    const count = Number(pl.jumlah || 0);
                    const widthPct = count > 0 ? Math.max(4, Math.round((count / maxPoliCount) * 100)) : 0;
                    return (
                      <tr key={pl.id_poli}>
                        <td className="py-3 pr-3 text-[14px] text-[var(--text-primary)] whitespace-nowrap">
                          {pl.nama_poli}
                        </td>
                        <td className="py-3 px-3 align-middle">
                          <div className="h-2 w-full rounded-[2px] bg-[var(--accent-soft)]">
                            {widthPct > 0 && (
                              <div
                                className="h-2 rounded-[2px] bg-[var(--accent)]"
                                style={{ width: `${widthPct}%` }}
                              />
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[14px] font-semibold text-[var(--text-primary)] text-right tabular-nums whitespace-nowrap">
                          {count}
                        </td>
                        <td className="py-3 pl-3 text-[14px] text-[var(--text-secondary)] text-right tabular-nums whitespace-nowrap">
                          {pl.aktif || 0}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Tagihan & Stok apotek */}
        <div className="lg:col-span-5 space-y-5">
          <div className="space-y-3 p-4 bg-[var(--bg-subtle)] border border-[var(--border-divider)] rounded-[4px]">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Tagihan</h2>
            <div className="space-y-1">
              <p className="text-[13px] text-[var(--text-secondary)] tabular-nums">
                Belum lunas · {stats?.kunjungan_belum_lunas ?? 0} kunjungan
              </p>
              <p
                className={`text-[32px] leading-[1.15] font-semibold tabular-nums ${
                  unpaidTotal > 0 ? 'text-[var(--warning-text)]' : 'text-[var(--text-primary)]'
                }`}
              >
                {formatRupiah(unpaidTotal)}
              </p>
            </div>

            <div className="h-2 w-full rounded-[2px] overflow-hidden flex bg-[var(--bg-sidebar)]">
              {paidPct > 0 && (
                <div
                  className="h-full bg-[var(--accent)]"
                  style={{ width: `${paidPct}%` }}
                  title={`Lunas: ${formatRupiah(paidTotal)}`}
                />
              )}
              {unpaidPct > 0 && (
                <div
                  className="h-full bg-[var(--warning-chart)]"
                  style={{ width: `${unpaidPct}%` }}
                  title={`Belum lunas: ${formatRupiah(unpaidTotal)}`}
                />
              )}
            </div>

            <div className="flex items-center justify-between text-[13px] tabular-nums">
              <span className="text-[var(--text-secondary)]">
                Lunas · {stats?.transaksi_lunas_count ?? 0} transaksi
              </span>
              <span className="font-semibold text-[var(--text-primary)]">
                {formatRupiah(paidTotal)}
              </span>
            </div>

            {onNavigate && (
              <div className="pt-1">
                <Button variant="primary" onClick={() => onNavigate('kasir')}>
                  Proses di kasir
                </Button>
              </div>
            )}
          </div>

          <div className="border-t border-[var(--border-divider)] pt-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Stok apotek</h2>
              {onNavigate && (
                <Button variant="link" onClick={() => onNavigate('farmasi')}>
                  Kelola stok
                </Button>
              )}
            </div>

            {kritList.length === 0 ? (
              <p className="text-[13px] text-[var(--text-primary)]">
                Aman. {stokKritisCount} obat di bawah stok minimum, {kadaluarsaCount} item kedaluwarsa dalam 90 hari.
              </p>
            ) : (
              <div className="space-y-2 p-3 bg-[var(--danger-soft)] border border-[var(--border-divider)] border-l-[3px] border-l-[var(--danger)] rounded-[4px]">
                <p className="text-[13px] text-[var(--warning-text)] font-medium">
                  Perlu perhatian. {stokKritisCount} obat di bawah stok minimum, {kadaluarsaCount} item kedaluwarsa dalam 90 hari.
                </p>
                <div className="divide-y divide-[var(--border-row)] border-t border-[var(--border-row)] max-h-[200px] overflow-y-auto">
                  {kritList.map((ob) => (
                    <div
                      key={ob.id_obat}
                      className="py-2 flex items-center justify-between gap-3 text-[13px]"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--text-primary)] truncate">
                          {ob.nama_obat}
                        </p>
                        <p className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                          Min. {ob.stok_minimum} {ob.satuan}
                        </p>
                      </div>
                      <span className="font-medium text-[var(--danger)] tabular-nums whitespace-nowrap">
                        Sisa {ob.stok}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Section: Kunjungan terbaru */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Kunjungan terbaru
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter status kunjungan"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="mc-input !w-auto min-w-[160px]"
            >
              <option value="">Semua status</option>
              <option value="Menunggu">Menunggu</option>
              <option value="Dipanggil">Dipanggil</option>
              <option value="Diperiksa">Diperiksa</option>
              <option value="Selesai">Selesai</option>
              <option value="Batal">Batal</option>
            </select>
            <input
              type="text"
              aria-label="Cari kunjungan"
              placeholder="Cari No. RM, pasien, poli, dokter"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="mc-input w-full sm:w-[260px]"
            />
          </div>
        </div>

        <DataTable
          caption="Daftar kunjungan terbaru"
          columns={visitColumns}
          rows={pagedVisits}
          keyField="id_kunjungan"
          loading={loading && !stats}
          error={error}
          onRetry={fetchDashboard}
          emptyTitle="Tidak ada kunjungan yang cocok"
          emptyDescription="Ubah kata kunci pencarian atau rentang tanggal filter."
          maxHeight="max-h-[440px]"
        />

        <PaginationBar
          page={page}
          total={recentVisits.length}
          limit={limit}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}
