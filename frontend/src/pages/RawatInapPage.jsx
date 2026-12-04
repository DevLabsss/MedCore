import { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import {
  PageHeader,
  Toast,
  StatusText,
  Modal,
  DataTable,
  FilterBar,
  FormField,
  FormSection,
  Button,
  PaginationBar,
  PatientRmButton,
} from '../components/ui';
import { formatDate, formatRupiah } from '../utils/format';

export default function RawatInapPage({ user, onOpenPatientProfile, onQuickDocument }) {
  const [ruangan, setRuangan] = useState([]);
  const [rawatInap, setRawatInap] = useState([]);
  const [kunjungan, setKunjungan] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notif, setNotif] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const [form, setForm] = useState({
    id_kunjungan: '',
    id_ruangan: '',
    tgl_masuk: new Date().toISOString().slice(0, 10),
    catatan_perawatan: '',
  });

  const [checkoutTarget, setCheckoutTarget] = useState(null);
  const [checkoutDate, setCheckoutDate] = useState(new Date().toISOString().slice(0, 10));
  const [checkoutStatus, setCheckoutStatus] = useState('Pulang');

  const canAdmit = ['admin', 'dokter', 'perawat'].includes(user?.role);
  const canCheckout = ['admin', 'dokter', 'perawat', 'kasir'].includes(user?.role);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [rmRes, riRes, kjRes] = await Promise.all([
        api.get('/rawat-inap/ruangan'),
        api.get('/rawat-inap', {
          params: {
            status: statusFilter || undefined,
            q: search || undefined,
          },
        }),
        api.get('/kunjungan/laporan'),
      ]);
      setRuangan(rmRes.data);
      setRawatInap(riRes.data);
      setKunjungan(kjRes.data.filter((k) => k.status !== 'Batal'));
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal memuat data rawat inap.';
      setLoadError(msg);
      setNotif({ type: 'err', text: msg });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeVisitIds = new Set(rawatInap.filter((r) => !r.tgl_keluar).map((r) => Number(r.id_kunjungan)));
  const activePatientIds = new Set(rawatInap.filter((r) => !r.tgl_keluar).map((r) => Number(r.id_pasien)));

  const eligibleVisits = kunjungan.filter(
    (k) => !activeVisitIds.has(Number(k.id_kunjungan)) && !activePatientIds.has(Number(k.id_pasien))
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/rawat-inap', form);
      setNotif({ type: 'ok', text: res.data.message });
      setForm({
        id_kunjungan: '',
        id_ruangan: '',
        tgl_masuk: new Date().toISOString().slice(0, 10),
        catatan_perawatan: '',
      });
      loadAll();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal melakukan admisi rawat inap.' });
    }
  };

  const submitCheckout = async (e) => {
    e.preventDefault();
    if (!checkoutTarget) return;
    try {
      const res = await api.patch(`/rawat-inap/${checkoutTarget.id_rawat_inap}/checkout`, {
        tgl_keluar: checkoutDate,
        status_rawat: checkoutStatus,
      });
      setNotif({ type: 'ok', text: res.data.message });
      setCheckoutTarget(null);
      loadAll();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal memproses checkout ruangan.' });
    }
  };

  const paged = rawatInap.slice((page - 1) * limit, page * limit);
  const availableBeds = ruangan.reduce((a, r) => a + Number(r.sisa_bed || 0), 0);

  const columns = [
    {
      key: 'pasien',
      label: 'Pasien',
      render: (ri) => (
        <div>
          <PatientRmButton
            idPasien={ri.id_pasien}
            noRm={ri.no_rm}
            onSelectPatient={onOpenPatientProfile}
          />
          <div className="font-medium text-[var(--text-primary)]">{ri.nama_pasien}</div>
          <div className="text-[12px] text-[var(--text-secondary)]">DPJP: {ri.nama_dokter}</div>
        </div>
      ),
    },
    {
      key: 'ruangan',
      label: 'Ruangan & kelas',
      render: (ri) => (
        <div>
          <div className="font-medium">{ri.nama_ruangan}</div>
          <div className="text-[12px] text-[var(--text-secondary)] tabular-nums">
            Kelas {ri.kelas} · {formatRupiah(ri.tarif_per_hari)}/hari
          </div>
        </div>
      ),
    },
    {
      key: 'tanggal',
      label: 'Tgl masuk / keluar',
      cellClassName: 'tabular-nums whitespace-nowrap',
      render: (ri) => (
        <div>
          <div>Masuk: {formatDate(ri.tgl_masuk)}</div>
          <div className="text-[12px] text-[var(--text-secondary)]">
            Keluar: {ri.tgl_keluar ? formatDate(ri.tgl_keluar) : 'Masih dirawat'}
          </div>
        </div>
      ),
    },
    {
      key: 'biaya',
      label: 'Durasi & biaya kamar',
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      render: (ri) => (
        <div>
          <div>{ri.durasi_hari} hari</div>
          <div className="font-semibold text-[var(--text-primary)]">{formatRupiah(ri.total_biaya_kamar)}</div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (ri) => (
        <StatusText status={ri.tgl_keluar ? ri.status_rawat || 'Pulang' : 'Dirawat'} />
      ),
    },
    {
      key: 'aksi',
      label: 'Tindakan',
      align: 'right',
      render: (ri) => (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {!ri.tgl_keluar && canCheckout && (
            <Button
              variant="primary"
              onClick={() => {
                setCheckoutTarget(ri);
                setCheckoutDate(new Date().toISOString().slice(0, 10));
                setCheckoutStatus('Pulang');
              }}
            >
              Checkout
            </Button>
          )}
          {ri.tgl_keluar && onQuickDocument && (
            <Button
              variant="secondary"
              onClick={() =>
                onQuickDocument({
                  jenis_dokumen: 'SURAT_KELUAR_RI',
                  id_rawat_inap: ri.id_rawat_inap,
                  id_kunjungan: ri.id_kunjungan,
                  id_pasien: ri.id_pasien,
                })
              }
            >
              Surat pulang
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Rawat inap"
        subtitle={`Pemantauan okupansi tempat tidur (${availableBeds} bed tersedia), admisi check-in, dan pemulangan pasien`}
      />

      {notif && <Toast type={notif.type} message={notif.text} onClose={() => setNotif(null)} />}

      {/* Room Occupancy Table / Strip */}
      <section className="space-y-3">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
          Okupansi ruangan per kelas
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 border-t border-b border-[var(--border-divider)] py-4">
          {ruangan.map((rm) => {
            const cap = Number(rm.kapasitas || 1);
            const terisi = Number(rm.terisi || 0);
            const sisa = Number(rm.sisa_bed || 0);
            const pct = Math.min(100, Math.round((terisi / cap) * 100));
            const isFull = sisa <= 0 || rm.status_ruangan !== 'Tersedia';

            return (
              <div
                key={rm.id_ruangan}
                className="border border-[var(--border-divider)] rounded-[4px] p-4 space-y-2"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                    {rm.nama_ruangan}
                  </span>
                  <StatusText status={isFull ? 'Penuh' : 'Tersedia'} />
                </div>
                <p className="text-[13px] text-[var(--text-secondary)] tabular-nums">
                  Kelas {rm.kelas} · {formatRupiah(rm.tarif_per_hari)} / hari
                </p>
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[12px] text-[var(--text-secondary)] tabular-nums">
                    <span>Terisi {terisi}/{cap} bed ({sisa} kosong)</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-[2px] bg-[var(--bg-sidebar)] overflow-hidden">
                    <div
                      className={`h-full ${isFull ? 'bg-[var(--danger)]' : 'bg-[var(--accent)]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Admission Form */}
      {canAdmit && (
        <form onSubmit={handleSubmit} className="space-y-6 pb-6 border-b border-[var(--border-divider)]">
          <FormSection
            title="Admisi pasien masuk rawat inap"
            description="Sistem memvalidasi ketersediaan bed secara otomatis."
          >
            <FormField label="Pilih kunjungan pasien" htmlFor="ri-kunjungan" required>
              <select
                id="ri-kunjungan"
                value={form.id_kunjungan}
                onChange={(e) => setForm({ ...form, id_kunjungan: e.target.value })}
                className="mc-input"
                required
              >
                <option value="">Pilih kunjungan pasien</option>
                {eligibleVisits.map((k) => (
                  <option key={k.id_kunjungan} value={k.id_kunjungan}>
                    {k.no_registrasi || `#${k.id_kunjungan}`} — {k.no_rm} {k.nama_pasien} ({k.nama_poli})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Ruangan & kelas kamar" htmlFor="ri-ruangan" required>
              <select
                id="ri-ruangan"
                value={form.id_ruangan}
                onChange={(e) => setForm({ ...form, id_ruangan: e.target.value })}
                className="mc-input"
                required
              >
                <option value="">Pilih ruangan</option>
                {ruangan.map((r) => (
                  <option
                    key={r.id_ruangan}
                    value={r.id_ruangan}
                    disabled={Number(r.sisa_bed) <= 0 || r.status_ruangan !== 'Tersedia'}
                  >
                    {r.nama_ruangan} (Kelas {r.kelas}) — Sisa {r.sisa_bed} bed · {formatRupiah(r.tarif_per_hari)}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Tanggal masuk" htmlFor="ri-tgl-masuk" required>
              <input
                id="ri-tgl-masuk"
                type="date"
                value={form.tgl_masuk}
                onChange={(e) => setForm({ ...form, tgl_masuk: e.target.value })}
                className="mc-input"
                required
              />
            </FormField>

            <FormField label="Catatan perawatan / instruksi ruang rawat" htmlFor="ri-catatan">
              <input
                id="ri-catatan"
                placeholder="Contoh: Observasi tanda vital tiap 4 jam, diet rendah garam"
                value={form.catatan_perawatan}
                onChange={(e) => setForm({ ...form, catatan_perawatan: e.target.value })}
                className="mc-input"
              />
            </FormField>

            <div className="pt-2">
              <Button type="submit" variant="primary">
                Proses check-in
              </Button>
            </div>
          </FormSection>
        </form>
      )}

      {/* Admissions Table */}
      <section className="space-y-4">
        <FilterBar>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Daftar pasien rawat inap &amp; riwayat admisi
          </h2>
          <div className="flex flex-wrap items-end gap-2">
            <FormField label="Status rawat" htmlFor="ri-filter-status">
              <select
                id="ri-filter-status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="mc-input !w-auto min-w-[180px]"
              >
                <option value="">Semua status rawat</option>
                <option value="aktif">Masih dirawat</option>
                <option value="pulang">Sudah checkout / pulang</option>
              </select>
            </FormField>
            <FormField label="Cari" htmlFor="ri-filter-search">
              <input
                id="ri-filter-search"
                type="text"
                placeholder="Cari pasien atau ruangan"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="mc-input w-full sm:w-[220px]"
              />
            </FormField>
          </div>
        </FilterBar>

        <DataTable
          caption="Daftar pasien rawat inap"
          columns={columns}
          rows={paged}
          keyField="id_rawat_inap"
          loading={loading}
          error={loadError}
          onRetry={loadAll}
          emptyTitle="Belum ada data rawat inap"
        />

        <PaginationBar page={page} total={rawatInap.length} limit={limit} onPageChange={setPage} />
      </section>

      <Modal
        open={Boolean(checkoutTarget)}
        title={`Proses checkout rawat inap — ${checkoutTarget?.nama_pasien || ''}`}
        subtitle={`Kamar ${checkoutTarget?.nama_ruangan || ''} (Kelas ${checkoutTarget?.kelas || ''})`}
        onClose={() => setCheckoutTarget(null)}
        maxWidth="max-w-md"
      >
        {checkoutTarget && (
          <form onSubmit={submitCheckout} className="space-y-4">
            <FormSection>
              <FormField label="Tanggal masuk" htmlFor="co-masuk">
                <input
                  id="co-masuk"
                  value={String(checkoutTarget.tgl_masuk).slice(0, 10)}
                  disabled
                  className="mc-input tabular-nums"
                />
              </FormField>
              <FormField label="Tanggal keluar (checkout)" htmlFor="co-keluar" required>
                <input
                  id="co-keluar"
                  type="date"
                  min={String(checkoutTarget.tgl_masuk).slice(0, 10)}
                  value={checkoutDate}
                  onChange={(e) => setCheckoutDate(e.target.value)}
                  className="mc-input tabular-nums"
                  required
                />
              </FormField>
              <FormField label="Status pemulangan" htmlFor="co-status">
                <select
                  id="co-status"
                  value={checkoutStatus}
                  onChange={(e) => setCheckoutStatus(e.target.value)}
                  className="mc-input"
                >
                  <option value="Pulang">Pulang atas persetujuan dokter</option>
                  <option value="Dirujuk">Dirujuk ke fasilitas kesehatan lain</option>
                </select>
              </FormField>
            </FormSection>

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-divider)]">
              <Button variant="secondary" onClick={() => setCheckoutTarget(null)}>
                Batal
              </Button>
              <Button type="submit" variant="primary">
                Konfirmasi checkout &amp; perbarui bed
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
