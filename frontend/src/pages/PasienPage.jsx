import { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import {
  PageHeader,
  Toast,
  StatusText,
  Modal,
  ConfirmDialog,
  DataTable,
  FilterBar,
  FormField,
  FormSection,
  Button,
  PaginationBar,
  PatientRmButton,
} from '../components/ui';
import { formatDate, calculateAge } from '../utils/format';

const EMPTY_FORM = {
  no_rm: '',
  nik: '',
  nama_pasien: '',
  tgl_lahir: '',
  jenis_kelamin: 'L',
  gol_darah: 'O',
  no_hp: '',
  alamat: '',
  alergi: '',
  kontak_darurat: '',
  catatan_pasien: '',
};

export default function PasienPage({ user, onOpenPatientProfile, onQuickDocument }) {
  const [pasien, setPasien] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notif, setNotif] = useState(null);
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [confirmTarget, setConfirmTarget] = useState(null);

  const canWrite = ['admin', 'perawat', 'kasir'].includes(user?.role);
  const isAdmin = user?.role === 'admin';

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.get('/pasien', {
        params: {
          q: search,
          jenis_kelamin: genderFilter || undefined,
          status_aktif: statusFilter !== '' ? statusFilter : undefined,
        },
      });
      setPasien(res.data);
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal memuat data pasien.';
      setLoadError(msg);
      setNotif({ type: 'err', text: msg });
    } finally {
      setLoading(false);
    }
  }, [search, genderFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const fetchNextRm = async () => {
    try {
      const res = await api.get('/pasien/next-rm');
      setForm((prev) => ({ ...prev, no_rm: res.data.no_rm }));
    } catch {
      // ignore
    }
  };

  const openCreateModal = async () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setShowModal(true);
    await fetchNextRm();
  };

  const openEditModal = (p) => {
    setEditingId(p.id_pasien);
    setFormError('');
    setForm({
      no_rm: p.no_rm || '',
      nik: p.nik || '',
      nama_pasien: p.nama_pasien || '',
      tgl_lahir: p.tgl_lahir ? String(p.tgl_lahir).slice(0, 10) : '',
      jenis_kelamin: p.jenis_kelamin || 'L',
      gol_darah: p.gol_darah || '-',
      no_hp: p.no_hp || '',
      alamat: p.alamat || '',
      alergi: p.alergi || '',
      kontak_darurat: p.kontak_darurat || '',
      catatan_pasien: p.catatan_pasien || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!/^\d{16}$/.test(String(form.nik).trim())) {
      const msg = 'NIK harus terdiri dari tepat 16 digit angka.';
      setFormError(msg);
      setNotif({ type: 'err', text: `Validasi gagal: ${msg}` });
      return;
    }
    try {
      if (editingId) {
        const res = await api.put(`/pasien/${editingId}`, form);
        setNotif({ type: 'ok', text: res.data.message });
      } else {
        const res = await api.post('/pasien', form);
        setNotif({ type: 'ok', text: res.data.message });
      }
      setShowModal(false);
      loadData();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menyimpan data pasien.' });
    }
  };

  const handleToggleActive = async (p) => {
    try {
      const nextFlag = Number(p.status_aktif) === 1 ? 0 : 1;
      const res = await api.patch(`/pasien/${p.id_pasien}/status`, { status_aktif: nextFlag });
      setNotif({ type: 'ok', text: res.data.message });
      loadData();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal mengubah status aktif pasien.' });
    }
  };

  const executeDelete = async () => {
    if (!confirmTarget) return;
    try {
      const res = await api.delete(`/pasien/${confirmTarget.id_pasien}`);
      setNotif({ type: 'ok', text: res.data.message });
      setConfirmTarget(null);
      loadData();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menghapus data pasien.' });
      setConfirmTarget(null);
    }
  };

  const paged = pasien.slice((page - 1) * limit, page * limit);

  const columns = [
    {
      key: 'no_rm',
      label: 'No. RM',
      render: (p) => (
        <PatientRmButton
          idPasien={p.id_pasien}
          noRm={p.no_rm}
          onSelectPatient={onOpenPatientProfile}
        />
      ),
    },
    {
      key: 'nik',
      label: 'NIK',
      cellClassName: 'tabular-nums text-[var(--text-secondary)] whitespace-nowrap',
      render: (p) => p.nik,
    },
    {
      key: 'nama',
      label: 'Nama lengkap',
      render: (p) => (
        <div>
          <div className="font-medium text-[var(--text-primary)]">{p.nama_pasien}</div>
          <div className="text-[12px] text-[var(--text-secondary)] truncate max-w-[220px]">
            {p.alamat || '-'}
          </div>
        </div>
      ),
    },
    {
      key: 'tgl_lahir',
      label: 'Tgl lahir / usia',
      cellClassName: 'whitespace-nowrap',
      render: (p) => (
        <div className="tabular-nums">
          <div>{formatDate(p.tgl_lahir)}</div>
          <div className="text-[12px] text-[var(--text-secondary)]">{calculateAge(p.tgl_lahir)}</div>
        </div>
      ),
    },
    {
      key: 'gender',
      label: 'Gender / gol. darah',
      cellClassName: 'whitespace-nowrap',
      render: (p) => (
        <span>
          {p.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'} ·{' '}
          <span className="font-medium">{p.gol_darah || '-'}</span>
        </span>
      ),
    },
    {
      key: 'kontak',
      label: 'Kontak & alergi',
      render: (p) => (
        <div>
          <div className="tabular-nums">{p.no_hp || '-'}</div>
          {p.alergi && (
            <div className="text-[12px] font-medium text-[var(--danger)] mt-0.5">
              Alergi: {p.alergi}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (p) => (
        <StatusText status={Number(p.status_aktif) === 1 ? 'Aktif' : 'Nonaktif'} />
      ),
    },
    {
      key: 'aksi',
      label: 'Tindakan',
      align: 'right',
      render: (p) => (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="link" onClick={() => onOpenPatientProfile?.(p.id_pasien)}>
            Profil
          </Button>
          {onQuickDocument && (
            <Button
              variant="link"
              onClick={() =>
                onQuickDocument({
                  jenis_dokumen: 'KARTU_PASIEN',
                  id_pasien: p.id_pasien,
                })
              }
            >
              Kartu
            </Button>
          )}
          {canWrite && (
            <Button variant="secondary" onClick={() => openEditModal(p)}>
              Edit
            </Button>
          )}
          {isAdmin && (
            <>
              <Button variant="secondary" onClick={() => handleToggleActive(p)}>
                {Number(p.status_aktif) === 1 ? 'Nonaktifkan' : 'Aktifkan'}
              </Button>
              <Button variant="danger" onClick={() => setConfirmTarget(p)}>
                Hapus
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data pasien"
        subtitle="Registrasi pasien baru, pembaruan identitas rekam medis, riwayat klinis, dan cetak kartu identitas"
        actions={
          canWrite && (
            <Button variant="primary" onClick={openCreateModal}>
              Registrasi pasien baru
            </Button>
          )
        }
      />

      {notif && <Toast type={notif.type} message={notif.text} onClose={() => setNotif(null)} />}

      <FilterBar>
        <div className="flex-1 min-w-0 w-full">
          <FormField label="Cari pasien" htmlFor="pasien-search">
            <input
              id="pasien-search"
              type="text"
              placeholder="Cari No. RM, NIK 16 digit, nama lengkap, atau telepon"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="mc-input"
            />
          </FormField>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <FormField label="Jenis kelamin" htmlFor="pasien-gender">
            <select
              id="pasien-gender"
              value={genderFilter}
              onChange={(e) => {
                setGenderFilter(e.target.value);
                setPage(1);
              }}
              className="mc-input !w-auto min-w-[150px]"
            >
              <option value="">Semua gender</option>
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>
          </FormField>
          <FormField label="Status" htmlFor="pasien-status">
            <select
              id="pasien-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="mc-input !w-auto min-w-[140px]"
            >
              <option value="">Semua status</option>
              <option value="1">Aktif</option>
              <option value="0">Nonaktif</option>
            </select>
          </FormField>
        </div>
      </FilterBar>

      <DataTable
        caption="Daftar data pasien terdaftar"
        columns={columns}
        rows={paged}
        keyField="id_pasien"
        loading={loading}
        error={loadError}
        onRetry={loadData}
        emptyTitle="Data pasien tidak ditemukan"
        emptyDescription="Sesuaikan kata kunci pencarian atau daftarkan pasien baru."
      />

      <PaginationBar page={page} total={pasien.length} limit={limit} onPageChange={setPage} />

      <Modal
        open={showModal}
        title={editingId ? `Perbarui data pasien (${form.no_rm})` : 'Registrasi pasien baru'}
        subtitle="Pastikan kesesuaian NIK 16 digit dengan kartu identitas resmi pasien."
        onClose={() => setShowModal(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <FormSection title="Identitas pasien">
            <FormField label="Nomor rekam medis (No. RM)" htmlFor="form-no-rm">
              <div className="flex gap-2">
                <input
                  id="form-no-rm"
                  value={form.no_rm}
                  disabled={Boolean(editingId)}
                  onChange={(e) => setForm({ ...form, no_rm: e.target.value })}
                  className="mc-input tabular-nums"
                  placeholder="Otomatis (RM-XXXX)"
                />
                {!editingId && (
                  <Button variant="secondary" onClick={fetchNextRm}>
                    Buat ulang
                  </Button>
                )}
              </div>
            </FormField>

            <FormField
              label="Nomor Induk Kependudukan (NIK 16 digit)"
              htmlFor="form-nik"
              required
              error={formError}
            >
              <input
                id="form-nik"
                value={form.nik}
                maxLength={16}
                onChange={(e) => {
                  setFormError('');
                  setForm({ ...form, nik: e.target.value.replace(/\D/g, '') });
                }}
                className={`mc-input tabular-nums ${formError ? 'mc-input-error' : ''}`}
                placeholder="Contoh: 3201010101950001"
                required
              />
            </FormField>

            <FormField label="Nama lengkap pasien" htmlFor="form-nama" required>
              <input
                id="form-nama"
                value={form.nama_pasien}
                onChange={(e) => setForm({ ...form, nama_pasien: e.target.value })}
                className="mc-input"
                placeholder="Sesuai KTP atau akta kelahiran"
                required
              />
            </FormField>

            <FormField label="Tanggal lahir" htmlFor="form-tgl-lahir" required>
              <input
                id="form-tgl-lahir"
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                value={form.tgl_lahir}
                onChange={(e) => setForm({ ...form, tgl_lahir: e.target.value })}
                className="mc-input"
                required
              />
            </FormField>

            <FormField label="Jenis kelamin" htmlFor="form-jk" required>
              <select
                id="form-jk"
                value={form.jenis_kelamin}
                onChange={(e) => setForm({ ...form, jenis_kelamin: e.target.value })}
                className="mc-input"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </FormField>

            <FormField label="Golongan darah" htmlFor="form-gol-darah">
              <select
                id="form-gol-darah"
                value={form.gol_darah}
                onChange={(e) => setForm({ ...form, gol_darah: e.target.value })}
                className="mc-input"
              >
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="AB">AB</option>
                <option value="O">O</option>
                <option value="-">Belum diketahui (-)</option>
              </select>
            </FormField>
          </FormSection>

          <FormSection title="Kontak & alamat">
            <FormField label="Nomor telepon / WhatsApp" htmlFor="form-hp">
              <input
                id="form-hp"
                value={form.no_hp}
                onChange={(e) => setForm({ ...form, no_hp: e.target.value })}
                className="mc-input tabular-nums"
                placeholder="0812xxxxxxxx"
              />
            </FormField>

            <FormField label="Alamat domisili lengkap" htmlFor="form-alamat">
              <input
                id="form-alamat"
                value={form.alamat}
                onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                className="mc-input"
                placeholder="Nama jalan, nomor rumah, kelurahan, kecamatan, kota"
              />
            </FormField>

            <FormField label="Kontak darurat keluarga" htmlFor="form-kontak-darurat">
              <input
                id="form-kontak-darurat"
                value={form.kontak_darurat}
                onChange={(e) => setForm({ ...form, kontak_darurat: e.target.value })}
                className="mc-input"
                placeholder="Nama kerabat dan nomor telepon"
              />
            </FormField>
          </FormSection>

          <FormSection title="Informasi klinis & administrasi">
            <FormField
              label="Riwayat alergi obat atau makanan"
              htmlFor="form-alergi"
              hint="Kosongkan jika pasien tidak memiliki alergi."
            >
              <input
                id="form-alergi"
                value={form.alergi}
                onChange={(e) => setForm({ ...form, alergi: e.target.value })}
                className="mc-input"
                placeholder="Contoh: Penisilin, seafood"
              />
            </FormField>

            <FormField label="Catatan administrasi / asuransi" htmlFor="form-catatan">
              <textarea
                id="form-catatan"
                rows={2}
                value={form.catatan_pasien}
                onChange={(e) => setForm({ ...form, catatan_pasien: e.target.value })}
                className="mc-input"
                placeholder="Nomor peserta BPJS / asuransi atau catatan khusus pasien"
              />
            </FormField>
          </FormSection>

          <div className="flex flex-wrap justify-end gap-2 pt-4 border-t border-[var(--border-divider)]">
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary">
              {editingId ? 'Simpan perubahan' : 'Daftarkan pasien'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Hapus data pasien"
        message={`Apakah Anda yakin ingin menghapus data pasien ${confirmTarget?.nama_pasien} (${confirmTarget?.no_rm})? Pasien yang sudah memiliki riwayat kunjungan dilindungi oleh aturan retensi rekam medis dan sebaiknya dinonaktifkan.`}
        confirmLabel="Hapus permanen"
        danger
        onConfirm={executeDelete}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
