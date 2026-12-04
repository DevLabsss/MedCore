import { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import {
  PageHeader,
  Toast,
  StatusText,
  Modal,
  DataTable,
  Tabs,
  FilterBar,
  FormField,
  FormSection,
  Button,
} from '../components/ui';
import { formatDateTime, formatRupiah } from '../utils/format';

export default function AdminPage() {
  const [subTab, setSubTab] = useState('users');
  const [notif, setNotif] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [users, setUsers] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [dokter, setDokter] = useState([]);
  const [poliklinik, setPoliklinik] = useState([]);
  const [ruangan, setRuangan] = useState([]);
  const [tarif, setTarif] = useState([]);
  const [settingsMap, setSettingsMap] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditSearch, setAuditSearch] = useState('');

  const [userModal, setUserModal] = useState({ open: false, editingId: null, data: { username: '', password: '', nama_lengkap: '', role: 'admin', id_dokter: '', is_active: 1 } });
  const [dokterModal, setDokterModal] = useState({ open: false, editingId: null, data: { nama_dokter: '', spesialisasi: '', no_str: '', no_hp: '', id_poli: '', tarif_dokter: 50000, kuota_harian: 25, status_aktif: 1 } });
  const [poliModal, setPoliModal] = useState({ open: false, editingId: null, data: { kode_poli: '', nama_poli: '', lokasi: '', tarif_konsultasi: 75000, status_aktif: 1 } });
  const [ruangModal, setRuangModal] = useState({ open: false, editingId: null, data: { nama_ruangan: '', kelas: 'III', kapasitas: 2, tarif_per_hari: 150000, status_ruangan: 'Tersedia' } });
  const [tarifModal, setTarifModal] = useState({ open: false, editingId: null, data: { kode_tarif: '', nama_layanan: '', kategori: 'Tindakan', tarif: 50000, aktif: 1 } });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [uRes, pRes, dRes, plRes, rRes, tRes, sRes, aRes] = await Promise.all([
        api.get('/admin/users'),
        api.get('/admin/permissions'),
        api.get('/dokter', { params: { include_inactive: '1' } }),
        api.get('/dokter/poliklinik'),
        api.get('/rawat-inap/ruangan'),
        api.get('/admin/tarif'),
        api.get('/admin/pengaturan'),
        api.get('/admin/audit-logs', { params: { q: auditSearch || undefined, limit: 150 } }),
      ]);
      setUsers(uRes.data);
      setPermissions(pRes.data);
      setDokter(dRes.data);
      setPoliklinik(plRes.data);
      setRuangan(rRes.data);
      setTarif(tRes.data);
      const map = {};
      for (const row of sRes.data) map[row.kunci] = row.nilai;
      setSettingsMap(map);
      setAuditLogs(aRes.data);
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal memuat data administrasi sistem.';
      setLoadError(msg);
      setNotif({ type: 'err', text: msg });
    } finally {
      setLoading(false);
    }
  }, [auditSearch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveUser = async (e) => {
    e.preventDefault();
    try {
      if (userModal.editingId) {
        const res = await api.put(`/admin/users/${userModal.editingId}`, userModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      } else {
        const res = await api.post('/admin/users', userModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      }
      setUserModal({ ...userModal, open: false, editingId: null });
      loadAll();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menyimpan user.' });
    }
  };

  const togglePermission = async (perm, field) => {
    try {
      const updated = { ...perm, [field]: Number(perm[field]) === 1 ? 0 : 1 };
      await api.put(`/admin/permissions/${perm.id_perm}`, updated);
      setPermissions((prev) => prev.map((p) => (p.id_perm === perm.id_perm ? updated : p)));
      setNotif({ type: 'ok', text: `Matriks hak akses ${perm.role}/${perm.module} diperbarui.` });
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal memperbarui hak akses.' });
    }
  };

  const handleSaveDokter = async (e) => {
    e.preventDefault();
    try {
      if (dokterModal.editingId) {
        const res = await api.put(`/admin/dokter/${dokterModal.editingId}`, dokterModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      } else {
        const res = await api.post('/admin/dokter', dokterModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      }
      setDokterModal({ ...dokterModal, open: false, editingId: null });
      loadAll();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menyimpan data dokter.' });
    }
  };

  const handleSavePoli = async (e) => {
    e.preventDefault();
    try {
      if (poliModal.editingId) {
        const res = await api.put(`/admin/poliklinik/${poliModal.editingId}`, poliModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      } else {
        const res = await api.post('/admin/poliklinik', poliModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      }
      setPoliModal({ ...poliModal, open: false, editingId: null });
      loadAll();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menyimpan poliklinik.' });
    }
  };

  const handleSaveRuang = async (e) => {
    e.preventDefault();
    try {
      if (ruangModal.editingId) {
        const res = await api.put(`/admin/ruangan/${ruangModal.editingId}`, ruangModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      } else {
        const res = await api.post('/admin/ruangan', ruangModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      }
      setRuangModal({ ...ruangModal, open: false, editingId: null });
      loadAll();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menyimpan ruangan.' });
    }
  };

  const handleSaveTarif = async (e) => {
    e.preventDefault();
    try {
      if (tarifModal.editingId) {
        const res = await api.put(`/admin/tarif/${tarifModal.editingId}`, tarifModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      } else {
        const res = await api.post('/admin/tarif', tarifModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      }
      setTarifModal({ ...tarifModal, open: false, editingId: null });
      loadAll();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menyimpan tarif layanan.' });
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put('/admin/pengaturan', { settings: settingsMap });
      localStorage.setItem('medcore_rs', JSON.stringify(settingsMap));
      setNotif({ type: 'ok', text: res.data.message });
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menyimpan pengaturan.' });
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await api.get('/admin/backup-sql', { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/sql' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `medcore_backup_${new Date().toISOString().slice(0, 10)}.sql`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setNotif({ type: 'ok', text: 'File cadangan SQL berhasil diunduh.' });
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal membuat cadangan data.' });
    }
  };

  const TABS = [
    { id: 'users', label: 'Pengguna & staf' },
    { id: 'roles', label: 'Hak akses peran' },
    { id: 'dokter', label: 'Master dokter' },
    { id: 'poli', label: 'Poliklinik' },
    { id: 'ruangan', label: 'Kamar rawat inap' },
    { id: 'tarif', label: 'Tarif layanan' },
    { id: 'pengaturan', label: 'Profil RS & template' },
    { id: 'audit', label: 'Log aktivitas' },
    { id: 'backup', label: 'Cadangan data' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administrasi sistem"
        subtitle="Pengelolaan akun pengguna, izin peran, master dokter/poli/kamar/tarif, profil rumah sakit, log aktivitas, dan cadangan data"
      />

      {notif && <Toast type={notif.type} message={notif.text} onClose={() => setNotif(null)} />}

      <Tabs
        items={TABS}
        activeId={subTab}
        onChange={setSubTab}
        ariaLabel="Navigasi administrasi sistem"
      />

      {subTab === 'users' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Daftar akun pengguna &amp; staf ({users.length})
            </h2>
            <Button
              variant="primary"
              onClick={() =>
                setUserModal({
                  open: true,
                  editingId: null,
                  data: { username: '', password: '', nama_lengkap: '', role: 'perawat', id_dokter: '', is_active: 1 },
                })
              }
            >
              Tambah akun staf
            </Button>
          </div>
          <DataTable
            caption="Daftar akun pengguna dan staf"
            keyField="id_user"
            rows={users}
            loading={loading}
            error={loadError}
            onRetry={loadAll}
            columns={[
              { key: 'username', label: 'Username', cellClassName: 'font-medium tabular-nums', accessor: 'username' },
              { key: 'nama', label: 'Nama lengkap', cellClassName: 'font-medium', accessor: 'nama_lengkap' },
              { key: 'role', label: 'Peran', accessor: 'role' },
              { key: 'dokter', label: 'Tautan dokter', render: (u) => u.nama_dokter || '-' },
              { key: 'status', label: 'Status', render: (u) => <StatusText status={Number(u.is_active) === 1 ? 'Aktif' : 'Nonaktif'} /> },
              {
                key: 'edit',
                label: 'Edit',
                align: 'right',
                render: (u) => (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setUserModal({
                        open: true,
                        editingId: u.id_user,
                        data: {
                          username: u.username,
                          password: '',
                          nama_lengkap: u.nama_lengkap,
                          role: u.role,
                          id_dokter: u.id_dokter || '',
                          is_active: u.is_active,
                        },
                      })
                    }
                  >
                    Edit
                  </Button>
                ),
              },
            ]}
          />
        </section>
      )}

      {subTab === 'roles' && (
        <section className="space-y-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Matriks izin akses peran</h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Centang kotak untuk mengatur izin lihat, buat, edit, hapus, dan cetak per modul.
            </p>
          </div>
          <DataTable
            caption="Matriks izin akses peran"
            keyField="id_perm"
            rows={permissions}
            loading={loading}
            error={loadError}
            onRetry={loadAll}
            dense
            maxHeight="max-h-[520px]"
            columns={[
              { key: 'role', label: 'Peran', cellClassName: 'font-medium', accessor: 'role' },
              { key: 'module', label: 'Modul', cellClassName: 'font-medium', accessor: 'module' },
              ...[
                ['can_view', 'Lihat'],
                ['can_create', 'Buat'],
                ['can_edit', 'Edit'],
                ['can_delete', 'Hapus'],
                ['can_print', 'Cetak'],
              ].map(([field, label]) => ({
                key: field,
                label,
                align: 'center',
                render: (p) => (
                  <input
                    type="checkbox"
                    aria-label={`${label} modul ${p.module} untuk peran ${p.role}`}
                    checked={Number(p[field]) === 1}
                    onChange={() => togglePermission(p, field)}
                    className="w-5 h-5 cursor-pointer accent-[var(--accent)]"
                  />
                ),
              })),
            ]}
          />
        </section>
      )}

      {subTab === 'dokter' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Master data dokter ({dokter.length})
            </h2>
            <Button
              variant="primary"
              onClick={() =>
                setDokterModal({
                  open: true,
                  editingId: null,
                  data: { nama_dokter: '', spesialisasi: '', no_str: '', no_hp: '', id_poli: poliklinik[0]?.id_poli || '', tarif_dokter: 50000, kuota_harian: 25, status_aktif: 1 },
                })
              }
            >
              Tambah dokter
            </Button>
          </div>
          <DataTable
            caption="Master data dokter"
            keyField="id_dokter"
            rows={dokter}
            loading={loading}
            error={loadError}
            onRetry={loadAll}
            columns={[
              { key: 'nama', label: 'Nama dokter', cellClassName: 'font-medium', accessor: 'nama_dokter' },
              {
                key: 'str',
                label: 'No. STR & spesialisasi',
                render: (d) => (
                  <span>
                    <span className="tabular-nums font-medium">{d.no_str}</span> · {d.spesialisasi}
                  </span>
                ),
              },
              { key: 'poli', label: 'Poliklinik', accessor: 'nama_poli' },
              { key: 'tarif', label: 'Tarif jasa', align: 'right', render: (d) => formatRupiah(d.tarif_dokter) },
              { key: 'kuota', label: 'Kuota/hr', align: 'right', accessor: 'kuota_harian' },
              { key: 'status', label: 'Status', render: (d) => <StatusText status={Number(d.status_aktif) === 1 ? 'Aktif' : 'Nonaktif'} /> },
              {
                key: 'edit',
                label: 'Edit',
                align: 'right',
                render: (d) => (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setDokterModal({
                        open: true,
                        editingId: d.id_dokter,
                        data: {
                          nama_dokter: d.nama_dokter,
                          spesialisasi: d.spesialisasi,
                          no_str: d.no_str,
                          no_hp: d.no_hp || '',
                          id_poli: d.id_poli,
                          tarif_dokter: d.tarif_dokter || 50000,
                          kuota_harian: d.kuota_harian || 25,
                          status_aktif: d.status_aktif,
                        },
                      })
                    }
                  >
                    Edit
                  </Button>
                ),
              },
            ]}
          />
        </section>
      )}

      {subTab === 'poli' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Master poliklinik ({poliklinik.length})
            </h2>
            <Button
              variant="primary"
              onClick={() =>
                setPoliModal({
                  open: true,
                  editingId: null,
                  data: { kode_poli: '', nama_poli: '', lokasi: '', tarif_konsultasi: 75000, status_aktif: 1 },
                })
              }
            >
              Tambah poliklinik
            </Button>
          </div>
          <DataTable
            caption="Master poliklinik"
            keyField="id_poli"
            rows={poliklinik}
            loading={loading}
            error={loadError}
            onRetry={loadAll}
            columns={[
              { key: 'kode', label: 'Kode', cellClassName: 'tabular-nums font-medium', accessor: 'kode_poli' },
              { key: 'nama', label: 'Nama poliklinik', cellClassName: 'font-medium', accessor: 'nama_poli' },
              { key: 'lokasi', label: 'Lokasi gedung', render: (pl) => pl.lokasi || '-' },
              { key: 'tarif', label: 'Tarif konsultasi', align: 'right', render: (pl) => formatRupiah(pl.tarif_konsultasi) },
              { key: 'status', label: 'Status', render: (pl) => <StatusText status={Number(pl.status_aktif) === 1 ? 'Aktif' : 'Nonaktif'} /> },
              {
                key: 'edit',
                label: 'Edit',
                align: 'right',
                render: (pl) => (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setPoliModal({
                        open: true,
                        editingId: pl.id_poli,
                        data: {
                          kode_poli: pl.kode_poli || '',
                          nama_poli: pl.nama_poli,
                          lokasi: pl.lokasi || '',
                          tarif_konsultasi: pl.tarif_konsultasi || 75000,
                          status_aktif: pl.status_aktif ?? 1,
                        },
                      })
                    }
                  >
                    Edit
                  </Button>
                ),
              },
            ]}
          />
        </section>
      )}

      {subTab === 'ruangan' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Master kamar rawat inap ({ruangan.length})
            </h2>
            <Button
              variant="primary"
              onClick={() =>
                setRuangModal({
                  open: true,
                  editingId: null,
                  data: { nama_ruangan: '', kelas: 'III', kapasitas: 2, tarif_per_hari: 150000, status_ruangan: 'Tersedia' },
                })
              }
            >
              Tambah ruangan
            </Button>
          </div>
          <DataTable
            caption="Master kamar rawat inap"
            keyField="id_ruangan"
            rows={ruangan}
            loading={loading}
            error={loadError}
            onRetry={loadAll}
            columns={[
              { key: 'nama', label: 'Nama ruangan', cellClassName: 'font-medium', accessor: 'nama_ruangan' },
              { key: 'kelas', label: 'Kelas', render: (r) => `Kelas ${r.kelas}` },
              { key: 'kapasitas', label: 'Terisi / kapasitas', align: 'right', render: (r) => `${r.terisi}/${r.kapasitas} bed` },
              { key: 'tarif', label: 'Tarif / hari', align: 'right', render: (r) => formatRupiah(r.tarif_per_hari) },
              { key: 'status', label: 'Status', render: (r) => <StatusText status={r.status_ruangan || 'Tersedia'} /> },
              {
                key: 'edit',
                label: 'Edit',
                align: 'right',
                render: (r) => (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setRuangModal({
                        open: true,
                        editingId: r.id_ruangan,
                        data: {
                          nama_ruangan: r.nama_ruangan,
                          kelas: r.kelas,
                          kapasitas: r.kapasitas,
                          tarif_per_hari: r.tarif_per_hari,
                          status_ruangan: r.status_ruangan || 'Tersedia',
                        },
                      })
                    }
                  >
                    Edit
                  </Button>
                ),
              },
            ]}
          />
        </section>
      )}

      {subTab === 'tarif' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Tarif layanan &amp; tindakan medis ({tarif.length})
            </h2>
            <Button
              variant="primary"
              onClick={() =>
                setTarifModal({
                  open: true,
                  editingId: null,
                  data: { kode_tarif: '', nama_layanan: '', kategori: 'Tindakan', tarif: 50000, aktif: 1 },
                })
              }
            >
              Tambah tarif layanan
            </Button>
          </div>
          <DataTable
            caption="Tarif layanan dan tindakan medis"
            keyField="id_tarif"
            rows={tarif}
            loading={loading}
            error={loadError}
            onRetry={loadAll}
            columns={[
              { key: 'kode', label: 'Kode', cellClassName: 'tabular-nums font-medium', accessor: 'kode_tarif' },
              { key: 'nama', label: 'Nama layanan', cellClassName: 'font-medium', accessor: 'nama_layanan' },
              { key: 'kategori', label: 'Kategori', accessor: 'kategori' },
              { key: 'tarif', label: 'Tarif', align: 'right', render: (t) => formatRupiah(t.tarif) },
              { key: 'status', label: 'Status', render: (t) => <StatusText status={Number(t.aktif) === 1 ? 'Aktif' : 'Nonaktif'} /> },
              {
                key: 'edit',
                label: 'Edit',
                align: 'right',
                render: (t) => (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setTarifModal({
                        open: true,
                        editingId: t.id_tarif,
                        data: {
                          kode_tarif: t.kode_tarif,
                          nama_layanan: t.nama_layanan,
                          kategori: t.kategori,
                          tarif: t.tarif,
                          aktif: t.aktif,
                        },
                      })
                    }
                  >
                    Edit
                  </Button>
                ),
              },
            ]}
          />
        </section>
      )}

      {subTab === 'pengaturan' && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <FormSection
            title="Identitas rumah sakit & template dokumen resmi"
            description="Digunakan pada kop surat Dokumen & cetak serta perhitungan biaya administrasi."
          >
            {[
              ['nama_rs', 'Nama resmi rumah sakit'],
              ['kode_faskes', 'Kode registrasi fasyankes Kemenkes'],
              ['alamat_rs', 'Alamat lengkap kop surat'],
              ['telepon_rs', 'Nomor telepon & IGD'],
              ['email_rs', 'Email resmi RS'],
              ['kota_rs', 'Kota penerbitan tanda tangan'],
              ['direktur_rs', 'Nama direktur rumah sakit'],
              ['tarif_admin_default', 'Tarif administrasi registrasi (Rp)'],
            ].map(([key, label]) => (
              <FormField key={key} label={label} htmlFor={`set-${key}`}>
                <input
                  id={`set-${key}`}
                  value={settingsMap[key] || ''}
                  onChange={(e) => setSettingsMap({ ...settingsMap, [key]: e.target.value })}
                  className="mc-input"
                />
              </FormField>
            ))}

            <FormField label="Catatan kaki standar dokumen cetak" htmlFor="set-footer">
              <textarea
                id="set-footer"
                rows={2}
                value={settingsMap.footer_dokumen || ''}
                onChange={(e) => setSettingsMap({ ...settingsMap, footer_dokumen: e.target.value })}
                className="mc-input"
              />
            </FormField>

            <div className="pt-2">
              <Button type="submit" variant="primary">
                Simpan konfigurasi RS
              </Button>
            </div>
          </FormSection>
        </form>
      )}

      {subTab === 'audit' && (
        <section className="space-y-4">
          <FilterBar>
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                Log aktivitas sistem ({auditLogs.length})
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Merekam seluruh aksi autentikasi, pendaftaran, klinis, farmasi, kasir, dan administrasi.
              </p>
            </div>
            <FormField label="Cari aktivitas" htmlFor="audit-search">
              <input
                id="audit-search"
                placeholder="Cari pengguna, aksi, atau detail"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                className="mc-input w-full sm:w-[260px]"
              />
            </FormField>
          </FilterBar>

          <DataTable
            caption="Log aktivitas sistem"
            keyField="id_log"
            rows={auditLogs}
            loading={loading}
            error={loadError}
            onRetry={loadAll}
            dense
            maxHeight="max-h-[520px]"
            columns={[
              {
                key: 'waktu',
                label: 'Waktu',
                cellClassName: 'tabular-nums whitespace-nowrap text-[var(--text-secondary)]',
                render: (a) => formatDateTime(a.created_at),
              },
              {
                key: 'user',
                label: 'Pengguna / peran',
                render: (a) => (
                  <span>
                    <strong className="font-medium">{a.username}</strong>{' '}
                    <span className="text-[12px] text-[var(--text-secondary)]">({a.role})</span>
                  </span>
                ),
              },
              { key: 'modul', label: 'Modul', accessor: 'modul' },
              { key: 'aksi', label: 'Aksi', cellClassName: 'font-medium', accessor: 'aksi' },
              { key: 'detail', label: 'Detail', cellClassName: 'max-w-[360px] truncate text-[var(--text-secondary)]', render: (a) => a.detail || '-' },
            ]}
          />
        </section>
      )}

      {subTab === 'backup' && (
        <FormSection
          title="Cadangan & pemulihan data"
          description="Ekspor seluruh data operasional rumah sakit ke dalam satu berkas cadangan SQL untuk keperluan arsip atau pemulihan sistem."
        >
          <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
            Berkas cadangan mencakup data pasien, kunjungan, rekam medis, rawat inap, farmasi, transaksi kasir, dan pengaturan sistem dalam format standar yang dapat dipulihkan oleh administrator server.
          </p>
          <div>
            <Button variant="primary" onClick={handleDownloadBackup}>
              Unduh cadangan data
            </Button>
          </div>
        </FormSection>
      )}

      <Modal
        open={userModal.open}
        title={userModal.editingId ? 'Edit akun pengguna' : 'Tambah akun pengguna baru'}
        onClose={() => setUserModal({ ...userModal, open: false })}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          <FormSection>
            <FormField label="Username" htmlFor="usr-username" required>
              <input
                id="usr-username"
                disabled={Boolean(userModal.editingId)}
                value={userModal.data.username}
                onChange={(e) => setUserModal({ ...userModal, data: { ...userModal.data, username: e.target.value } })}
                className="mc-input tabular-nums"
                required
              />
            </FormField>
            <FormField label="Nama lengkap" htmlFor="usr-nama" required>
              <input
                id="usr-nama"
                value={userModal.data.nama_lengkap}
                onChange={(e) => setUserModal({ ...userModal, data: { ...userModal.data, nama_lengkap: e.target.value } })}
                className="mc-input"
                required
              />
            </FormField>
            <FormField
              label={userModal.editingId ? 'Kata sandi baru (kosongkan jika tidak diubah)' : 'Kata sandi (min. 6 karakter)'}
              htmlFor="usr-pass"
              required={!userModal.editingId}
            >
              <input
                id="usr-pass"
                type="password"
                value={userModal.data.password}
                onChange={(e) => setUserModal({ ...userModal, data: { ...userModal.data, password: e.target.value } })}
                className="mc-input"
                required={!userModal.editingId}
              />
            </FormField>
            <FormField label="Peran" htmlFor="usr-role" required>
              <select
                id="usr-role"
                value={userModal.data.role}
                onChange={(e) => setUserModal({ ...userModal, data: { ...userModal.data, role: e.target.value } })}
                className="mc-input"
              >
                <option value="admin">Administrator</option>
                <option value="dokter">Dokter</option>
                <option value="perawat">Perawat</option>
                <option value="apoteker">Apoteker</option>
                <option value="kasir">Kasir</option>
              </select>
            </FormField>
            <FormField label="Status akun" htmlFor="usr-status">
              <select
                id="usr-status"
                value={userModal.data.is_active}
                onChange={(e) => setUserModal({ ...userModal, data: { ...userModal.data, is_active: Number(e.target.value) } })}
                className="mc-input"
              >
                <option value={1}>Aktif</option>
                <option value={0}>Nonaktif</option>
              </select>
            </FormField>
            {userModal.data.role === 'dokter' && (
              <FormField label="Tautkan ke profil dokter" htmlFor="usr-dokter">
                <select
                  id="usr-dokter"
                  value={userModal.data.id_dokter}
                  onChange={(e) => setUserModal({ ...userModal, data: { ...userModal.data, id_dokter: e.target.value } })}
                  className="mc-input"
                >
                  <option value="">Tidak ditautkan</option>
                  {dokter.map((d) => <option key={d.id_dokter} value={d.id_dokter}>{d.nama_dokter}</option>)}
                </select>
              </FormField>
            )}
          </FormSection>
          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-divider)]">
            <Button variant="secondary" onClick={() => setUserModal({ ...userModal, open: false })}>Batal</Button>
            <Button type="submit" variant="primary">Simpan akun</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={dokterModal.open}
        title={dokterModal.editingId ? 'Edit master dokter' : 'Tambah dokter baru'}
        onClose={() => setDokterModal({ ...dokterModal, open: false })}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveDokter} className="space-y-4">
          <FormSection>
            <FormField label="Nama lengkap & gelar dokter" htmlFor="dok-nama" required>
              <input
                id="dok-nama"
                value={dokterModal.data.nama_dokter}
                onChange={(e) => setDokterModal({ ...dokterModal, data: { ...dokterModal.data, nama_dokter: e.target.value } })}
                className="mc-input"
                required
              />
            </FormField>
            <FormField label="Spesialisasi" htmlFor="dok-spes" required>
              <input
                id="dok-spes"
                value={dokterModal.data.spesialisasi}
                onChange={(e) => setDokterModal({ ...dokterModal, data: { ...dokterModal.data, spesialisasi: e.target.value } })}
                className="mc-input"
                required
              />
            </FormField>
            <FormField label="Nomor STR" htmlFor="dok-str" required>
              <input
                id="dok-str"
                value={dokterModal.data.no_str}
                onChange={(e) => setDokterModal({ ...dokterModal, data: { ...dokterModal.data, no_str: e.target.value } })}
                className="mc-input tabular-nums"
                required
              />
            </FormField>
            <FormField label="Poliklinik" htmlFor="dok-poli" required>
              <select
                id="dok-poli"
                value={dokterModal.data.id_poli}
                onChange={(e) => setDokterModal({ ...dokterModal, data: { ...dokterModal.data, id_poli: e.target.value } })}
                className="mc-input"
                required
              >
                {poliklinik.map((pl) => <option key={pl.id_poli} value={pl.id_poli}>{pl.nama_poli}</option>)}
              </select>
            </FormField>
            <FormField label="No. telepon" htmlFor="dok-hp">
              <input
                id="dok-hp"
                value={dokterModal.data.no_hp}
                onChange={(e) => setDokterModal({ ...dokterModal, data: { ...dokterModal.data, no_hp: e.target.value } })}
                className="mc-input tabular-nums"
              />
            </FormField>
            <FormField label="Tarif jasa (Rp)" htmlFor="dok-tarif">
              <input
                id="dok-tarif"
                type="number"
                value={dokterModal.data.tarif_dokter}
                onChange={(e) => setDokterModal({ ...dokterModal, data: { ...dokterModal.data, tarif_dokter: Number(e.target.value) } })}
                className="mc-input tabular-nums"
              />
            </FormField>
            <FormField label="Kuota harian" htmlFor="dok-kuota">
              <input
                id="dok-kuota"
                type="number"
                value={dokterModal.data.kuota_harian}
                onChange={(e) => setDokterModal({ ...dokterModal, data: { ...dokterModal.data, kuota_harian: Number(e.target.value) } })}
                className="mc-input tabular-nums"
              />
            </FormField>
            <FormField label="Status" htmlFor="dok-status">
              <select
                id="dok-status"
                value={dokterModal.data.status_aktif}
                onChange={(e) => setDokterModal({ ...dokterModal, data: { ...dokterModal.data, status_aktif: Number(e.target.value) } })}
                className="mc-input"
              >
                <option value={1}>Aktif</option>
                <option value={0}>Nonaktif</option>
              </select>
            </FormField>
          </FormSection>
          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-divider)]">
            <Button variant="secondary" onClick={() => setDokterModal({ ...dokterModal, open: false })}>Batal</Button>
            <Button type="submit" variant="primary">Simpan dokter</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={poliModal.open}
        title={poliModal.editingId ? 'Edit poliklinik' : 'Tambah poliklinik'}
        onClose={() => setPoliModal({ ...poliModal, open: false })}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSavePoli} className="space-y-4">
          <FormSection>
            <FormField label="Kode poli" htmlFor="poli-kode" required>
              <input
                id="poli-kode"
                value={poliModal.data.kode_poli}
                onChange={(e) => setPoliModal({ ...poliModal, data: { ...poliModal.data, kode_poli: e.target.value } })}
                className="mc-input tabular-nums"
                placeholder="UMU"
                required
              />
            </FormField>
            <FormField label="Nama poliklinik" htmlFor="poli-nama" required>
              <input
                id="poli-nama"
                value={poliModal.data.nama_poli}
                onChange={(e) => setPoliModal({ ...poliModal, data: { ...poliModal.data, nama_poli: e.target.value } })}
                className="mc-input"
                required
              />
            </FormField>
            <FormField label="Lokasi gedung / lantai" htmlFor="poli-lokasi">
              <input
                id="poli-lokasi"
                value={poliModal.data.lokasi}
                onChange={(e) => setPoliModal({ ...poliModal, data: { ...poliModal.data, lokasi: e.target.value } })}
                className="mc-input"
              />
            </FormField>
            <FormField label="Tarif konsultasi poli (Rp)" htmlFor="poli-tarif">
              <input
                id="poli-tarif"
                type="number"
                value={poliModal.data.tarif_konsultasi}
                onChange={(e) => setPoliModal({ ...poliModal, data: { ...poliModal.data, tarif_konsultasi: Number(e.target.value) } })}
                className="mc-input tabular-nums"
              />
            </FormField>
          </FormSection>
          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-divider)]">
            <Button variant="secondary" onClick={() => setPoliModal({ ...poliModal, open: false })}>Batal</Button>
            <Button type="submit" variant="primary">Simpan poliklinik</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={ruangModal.open}
        title={ruangModal.editingId ? 'Edit ruangan rawat inap' : 'Tambah ruangan rawat inap'}
        onClose={() => setRuangModal({ ...ruangModal, open: false })}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveRuang} className="space-y-4">
          <FormSection>
            <FormField label="Nama ruangan" htmlFor="ruang-nama" required>
              <input
                id="ruang-nama"
                value={ruangModal.data.nama_ruangan}
                onChange={(e) => setRuangModal({ ...ruangModal, data: { ...ruangModal.data, nama_ruangan: e.target.value } })}
                className="mc-input"
                required
              />
            </FormField>
            <FormField label="Kelas" htmlFor="ruang-kelas">
              <select
                id="ruang-kelas"
                value={ruangModal.data.kelas}
                onChange={(e) => setRuangModal({ ...ruangModal, data: { ...ruangModal.data, kelas: e.target.value } })}
                className="mc-input"
              >
                <option value="VIP">VIP</option>
                <option value="I">I</option>
                <option value="II">II</option>
                <option value="III">III</option>
              </select>
            </FormField>
            <FormField label="Kapasitas bed" htmlFor="ruang-kap">
              <input
                id="ruang-kap"
                type="number"
                min="1"
                value={ruangModal.data.kapasitas}
                onChange={(e) => setRuangModal({ ...ruangModal, data: { ...ruangModal.data, kapasitas: Number(e.target.value) } })}
                className="mc-input tabular-nums"
              />
            </FormField>
            <FormField label="Tarif / hari (Rp)" htmlFor="ruang-tarif">
              <input
                id="ruang-tarif"
                type="number"
                value={ruangModal.data.tarif_per_hari}
                onChange={(e) => setRuangModal({ ...ruangModal, data: { ...ruangModal.data, tarif_per_hari: Number(e.target.value) } })}
                className="mc-input tabular-nums"
              />
            </FormField>
            <FormField label="Status ruangan" htmlFor="ruang-status">
              <select
                id="ruang-status"
                value={ruangModal.data.status_ruangan}
                onChange={(e) => setRuangModal({ ...ruangModal, data: { ...ruangModal.data, status_ruangan: e.target.value } })}
                className="mc-input"
              >
                <option value="Tersedia">Tersedia</option>
                <option value="Perbaikan">Perbaikan</option>
              </select>
            </FormField>
          </FormSection>
          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-divider)]">
            <Button variant="secondary" onClick={() => setRuangModal({ ...ruangModal, open: false })}>Batal</Button>
            <Button type="submit" variant="primary">Simpan ruangan</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={tarifModal.open}
        title={tarifModal.editingId ? 'Edit tarif layanan' : 'Tambah tarif layanan'}
        onClose={() => setTarifModal({ ...tarifModal, open: false })}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveTarif} className="space-y-4">
          <FormSection>
            <FormField label="Kode tarif" htmlFor="tarif-kode" required>
              <input
                id="tarif-kode"
                disabled={Boolean(tarifModal.editingId)}
                value={tarifModal.data.kode_tarif}
                onChange={(e) => setTarifModal({ ...tarifModal, data: { ...tarifModal.data, kode_tarif: e.target.value } })}
                className="mc-input tabular-nums"
                required
              />
            </FormField>
            <FormField label="Nama layanan medis" htmlFor="tarif-nama" required>
              <input
                id="tarif-nama"
                value={tarifModal.data.nama_layanan}
                onChange={(e) => setTarifModal({ ...tarifModal, data: { ...tarifModal.data, nama_layanan: e.target.value } })}
                className="mc-input"
                required
              />
            </FormField>
            <FormField label="Kategori" htmlFor="tarif-kat">
              <select
                id="tarif-kat"
                value={tarifModal.data.kategori}
                onChange={(e) => setTarifModal({ ...tarifModal, data: { ...tarifModal.data, kategori: e.target.value } })}
                className="mc-input"
              >
                <option value="Konsultasi">Konsultasi</option>
                <option value="Tindakan">Tindakan</option>
                <option value="Laboratorium">Laboratorium</option>
                <option value="Radiologi">Radiologi</option>
                <option value="Administrasi">Administrasi</option>
              </select>
            </FormField>
            <FormField label="Tarif (Rp)" htmlFor="tarif-harga">
              <input
                id="tarif-harga"
                type="number"
                value={tarifModal.data.tarif}
                onChange={(e) => setTarifModal({ ...tarifModal, data: { ...tarifModal.data, tarif: Number(e.target.value) } })}
                className="mc-input tabular-nums"
              />
            </FormField>
          </FormSection>
          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-divider)]">
            <Button variant="secondary" onClick={() => setTarifModal({ ...tarifModal, open: false })}>Batal</Button>
            <Button type="submit" variant="primary">Simpan tarif</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
