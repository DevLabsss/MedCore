import { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import {
  PageHeader,
  Toast,
  StatusText,
  Modal,
  ConfirmDialog,
  EmptyState,
  DataTable,
  Tabs,
  FilterBar,
  FormField,
  FormSection,
  Button,
  PatientRmButton,
} from '../components/ui';
import { formatRupiah, formatDate, formatDateTime } from '../utils/format';

const EMPTY_OBAT = {
  kode_obat: '',
  nama_obat: '',
  kategori: 'Obat Umum',
  satuan: 'strip',
  harga_beli: 5000,
  harga: 8000,
  stok: 50,
  stok_minimum: 20,
  tgl_kadaluarsa: '',
};

export default function FarmasiPage({ user, onOpenPatientProfile, onQuickDocument }) {
  const [subTab, setSubTab] = useState('resep');
  const [obat, setObat] = useState([]);
  const [resep, setResep] = useState([]);
  const [kunjungan, setKunjungan] = useState([]);
  const [mutasi, setMutasi] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedResepId, setSelectedResepId] = useState('');
  const [detailResep, setDetailResep] = useState([]);
  const [notif, setNotif] = useState(null);
  const [searchObat, setSearchObat] = useState('');

  const [itemForm, setItemForm] = useState({
    id_obat: '',
    jumlah: 1,
    dosis: '500mg',
    aturan_pakai: '3 x 1 sesudah makan',
  });

  const [showNewResep, setShowNewResep] = useState(false);
  const [newResepVisit, setNewResepVisit] = useState('');
  const [newResepNote, setNewResepNote] = useState('');

  const [obatModal, setObatModal] = useState({ open: false, editingId: null, data: EMPTY_OBAT });
  const [adjustModal, setAdjustModal] = useState(null);
  const [cancelResepConfirm, setCancelResepConfirm] = useState(null);

  const canManageObat = ['admin', 'apoteker'].includes(user?.role);
  const canCreateResep = ['admin', 'dokter', 'apoteker'].includes(user?.role);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [obRes, rspRes, kjRes, mutRes] = await Promise.all([
        api.get('/farmasi/obat', { params: { q: searchObat || undefined } }),
        api.get('/farmasi/resep'),
        api.get('/kunjungan/laporan'),
        api.get('/farmasi/mutasi'),
      ]);
      setObat(obRes.data);
      setResep(rspRes.data);
      setKunjungan(kjRes.data.filter((k) => k.status !== 'Batal'));
      setMutasi(mutRes.data);

      if (!selectedResepId && rspRes.data.length > 0) {
        setSelectedResepId(String(rspRes.data[0].id_resep));
      }
      if (!itemForm.id_obat && obRes.data.length > 0) {
        setItemForm((prev) => ({ ...prev, id_obat: obRes.data[0].id_obat }));
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal memuat data farmasi.';
      setLoadError(msg);
      setNotif({ type: 'err', text: msg });
    } finally {
      setLoading(false);
    }
  }, [searchObat, selectedResepId, itemForm.id_obat]);

  const loadDetail = useCallback(async (idRsp) => {
    if (!idRsp) {
      setDetailResep([]);
      return;
    }
    try {
      const res = await api.get(`/farmasi/resep/${idRsp}/detail`);
      setDetailResep(res.data);
    } catch {
      setDetailResep([]);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadDetail(selectedResepId);
  }, [selectedResepId, loadDetail]);

  const currentResep = resep.find((r) => String(r.id_resep) === String(selectedResepId));

  const handleCreateResep = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/farmasi/resep', {
        id_kunjungan: newResepVisit,
        catatan_resep: newResepNote,
      });
      setNotif({ type: 'ok', text: res.data.message });
      setShowNewResep(false);
      setNewResepVisit('');
      setNewResepNote('');
      await loadAll();
      setSelectedResepId(String(res.data.id_resep));
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal membuat header resep.' });
    }
  };

  const handleTambahObatResep = async (e) => {
    e.preventDefault();
    if (!selectedResepId) return;
    try {
      const res = await api.post('/farmasi/resep/detail', {
        id_resep: Number(selectedResepId),
        ...itemForm,
      });
      setNotif({ type: 'ok', text: res.data.message });
      await loadAll();
      await loadDetail(selectedResepId);
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Stok obat tidak mencukupi atau gagal memproses.' });
    }
  };

  const handleHapusItem = async (id_detail) => {
    try {
      const res = await api.delete(`/farmasi/resep/detail/${id_detail}`);
      setNotif({ type: 'ok', text: res.data.message });
      await loadAll();
      await loadDetail(selectedResepId);
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal membatalkan item obat.' });
    }
  };

  const handleStatusResep = async (id_resep, status_resep) => {
    try {
      const res = await api.patch(`/farmasi/resep/${id_resep}/status`, { status_resep });
      setNotif({ type: 'ok', text: res.data.message });
      setCancelResepConfirm(null);
      await loadAll();
      await loadDetail(selectedResepId);
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal memperbarui status resep.' });
    }
  };

  const handleSaveObat = async (e) => {
    e.preventDefault();
    try {
      if (obatModal.editingId) {
        const res = await api.put(`/farmasi/obat/${obatModal.editingId}`, obatModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      } else {
        const res = await api.post('/farmasi/obat', obatModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      }
      setObatModal({ open: false, editingId: null, data: EMPTY_OBAT });
      loadAll();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menyimpan master obat.' });
    }
  };

  const handleSaveAdjust = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/farmasi/obat/${adjustModal.id_obat}/penyesuaian`, {
        jenis_mutasi: adjustModal.jenis_mutasi,
        jumlah: Number(adjustModal.jumlah),
        keterangan: adjustModal.keterangan,
      });
      setNotif({ type: 'ok', text: res.data.message });
      setAdjustModal(null);
      loadAll();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menyesuaikan stok obat.' });
    }
  };

  const lowStockCount = obat.filter((o) => Number(o.is_low_stock) === 1).length;

  const tabItems = [
    { id: 'resep', label: `Pelayanan resep (${resep.length})` },
    { id: 'inventori', label: `Master & stok obat (${obat.length})` },
    { id: 'mutasi', label: 'Kartu riwayat mutasi stok' },
  ];

  const resepItemColumns = [
    {
      key: 'obat',
      label: 'Kode & nama obat',
      render: (d) => (
        <div>
          <div className="font-medium text-[var(--text-primary)]">{d.nama_obat}</div>
          <div className="text-[12px] text-[var(--text-secondary)] tabular-nums">{d.kode_obat || '-'}</div>
        </div>
      ),
    },
    {
      key: 'qty',
      label: 'Kuantitas',
      align: 'right',
      render: (d) => <span className="font-medium">{d.jumlah} {d.satuan}</span>,
    },
    {
      key: 'aturan',
      label: 'Dosis & aturan pakai',
      render: (d) => (
        <span>
          {d.dosis && <strong className="font-medium">{d.dosis} · </strong>}
          {d.aturan_pakai}
        </span>
      ),
    },
    {
      key: 'subtotal',
      label: 'Subtotal',
      align: 'right',
      render: (d) => (
        <span className="font-medium">
          {formatRupiah(d.subtotal || Number(d.jumlah) * Number(d.harga))}
        </span>
      ),
    },
    ...(canManageObat
      ? [
          {
            key: 'retur',
            label: 'Retur',
            align: 'right',
            render: (d) => (
              <Button variant="danger" onClick={() => handleHapusItem(d.id_detail)}>
                Retur
              </Button>
            ),
          },
        ]
      : []),
  ];

  const obatColumns = [
    {
      key: 'kode',
      label: 'Kode',
      cellClassName: 'tabular-nums font-medium whitespace-nowrap',
      render: (o) => o.kode_obat || `OBT-${o.id_obat}`,
    },
    {
      key: 'nama',
      label: 'Nama obat & kategori',
      render: (o) => (
        <div>
          <div className="font-medium text-[var(--text-primary)]">{o.nama_obat}</div>
          <div className="text-[12px] text-[var(--text-secondary)]">{o.kategori}</div>
        </div>
      ),
    },
    {
      key: 'harga',
      label: 'Harga beli / jual',
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      render: (o) => (
        <div>
          <div className="text-[12px] text-[var(--text-secondary)]">Beli: {formatRupiah(o.harga_beli)}</div>
          <div className="font-medium">Jual: {formatRupiah(o.harga)}</div>
        </div>
      ),
    },
    {
      key: 'stok',
      label: 'Stok / min',
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      render: (o) => (
        <div>
          <span className={`font-semibold ${Number(o.is_low_stock) ? 'text-[var(--danger)]' : 'text-[var(--accent)]'}`}>
            {o.stok}
          </span>{' '}
          <span className="text-[12px] text-[var(--text-secondary)]">
            / min {o.stok_minimum} {o.satuan}
          </span>
        </div>
      ),
    },
    {
      key: 'exp',
      label: 'Kedaluwarsa',
      cellClassName: 'whitespace-nowrap tabular-nums',
      render: (o) => (
        <div>
          <div>{formatDate(o.tgl_kadaluarsa)}</div>
          {Number(o.is_expired) === 1 ? (
            <div className="text-[12px] font-medium text-[var(--danger)]">Kedaluwarsa</div>
          ) : Number(o.is_expiring_soon) === 1 ? (
            <div className="text-[12px] font-medium text-[var(--warning-text)]">Segera kedaluwarsa (&lt;90 hr)</div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status stok',
      render: (o) => <StatusText status={Number(o.is_low_stock) ? 'KRITIS' : 'AMAN'} />,
    },
    ...(canManageObat
      ? [
          {
            key: 'kelola',
            label: 'Kelola',
            align: 'right',
            render: (o) => (
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  variant="secondary"
                  onClick={() =>
                    setAdjustModal({
                      id_obat: o.id_obat,
                      nama_obat: o.nama_obat,
                      stok_saat_ini: o.stok,
                      jenis_mutasi: 'MASUK',
                      jumlah: 25,
                      keterangan: 'Penerimaan pengadaan farmasi',
                    })
                  }
                >
                  Stok
                </Button>
                <Button
                  variant="secondary"
                  onClick={() =>
                    setObatModal({
                      open: true,
                      editingId: o.id_obat,
                      data: {
                        kode_obat: o.kode_obat || '',
                        nama_obat: o.nama_obat,
                        kategori: o.kategori || 'Obat Umum',
                        satuan: o.satuan,
                        harga_beli: o.harga_beli || 0,
                        harga: o.harga,
                        stok: o.stok,
                        stok_minimum: o.stok_minimum || 20,
                        tgl_kadaluarsa: o.tgl_kadaluarsa ? String(o.tgl_kadaluarsa).slice(0, 10) : '',
                      },
                    })
                  }
                >
                  Edit
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  const mutasiColumns = [
    {
      key: 'waktu',
      label: 'Waktu',
      cellClassName: 'whitespace-nowrap tabular-nums text-[var(--text-secondary)]',
      render: (m) => formatDateTime(m.created_at),
    },
    {
      key: 'obat',
      label: 'Obat',
      render: (m) => (
        <div>
          <span className="font-medium">{m.nama_obat}</span>{' '}
          <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">({m.kode_obat})</span>
        </div>
      ),
    },
    {
      key: 'jenis',
      label: 'Jenis mutasi',
      render: (m) => <StatusText status={m.jenis_mutasi} />,
    },
    {
      key: 'qty',
      label: 'Qty',
      align: 'right',
      render: (m) => <span className="font-medium">{m.jumlah} {m.satuan}</span>,
    },
    {
      key: 'saldo',
      label: 'Saldo stok',
      align: 'right',
      render: (m) => (
        <span>
          {m.stok_sebelum} → <strong>{m.stok_sesudah}</strong>
        </span>
      ),
    },
    {
      key: 'ket',
      label: 'Referensi & keterangan',
      render: (m) => (
        <span className="text-[var(--text-secondary)]">
          {m.referensi && <strong className="text-[var(--text-primary)] tabular-nums mr-1.5">{m.referensi}</strong>}
          {m.keterangan}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Apotek & inventori"
        subtitle={`Pelayanan resep pasien, master obat, kartu mutasi stok (${lowStockCount > 0 ? `${lowStockCount} stok kritis` : 'stok aman'})`}
        actions={
          <div className="flex flex-wrap gap-2">
            {canCreateResep && (
              <Button variant="secondary" onClick={() => setShowNewResep(true)}>
                Buat resep baru
              </Button>
            )}
            {canManageObat && (
              <Button
                variant="primary"
                onClick={() => setObatModal({ open: true, editingId: null, data: EMPTY_OBAT })}
              >
                Tambah master obat
              </Button>
            )}
          </div>
        }
      />

      {notif && <Toast type={notif.type} message={notif.text} onClose={() => setNotif(null)} />}

      <Tabs
        items={tabItems}
        activeId={subTab}
        onChange={setSubTab}
        ariaLabel="Navigasi farmasi dan inventori"
      />

      {subTab === 'resep' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2 max-h-[420px] lg:max-h-[calc(100vh-240px)] overflow-y-auto pr-1">
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)] pb-1">
              Daftar resep pasien
            </h2>
            {resep.length === 0 ? (
              <EmptyState title="Belum ada resep" />
            ) : (
              <div className="space-y-2">
                {resep.map((r) => {
                  const isSelected = String(r.id_resep) === String(selectedResepId);
                  return (
                    <button
                      key={r.id_resep}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedResepId(String(r.id_resep))}
                      className={`w-full text-left p-3.5 rounded-[4px] border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] border-l-[3px] border-l-[var(--accent)]'
                          : 'bg-[var(--bg-page)] border-[var(--border-divider)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold tabular-nums text-[var(--text-primary)]">
                          {r.no_resep || `RSP-#${r.id_resep}`}
                        </span>
                        <StatusText status={r.status_resep} />
                      </div>
                      <p className="text-[14px] font-medium text-[var(--text-primary)] mt-1">
                        {r.nama_pasien} <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">({r.no_rm})</span>
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">{r.nama_dokter}</p>
                      <div className="flex items-center justify-between pt-2 mt-2 border-t border-[var(--border-row)] text-[12px] tabular-nums">
                        <span className="text-[var(--text-secondary)]">{r.jumlah_item} item obat</span>
                        <span className="font-semibold text-[var(--text-primary)]">{formatRupiah(r.total_harga_obat)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 space-y-6">
            {currentResep ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-divider)]">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                        {currentResep.no_resep || `Resep #${currentResep.id_resep}`}
                      </h2>
                      <StatusText status={currentResep.status_resep} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-[13px] text-[var(--text-secondary)]">
                      <PatientRmButton
                        idPasien={currentResep.id_pasien}
                        noRm={currentResep.no_rm}
                        onSelectPatient={onOpenPatientProfile}
                      />
                      <span className="font-medium text-[var(--text-primary)]">{currentResep.nama_pasien}</span>
                      <span>· Dokter: {currentResep.nama_dokter}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onQuickDocument && (
                      <Button
                        variant="secondary"
                        onClick={() =>
                          onQuickDocument({
                            jenis_dokumen: 'RESEP_OBAT',
                            id_resep: currentResep.id_resep,
                            id_kunjungan: currentResep.id_kunjungan,
                            id_pasien: currentResep.id_pasien,
                          })
                        }
                      >
                        Cetak resep
                      </Button>
                    )}
                    {canManageObat && currentResep.status_resep !== 'Diserahkan' && currentResep.status_resep !== 'Batal' && (
                      <Button
                        variant="primary"
                        onClick={() => handleStatusResep(currentResep.id_resep, 'Diserahkan')}
                      >
                        Serahkan obat
                      </Button>
                    )}
                    {canManageObat && currentResep.status_resep !== 'Batal' && (
                      <Button variant="danger" onClick={() => setCancelResepConfirm(currentResep)}>
                        Batalkan resep
                      </Button>
                    )}
                  </div>
                </div>

                {canCreateResep && currentResep.status_resep !== 'Batal' && (
                  <form onSubmit={handleTambahObatResep} className="pb-4 border-b border-[var(--border-divider)]">
                    <FormSection
                      title="Tambah item obat ke resep"
                      description="Penambahan item akan mengurangi stok apotek secara otomatis."
                    >
                      <FormField label="Pilih obat" htmlFor="rsp-obat" required>
                        <select
                          id="rsp-obat"
                          value={itemForm.id_obat}
                          onChange={(e) => setItemForm({ ...itemForm, id_obat: Number(e.target.value) })}
                          className="mc-input"
                          required
                        >
                          {obat.map((o) => (
                            <option key={o.id_obat} value={o.id_obat}>
                              {o.nama_obat} (Sisa: {o.stok} {o.satuan}) — {formatRupiah(o.harga)}
                            </option>
                          ))}
                        </select>
                      </FormField>
                      <FormField label="Jumlah" htmlFor="rsp-jml" required>
                        <input
                          id="rsp-jml"
                          type="number"
                          min="1"
                          value={itemForm.jumlah}
                          onChange={(e) => setItemForm({ ...itemForm, jumlah: Number(e.target.value) })}
                          className="mc-input tabular-nums"
                          required
                        />
                      </FormField>
                      <FormField label="Dosis" htmlFor="rsp-dosis">
                        <input
                          id="rsp-dosis"
                          value={itemForm.dosis}
                          onChange={(e) => setItemForm({ ...itemForm, dosis: e.target.value })}
                          className="mc-input"
                          placeholder="500mg"
                        />
                      </FormField>
                      <FormField label="Aturan pakai" htmlFor="rsp-aturan" required>
                        <input
                          id="rsp-aturan"
                          value={itemForm.aturan_pakai}
                          onChange={(e) => setItemForm({ ...itemForm, aturan_pakai: e.target.value })}
                          className="mc-input"
                          required
                        />
                      </FormField>
                      <div>
                        <Button type="submit" variant="primary">
                          Tambahkan obat ke resep
                        </Button>
                      </div>
                    </FormSection>
                  </form>
                )}

                <DataTable
                  caption="Item obat pada resep"
                  columns={resepItemColumns}
                  rows={detailResep}
                  keyField="id_detail"
                  emptyTitle="Belum ada item obat pada resep ini"
                  emptyDescription="Tambahkan obat menggunakan formulir di atas."
                />
              </div>
            ) : (
              <EmptyState title="Pilih resep di sebelah kiri atau buat resep baru" />
            )}
          </div>
        </div>
      )}

      {subTab === 'inventori' && (
        <section className="space-y-4">
          <FilterBar>
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                Master inventori obat &amp; pemantauan kedaluwarsa
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Kelola harga beli, harga jual, batas stok minimum, dan stok opname.
              </p>
            </div>
            <FormField label="Cari obat" htmlFor="obat-search">
              <input
                id="obat-search"
                type="text"
                placeholder="Cari kode, nama, atau kategori obat"
                value={searchObat}
                onChange={(e) => setSearchObat(e.target.value)}
                className="mc-input w-full sm:w-[260px]"
              />
            </FormField>
          </FilterBar>

          <DataTable
            caption="Master inventori obat"
            columns={obatColumns}
            rows={obat}
            keyField="id_obat"
            loading={loading}
            error={loadError}
            onRetry={loadAll}
            emptyTitle="Tidak ada obat ditemukan"
            maxHeight="max-h-[520px]"
          />
        </section>
      )}

      {subTab === 'mutasi' && (
        <section className="space-y-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Kartu riwayat pergerakan stok
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Mencatat seluruh pengeluaran resep, retur pembatalan, dan penyesuaian stok apoteker.
            </p>
          </div>
          <DataTable
            caption="Kartu riwayat mutasi stok"
            columns={mutasiColumns}
            rows={mutasi}
            keyField="id_mutasi"
            loading={loading}
            error={loadError}
            onRetry={loadAll}
            emptyTitle="Belum ada riwayat mutasi stok tercatat"
            maxHeight="max-h-[520px]"
          />
        </section>
      )}

      <Modal
        open={showNewResep}
        title="Buat header resep obat baru"
        subtitle="Pilih kunjungan pasien aktif untuk menerbitkan nomor resep baru."
        onClose={() => setShowNewResep(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateResep} className="space-y-4">
          <FormSection>
            <FormField label="Kunjungan pasien" htmlFor="new-rsp-visit" required>
              <select
                id="new-rsp-visit"
                value={newResepVisit}
                onChange={(e) => setNewResepVisit(e.target.value)}
                className="mc-input"
                required
              >
                <option value="">Pilih kunjungan pasien</option>
                {kunjungan.map((k) => (
                  <option key={k.id_kunjungan} value={k.id_kunjungan}>
                    {k.no_registrasi || `#${k.id_kunjungan}`} — {k.no_rm} {k.nama_pasien} ({k.nama_dokter})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Catatan resep" htmlFor="new-rsp-note">
              <input
                id="new-rsp-note"
                value={newResepNote}
                onChange={(e) => setNewResepNote(e.target.value)}
                className="mc-input"
                placeholder="Catatan khusus apoteker / alergi obat"
              />
            </FormField>
          </FormSection>
          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-divider)]">
            <Button variant="secondary" onClick={() => setShowNewResep(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary">
              Buat resep
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={obatModal.open}
        title={obatModal.editingId ? 'Perbarui data master obat' : 'Tambah master obat baru'}
        onClose={() => setObatModal({ open: false, editingId: null, data: EMPTY_OBAT })}
      >
        <form onSubmit={handleSaveObat} className="space-y-4">
          <FormSection>
            <FormField label="Kode obat" htmlFor="obat-kode">
              <input
                id="obat-kode"
                value={obatModal.data.kode_obat}
                onChange={(e) => setObatModal({ ...obatModal, data: { ...obatModal.data, kode_obat: e.target.value } })}
                className="mc-input tabular-nums"
                placeholder="Otomatis (OBT-XXXX)"
              />
            </FormField>
            <FormField label="Kategori farmakologi" htmlFor="obat-kategori">
              <input
                id="obat-kategori"
                value={obatModal.data.kategori}
                onChange={(e) => setObatModal({ ...obatModal, data: { ...obatModal.data, kategori: e.target.value } })}
                className="mc-input"
                placeholder="Analgesik, antibiotik, vitamin, dll."
              />
            </FormField>
            <FormField label="Nama obat & kekuatan sediaan" htmlFor="obat-nama" required>
              <input
                id="obat-nama"
                value={obatModal.data.nama_obat}
                onChange={(e) => setObatModal({ ...obatModal, data: { ...obatModal.data, nama_obat: e.target.value } })}
                className="mc-input"
                placeholder="Contoh: Cefixime 100mg"
                required
              />
            </FormField>
            <FormField label="Satuan" htmlFor="obat-satuan" required>
              <select
                id="obat-satuan"
                value={obatModal.data.satuan}
                onChange={(e) => setObatModal({ ...obatModal, data: { ...obatModal.data, satuan: e.target.value } })}
                className="mc-input"
              >
                <option value="strip">strip</option>
                <option value="botol">botol</option>
                <option value="ampul">ampul</option>
                <option value="tablet">tablet</option>
                <option value="tube">tube</option>
              </select>
            </FormField>
            <FormField label="Harga beli (Rp)" htmlFor="obat-beli" required>
              <input
                id="obat-beli"
                type="number"
                min="0"
                value={obatModal.data.harga_beli}
                onChange={(e) =>
                  setObatModal({ ...obatModal, data: { ...obatModal.data, harga_beli: Number(e.target.value) } })
                }
                className="mc-input tabular-nums"
                required
              />
            </FormField>
            <FormField label="Harga jual (Rp)" htmlFor="obat-jual" required>
              <input
                id="obat-jual"
                type="number"
                min="1"
                value={obatModal.data.harga}
                onChange={(e) =>
                  setObatModal({ ...obatModal, data: { ...obatModal.data, harga: Number(e.target.value) } })
                }
                className="mc-input tabular-nums"
                required
              />
            </FormField>
            {!obatModal.editingId && (
              <FormField label="Stok awal" htmlFor="obat-stok" required>
                <input
                  id="obat-stok"
                  type="number"
                  min="0"
                  value={obatModal.data.stok}
                  onChange={(e) =>
                    setObatModal({ ...obatModal, data: { ...obatModal.data, stok: Number(e.target.value) } })
                  }
                  className="mc-input tabular-nums"
                  required
                />
              </FormField>
            )}
            <FormField label="Batas stok minimum" htmlFor="obat-min" required>
              <input
                id="obat-min"
                type="number"
                min="0"
                value={obatModal.data.stok_minimum}
                onChange={(e) =>
                  setObatModal({ ...obatModal, data: { ...obatModal.data, stok_minimum: Number(e.target.value) } })
                }
                className="mc-input tabular-nums"
                required
              />
            </FormField>
            <FormField label="Tanggal kedaluwarsa" htmlFor="obat-exp">
              <input
                id="obat-exp"
                type="date"
                value={obatModal.data.tgl_kadaluarsa}
                onChange={(e) =>
                  setObatModal({ ...obatModal, data: { ...obatModal.data, tgl_kadaluarsa: e.target.value } })
                }
                className="mc-input"
              />
            </FormField>
          </FormSection>
          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-divider)]">
            <Button
              variant="secondary"
              onClick={() => setObatModal({ open: false, editingId: null, data: EMPTY_OBAT })}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary">
              Simpan master obat
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(adjustModal)}
        title={`Penyesuaian stok — ${adjustModal?.nama_obat || ''}`}
        subtitle={`Saldo stok saat ini: ${adjustModal?.stok_saat_ini ?? 0}`}
        onClose={() => setAdjustModal(null)}
        maxWidth="max-w-md"
      >
        {adjustModal && (
          <form onSubmit={handleSaveAdjust} className="space-y-4">
            <FormSection>
              <FormField label="Jenis transaksi stok" htmlFor="adj-jenis">
                <select
                  id="adj-jenis"
                  value={adjustModal.jenis_mutasi}
                  onChange={(e) => setAdjustModal({ ...adjustModal, jenis_mutasi: e.target.value })}
                  className="mc-input"
                >
                  <option value="MASUK">Penerimaan pengadaan baru (+)</option>
                  <option value="PENYESUAIAN">Koreksi stok opname (+/-)</option>
                </select>
              </FormField>
              <FormField
                label={
                  adjustModal.jenis_mutasi === 'PENYESUAIAN'
                    ? 'Jumlah perubahan (gunakan minus untuk pengurangan)'
                    : 'Jumlah perubahan'
                }
                htmlFor="adj-jml"
                required
              >
                <input
                  id="adj-jml"
                  type="number"
                  value={adjustModal.jumlah}
                  onChange={(e) => setAdjustModal({ ...adjustModal, jumlah: e.target.value })}
                  className="mc-input tabular-nums"
                  required
                />
              </FormField>
              <FormField label="Keterangan / nomor faktur" htmlFor="adj-ket" required>
                <input
                  id="adj-ket"
                  value={adjustModal.keterangan}
                  onChange={(e) => setAdjustModal({ ...adjustModal, keterangan: e.target.value })}
                  className="mc-input"
                  required
                />
              </FormField>
            </FormSection>
            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-divider)]">
              <Button variant="secondary" onClick={() => setAdjustModal(null)}>
                Batal
              </Button>
              <Button type="submit" variant="primary">
                Simpan mutasi stok
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelResepConfirm)}
        title="Batalkan resep & kembalikan stok"
        message={`Batalkan resep ${cancelResepConfirm?.no_resep || ''}? Seluruh obat pada resep ini akan dikembalikan ke stok gudang farmasi secara otomatis.`}
        confirmLabel="Ya, batalkan & retur stok"
        danger
        onConfirm={() => handleStatusResep(cancelResepConfirm.id_resep, 'Batal')}
        onCancel={() => setCancelResepConfirm(null)}
      />
    </div>
  );
}
