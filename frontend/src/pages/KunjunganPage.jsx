import { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import {
  PageHeader,
  Toast,
  StatusText,
  ConfirmDialog,
  DataTable,
  FilterBar,
  FormField,
  FormSection,
  Button,
  PaginationBar,
  PatientRmButton,
} from '../components/ui';
import { formatDateTime } from '../utils/format';

export default function KunjunganPage({ user, onOpenPatientProfile, onNavigate }) {
  const [pasien, setPasien] = useState([]);
  const [poliklinik, setPoliklinik] = useState([]);
  const [dokter, setDokter] = useState([]);
  const [kunjungan, setKunjungan] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notif, setNotif] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [poliFilter, setPoliFilter] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const [form, setForm] = useState({
    id_pasien: '',
    id_poli: '',
    id_dokter: '',
    jenis_kunjungan: 'Rawat Jalan',
    keluhan: '',
  });

  const canRegister = ['admin', 'perawat', 'kasir'].includes(user?.role);
  const canChangeStatus = ['admin', 'dokter', 'perawat'].includes(user?.role);

  const loadMaster = useCallback(async () => {
    try {
      const [pRes, plRes, dRes] = await Promise.all([
        api.get('/pasien', { params: { status_aktif: '1' } }),
        api.get('/dokter/poliklinik'),
        api.get('/dokter'),
      ]);
      setPasien(pRes.data);
      setPoliklinik(plRes.data);
      setDokter(dRes.data);
    } catch {
      // ignore
    }
  }, []);

  const loadVisits = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.get('/kunjungan/laporan', {
        params: {
          q: search || undefined,
          status: statusFilter || undefined,
          id_poli: poliFilter || undefined,
        },
      });
      setKunjungan(res.data);
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal memuat data kunjungan.';
      setLoadError(msg);
      setNotif({ type: 'err', text: msg });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, poliFilter]);

  useEffect(() => {
    loadMaster();
  }, [loadMaster]);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

  const handlePoliChange = (id_poli) => {
    const matchingDoctors = dokter.filter((d) => String(d.id_poli) === String(id_poli));
    setForm({
      ...form,
      id_poli,
      id_dokter: matchingDoctors.length === 1 ? String(matchingDoctors[0].id_dokter) : '',
    });
  };

  const handleDokterChange = (id_dokter) => {
    const selected = dokter.find((d) => String(d.id_dokter) === String(id_dokter));
    setForm({
      ...form,
      id_dokter,
      id_poli: selected ? String(selected.id_poli) : form.id_poli,
    });
  };

  const availableDoctors = form.id_poli
    ? dokter.filter((d) => String(d.id_poli) === String(form.id_poli))
    : dokter;

  const selectedDoctorInfo = dokter.find((d) => String(d.id_dokter) === String(form.id_dokter));

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/kunjungan', form);
      setNotif({ type: 'ok', text: res.data.message });
      setForm({ id_pasien: '', id_poli: '', id_dokter: '', jenis_kunjungan: 'Rawat Jalan', keluhan: '' });
      loadVisits();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal mendaftarkan kunjungan.' });
    }
  };

  const updateVisitStatus = async (id_kunjungan, status) => {
    try {
      const res = await api.patch(`/kunjungan/${id_kunjungan}/status`, { status });
      setNotif({ type: 'ok', text: res.data.message });
      setCancelTarget(null);
      loadVisits();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal memperbarui status kunjungan.' });
      setCancelTarget(null);
    }
  };

  const paged = kunjungan.slice((page - 1) * limit, page * limit);

  const columns = [
    {
      key: 'antrian',
      label: 'Antrian / no. reg',
      render: (k) => (
        <div className="tabular-nums">
          <div className="font-semibold text-[var(--text-primary)]">{k.no_antrian || `#${k.id_kunjungan}`}</div>
          <div className="text-[12px] text-[var(--text-secondary)]">{k.no_registrasi || '-'}</div>
        </div>
      ),
    },
    {
      key: 'waktu',
      label: 'Waktu daftar',
      cellClassName: 'whitespace-nowrap',
      render: (k) => (
        <div>
          <div className="text-[var(--text-secondary)] tabular-nums">{formatDateTime(k.tgl_kunjungan)}</div>
          <div className="mt-0.5">
            <StatusText status={k.jenis_kunjungan} />
          </div>
        </div>
      ),
    },
    {
      key: 'pasien',
      label: 'Pasien',
      render: (k) => (
        <div>
          <PatientRmButton
            idPasien={k.id_pasien}
            noRm={k.no_rm}
            onSelectPatient={onOpenPatientProfile}
          />
          <div className="font-medium text-[var(--text-primary)]">{k.nama_pasien}</div>
        </div>
      ),
    },
    {
      key: 'poli',
      label: 'Poliklinik & dokter',
      render: (k) => (
        <div>
          <div className="font-medium">{k.nama_poli}</div>
          <div className="text-[12px] text-[var(--text-secondary)]">{k.nama_dokter}</div>
        </div>
      ),
    },
    {
      key: 'keluhan',
      label: 'Keluhan utama',
      cellClassName: 'max-w-[240px]',
      render: (k) => k.keluhan || '-',
    },
    {
      key: 'status',
      label: 'Status',
      render: (k) => <StatusText status={k.status} />,
    },
    ...(canChangeStatus
      ? [
          {
            key: 'aksi',
            label: 'Kontrol layanan',
            align: 'right',
            render: (k) => {
              const isFinal = k.status === 'Selesai' || k.status === 'Batal';
              if (isFinal) {
                return (
                  <span className="text-[12px] text-[var(--text-secondary)]">
                    Terkunci ({k.status})
                  </span>
                );
              }
              return (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {k.status !== 'Diperiksa' && (
                    <Button
                      variant="secondary"
                      onClick={() => updateVisitStatus(k.id_kunjungan, 'Diperiksa')}
                    >
                      Periksa
                    </Button>
                  )}
                  {k.status === 'Diperiksa' && onNavigate && (
                    <Button variant="primary" onClick={() => onNavigate('rekam-medis')}>
                      Isi RM
                    </Button>
                  )}
                  <Button variant="danger" onClick={() => setCancelTarget(k)}>
                    Batalkan
                  </Button>
                </div>
              );
            },
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Pendaftaran poli"
        subtitle="Registrasi kunjungan rawat jalan, IGD, dan rujukan rawat inap beserta penerbitan nomor antrian"
        actions={
          onNavigate && (
            <Button variant="secondary" onClick={() => onNavigate('antrian')}>
              Monitor antrian poliklinik
            </Button>
          )
        }
      />

      {notif && <Toast type={notif.type} message={notif.text} onClose={() => setNotif(null)} />}

      {canRegister && (
        <form onSubmit={handleSubmit} className="space-y-6 pb-6 border-b border-[var(--border-divider)]">
          <FormSection
            title="Formulir pendaftaran kunjungan baru"
            description="Nomor registrasi dan antrian dibuat otomatis per poliklinik."
          >
            <FormField label="Pilih pasien terdaftar" htmlFor="kj-pasien" required>
              <select
                id="kj-pasien"
                value={form.id_pasien}
                onChange={(e) => setForm({ ...form, id_pasien: e.target.value })}
                className="mc-input"
                required
              >
                <option value="">Pilih pasien (No. RM — Nama)</option>
                {pasien.map((p) => (
                  <option key={p.id_pasien} value={p.id_pasien}>
                    {p.no_rm} — {p.nama_pasien} ({p.nik})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Poliklinik tujuan" htmlFor="kj-poli" required>
              <select
                id="kj-poli"
                value={form.id_poli}
                onChange={(e) => handlePoliChange(e.target.value)}
                className="mc-input"
                required
              >
                <option value="">Pilih poliklinik</option>
                {poliklinik.map((pl) => (
                  <option key={pl.id_poli} value={pl.id_poli}>
                    {pl.nama_poli} ({pl.kode_poli})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Jenis layanan" htmlFor="kj-jenis" required>
              <select
                id="kj-jenis"
                value={form.jenis_kunjungan}
                onChange={(e) => setForm({ ...form, jenis_kunjungan: e.target.value })}
                className="mc-input"
              >
                <option value="Rawat Jalan">Rawat jalan</option>
                <option value="IGD">Instalasi Gawat Darurat (IGD)</option>
                <option value="Rawat Inap">Pengantar rawat inap</option>
              </select>
            </FormField>

            <FormField
              label="Dokter pemeriksa (DPJP)"
              htmlFor="kj-dokter"
              required
              hint={
                selectedDoctorInfo
                  ? `Jadwal: ${selectedDoctorInfo.jadwal || 'Sesuai penugasan'} · Kuota: ${selectedDoctorInfo.kuota_harian} pasien/hari`
                  : ''
              }
            >
              <select
                id="kj-dokter"
                value={form.id_dokter}
                onChange={(e) => handleDokterChange(e.target.value)}
                className="mc-input"
                required
              >
                <option value="">Pilih dokter</option>
                {availableDoctors.map((d) => (
                  <option key={d.id_dokter} value={d.id_dokter}>
                    {d.nama_dokter} — {d.spesialisasi} ({d.nama_poli})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Keluhan utama (anamnesis awal)" htmlFor="kj-keluhan" required>
              <input
                id="kj-keluhan"
                placeholder="Contoh: Demam tinggi 3 hari disertai batuk berdahak"
                value={form.keluhan}
                onChange={(e) => setForm({ ...form, keluhan: e.target.value })}
                className="mc-input"
                required
              />
            </FormField>

            <div className="pt-2">
              <Button type="submit" variant="primary">
                Daftarkan kunjungan &amp; terbitkan antrian
              </Button>
            </div>
          </FormSection>
        </form>
      )}

      <section className="space-y-4">
        <FilterBar>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Daftar registrasi &amp; status kunjungan
          </h2>
          <div className="flex flex-wrap items-end gap-2">
            <FormField label="Poliklinik" htmlFor="kj-filter-poli">
              <select
                id="kj-filter-poli"
                value={poliFilter}
                onChange={(e) => {
                  setPoliFilter(e.target.value);
                  setPage(1);
                }}
                className="mc-input !w-auto min-w-[150px]"
              >
                <option value="">Semua poliklinik</option>
                {poliklinik.map((pl) => (
                  <option key={pl.id_poli} value={pl.id_poli}>
                    {pl.nama_poli}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Status" htmlFor="kj-filter-status">
              <select
                id="kj-filter-status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="mc-input !w-auto min-w-[140px]"
              >
                <option value="">Semua status</option>
                <option value="Menunggu">Menunggu</option>
                <option value="Dipanggil">Dipanggil</option>
                <option value="Diperiksa">Diperiksa</option>
                <option value="Selesai">Selesai</option>
                <option value="Batal">Batal</option>
              </select>
            </FormField>
            <FormField label="Cari" htmlFor="kj-filter-search">
              <input
                id="kj-filter-search"
                type="text"
                placeholder="Cari No. reg, antrian, pasien"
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
          caption="Daftar registrasi dan status kunjungan"
          columns={columns}
          rows={paged}
          keyField="id_kunjungan"
          loading={loading}
          error={loadError}
          onRetry={loadVisits}
          emptyTitle="Belum ada riwayat registrasi kunjungan"
        />

        <PaginationBar page={page} total={kunjungan.length} limit={limit} onPageChange={setPage} />
      </section>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Batalkan registrasi kunjungan"
        message={`Batalkan kunjungan ${cancelTarget?.no_registrasi || ''} untuk pasien ${cancelTarget?.nama_pasien}? Kunjungan yang dibatalkan tidak dapat diproses kembali.`}
        confirmLabel="Ya, batalkan kunjungan"
        danger
        onConfirm={() => updateVisitStatus(cancelTarget.id_kunjungan, 'Batal')}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
