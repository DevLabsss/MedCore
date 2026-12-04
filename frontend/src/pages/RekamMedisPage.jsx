import { useEffect, useState, useCallback } from 'react';
import { AlertTriangle } from 'lucide-react';
import api from '../services/api';
import {
  PageHeader,
  Toast,
  Modal,
  DataTable,
  FilterBar,
  FormField,
  FormSection,
  SummaryList,
  Button,
  PaginationBar,
  PatientRmButton,
} from '../components/ui';
import { formatDate, formatDateTime, formatRupiah, calculateAge } from '../utils/format';

export default function RekamMedisPage({ user, onOpenPatientProfile, onQuickDocument }) {
  const [rekam, setRekam] = useState([]);
  const [eligibleVisits, setEligibleVisits] = useState([]);
  const [obatList, setObatList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notif, setNotif] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const [form, setForm] = useState({
    id_kunjungan: '',
    diagnosa: '',
    tindakan: '',
    biaya_tindakan: 35000,
    catatan: '',
    tekanan_darah: '',
    suhu_tubuh: '',
    berat_badan: '',
  });
  const [resepItems, setResepItems] = useState([]);

  const [amendModal, setAmendModal] = useState(null);
  const [amendReason, setAmendReason] = useState('');
  const [historyModal, setHistoryModal] = useState({ open: false, items: [], title: '' });

  const canWriteClinical = ['admin', 'dokter'].includes(user?.role);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [rmRes, eligRes, obRes] = await Promise.all([
        api.get('/rekam-medis', { params: { q: search || undefined } }),
        api.get('/rekam-medis/eligible-visits'),
        api.get('/farmasi/obat'),
      ]);
      setRekam(rmRes.data);
      setEligibleVisits(eligRes.data);
      setObatList(obRes.data);
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal memuat data rekam medis.';
      setLoadError(msg);
      setNotif({ type: 'err', text: msg });
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedVisit = eligibleVisits.find((v) => String(v.id_kunjungan) === String(form.id_kunjungan));

  const addResepRow = () => {
    if (obatList.length === 0) return;
    setResepItems([
      ...resepItems,
      { id_obat: obatList[0].id_obat, jumlah: 1, dosis: '500mg', aturan_pakai: '3 x 1 sesudah makan' },
    ]);
  };

  const updateResepRow = (idx, field, val) => {
    setResepItems(resepItems.map((it, i) => (i === idx ? { ...it, [field]: val } : it)));
  };

  const removeResepRow = (idx) => {
    setResepItems(resepItems.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/rekam-medis', {
        ...form,
        resep_items: resepItems,
      });
      setNotif({ type: 'ok', text: res.data.message });
      setForm({
        id_kunjungan: '',
        diagnosa: '',
        tindakan: '',
        biaya_tindakan: 35000,
        catatan: '',
        tekanan_darah: '',
        suhu_tubuh: '',
        berat_badan: '',
      });
      setResepItems([]);
      loadData();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menyimpan rekam medis.' });
    }
  };

  const openAmend = (rec) => {
    setAmendModal({
      id_rekam: rec.id_rekam,
      no_rm: rec.no_rm,
      nama_pasien: rec.nama_pasien,
      diagnosa: rec.diagnosa || '',
      tindakan: rec.tindakan || '',
      catatan: rec.catatan || '',
      tekanan_darah: rec.tekanan_darah || '',
      suhu_tubuh: rec.suhu_tubuh ?? '',
      berat_badan: rec.berat_badan ?? '',
      biaya_tindakan: rec.biaya_tindakan ?? 0,
    });
    setAmendReason('');
  };

  const submitAmend = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put(`/rekam-medis/${amendModal.id_rekam}`, {
        ...amendModal,
        alasan_perubahan: amendReason,
      });
      setNotif({ type: 'ok', text: res.data.message });
      setAmendModal(null);
      loadData();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menyimpan adendum rekam medis.' });
    }
  };

  const viewHistory = async (rec) => {
    try {
      const res = await api.get(`/rekam-medis/${rec.id_rekam}/riwayat`);
      setHistoryModal({
        open: true,
        items: res.data,
        title: `Riwayat revisi rekam medis — ${rec.nama_pasien} (${rec.no_rm})`,
      });
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal memuat riwayat revisi.' });
    }
  };

  const sortedRekam = [...rekam].sort((a, b) => {
    const ta = new Date(String(a?.tgl_kunjungan || 0).replace(' ', 'T')).getTime() || 0;
    const tb = new Date(String(b?.tgl_kunjungan || 0).replace(' ', 'T')).getTime() || 0;
    return tb - ta;
  });

  const paged = sortedRekam.slice((page - 1) * limit, page * limit);

  const columns = [
    {
      key: 'pasien',
      label: 'Pasien & waktu',
      render: (r) => (
        <div>
          <PatientRmButton
            idPasien={r.id_pasien}
            noRm={r.no_rm}
            onSelectPatient={onOpenPatientProfile}
          />
          <div className="font-medium text-[var(--text-primary)]">{r.nama_pasien}</div>
          <div className="text-[12px] text-[var(--text-secondary)] tabular-nums">
            {formatDateTime(r.tgl_kunjungan)}
          </div>
        </div>
      ),
    },
    {
      key: 'dokter',
      label: 'Dokter & poli',
      render: (r) => (
        <div>
          <div className="font-medium">{r.nama_dokter}</div>
          <div className="text-[12px] text-[var(--text-secondary)]">{r.nama_poli}</div>
        </div>
      ),
    },
    {
      key: 'vital',
      label: 'Tanda vital',
      cellClassName: 'tabular-nums text-[12px] whitespace-nowrap',
      render: (r) => (
        <div>
          <div>TD: {r.tekanan_darah || '-'}</div>
          <div>Suhu: {r.suhu_tubuh ? `${r.suhu_tubuh} °C` : '-'}</div>
          <div>BB: {r.berat_badan ? `${r.berat_badan} kg` : '-'}</div>
        </div>
      ),
    },
    {
      key: 'diagnosa',
      label: 'Diagnosa & tindakan',
      cellClassName: 'max-w-[260px]',
      render: (r) => (
        <div>
          <div className="font-semibold text-[var(--text-primary)]">{r.diagnosa}</div>
          <div className="text-[13px] text-[var(--text-secondary)] mt-0.5">{r.tindakan || '-'}</div>
          <div className="text-[12px] text-[var(--text-secondary)] mt-1">
            Terkunci
            {Number(r.jumlah_revisi) > 0 && (
              <span className="text-[var(--warning-text)] font-medium">
                {' '}· {r.jumlah_revisi}x adendum
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'catatan',
      label: 'Catatan klinis',
      cellClassName: 'max-w-[220px] text-[var(--text-secondary)]',
      render: (r) => r.catatan || '-',
    },
    {
      key: 'aksi',
      label: 'Dokumen & adendum',
      align: 'right',
      render: (r) => (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {onQuickDocument && canWriteClinical && (
            <>
              <Button
                variant="link"
                onClick={() =>
                  onQuickDocument({
                    jenis_dokumen: 'RINGKASAN_RM',
                    id_kunjungan: r.id_kunjungan,
                    id_pasien: r.id_pasien,
                  })
                }
              >
                Resume
              </Button>
              <Button
                variant="link"
                onClick={() =>
                  onQuickDocument({
                    jenis_dokumen: 'SURAT_SAKIT',
                    id_kunjungan: r.id_kunjungan,
                    id_pasien: r.id_pasien,
                  })
                }
              >
                Surat sakit
              </Button>
              <Button
                variant="link"
                onClick={() =>
                  onQuickDocument({
                    jenis_dokumen: 'SURAT_RUJUKAN',
                    id_kunjungan: r.id_kunjungan,
                    id_pasien: r.id_pasien,
                  })
                }
              >
                Rujuk
              </Button>
            </>
          )}
          {canWriteClinical && (
            <>
              <Button variant="secondary" onClick={() => openAmend(r)}>
                Adendum
              </Button>
              {Number(r.jumlah_revisi) > 0 && (
                <Button variant="secondary" onClick={() => viewHistory(r)}>
                  Riwayat
                </Button>
              )}
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Rekam medis (EMR)"
        subtitle="Pemeriksaan klinis dokter, tanda vital, diagnosa, tindakan medis, resep terintegrasi, dan riwayat adendum"
      />

      {notif && <Toast type={notif.type} message={notif.text} onClose={() => setNotif(null)} />}

      {canWriteClinical && (
        <form onSubmit={handleSubmit} className="space-y-6 pb-8 border-b border-[var(--border-divider)]">
          <FormSection
            title="Pilih kunjungan pasien"
            description={`Menampilkan ${eligibleVisits.length} kunjungan aktif yang belum memiliki rekam medis.`}
          >
            <FormField label="Kunjungan pasien" htmlFor="rm-kunjungan" required>
              <select
                id="rm-kunjungan"
                value={form.id_kunjungan}
                onChange={(e) => setForm({ ...form, id_kunjungan: e.target.value })}
                className="mc-input"
                required
              >
                <option value="">Pilih kunjungan pasien</option>
                {eligibleVisits.map((v) => (
                  <option key={v.id_kunjungan} value={v.id_kunjungan}>
                    [{v.no_antrian || `#${v.id_kunjungan}`}] {v.no_rm} — {v.nama_pasien} · {v.nama_poli} ({v.nama_dokter})
                  </option>
                ))}
              </select>
            </FormField>

            {selectedVisit && (
              <div className="space-y-3 pt-2">
                {selectedVisit.alergi && (
                  <div
                    role="alert"
                    className="bg-[var(--danger-soft)] border border-[var(--border-divider)] border-l-4 border-l-[var(--danger)] rounded-[4px] px-4 py-2.5 flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-[var(--danger)] mt-0.5 shrink-0" />
                    <div className="text-[13px]">
                      <span className="font-semibold text-[var(--danger)]">Peringatan alergi: </span>
                      <span>{selectedVisit.alergi}</span>
                    </div>
                  </div>
                )}

                <SummaryList
                  rows={[
                    {
                      label: 'Pasien',
                      value: (
                        <span>
                          <strong>{selectedVisit.nama_pasien}</strong> ({selectedVisit.no_rm})
                        </span>
                      ),
                    },
                    {
                      label: 'Tanggal lahir & usia',
                      value: `${formatDate(selectedVisit.tgl_lahir)} (${calculateAge(selectedVisit.tgl_lahir)}) · ${selectedVisit.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'} · Gol. darah ${selectedVisit.gol_darah || '-'}`,
                    },
                    {
                      label: 'Dokter & poliklinik',
                      value: `${selectedVisit.nama_dokter} · ${selectedVisit.nama_poli} (${selectedVisit.jenis_kunjungan})`,
                    },
                    {
                      label: 'Keluhan utama',
                      value: selectedVisit.keluhan || '-',
                    },
                  ]}
                />
              </div>
            )}
          </FormSection>

          <FormSection title="Tanda vital & tarif tindakan">
            <FormField label="Tekanan darah (mmHg)" htmlFor="rm-td">
              <input
                id="rm-td"
                placeholder="Contoh: 120/80"
                value={form.tekanan_darah}
                onChange={(e) => setForm({ ...form, tekanan_darah: e.target.value })}
                className="mc-input tabular-nums"
              />
            </FormField>

            <FormField label="Suhu tubuh (°C)" htmlFor="rm-suhu">
              <input
                id="rm-suhu"
                type="number"
                step="0.1"
                placeholder="Contoh: 36.8"
                value={form.suhu_tubuh}
                onChange={(e) => setForm({ ...form, suhu_tubuh: e.target.value })}
                className="mc-input tabular-nums"
              />
            </FormField>

            <FormField label="Berat badan (kg)" htmlFor="rm-bb">
              <input
                id="rm-bb"
                type="number"
                step="0.1"
                placeholder="Contoh: 65"
                value={form.berat_badan}
                onChange={(e) => setForm({ ...form, berat_badan: e.target.value })}
                className="mc-input tabular-nums"
              />
            </FormField>

            <FormField label="Tarif tindakan medis (Rp)" htmlFor="rm-tarif">
              <input
                id="rm-tarif"
                type="number"
                min="0"
                step="5000"
                value={form.biaya_tindakan}
                onChange={(e) => setForm({ ...form, biaya_tindakan: Number(e.target.value) })}
                className="mc-input tabular-nums"
              />
            </FormField>
          </FormSection>

          <FormSection title="Diagnosa & tindakan klinis">
            <FormField label="Diagnosa medis" htmlFor="rm-diagnosa" required>
              <input
                id="rm-diagnosa"
                placeholder="Masukkan diagnosa hasil pemeriksaan dokter"
                value={form.diagnosa}
                onChange={(e) => setForm({ ...form, diagnosa: e.target.value })}
                className="mc-input"
                required
              />
            </FormField>

            <FormField label="Tindakan medis yang dilakukan" htmlFor="rm-tindakan">
              <input
                id="rm-tindakan"
                placeholder="Contoh: Pemeriksaan fisik, EKG, nebulizer"
                value={form.tindakan}
                onChange={(e) => setForm({ ...form, tindakan: e.target.value })}
                className="mc-input"
              />
            </FormField>

            <FormField label="Catatan klinis & instruksi lanjutan" htmlFor="rm-catatan">
              <textarea
                id="rm-catatan"
                rows={2}
                placeholder="Edukasi pasien, anjuran kontrol ulang, atau indikasi rawat inap"
                value={form.catatan}
                onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                className="mc-input"
              />
            </FormField>
          </FormSection>

          <FormSection
            title="Resep obat terintegrasi (opsional)"
            description="Obat yang ditambahkan akan menerbitkan resep ke apotek dan mengurangi stok secara otomatis."
          >
            <div>
              <Button variant="secondary" onClick={addResepRow}>
                Tambah obat resep
              </Button>
            </div>

            {resepItems.map((item, idx) => (
              <div
                key={idx}
                className="p-4 border border-[var(--border-divider)] rounded-[4px] space-y-3"
              >
                <FormField label={`Obat ${idx + 1}`} htmlFor={`rm-obat-${idx}`}>
                  <select
                    id={`rm-obat-${idx}`}
                    value={item.id_obat}
                    onChange={(e) => updateResepRow(idx, 'id_obat', Number(e.target.value))}
                    className="mc-input"
                  >
                    {obatList.map((o) => (
                      <option key={o.id_obat} value={o.id_obat}>
                        {o.nama_obat} (Stok: {o.stok} {o.satuan}) — {formatRupiah(o.harga)}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Jumlah" htmlFor={`rm-jml-${idx}`}>
                  <input
                    id={`rm-jml-${idx}`}
                    type="number"
                    min="1"
                    value={item.jumlah}
                    onChange={(e) => updateResepRow(idx, 'jumlah', Number(e.target.value))}
                    className="mc-input tabular-nums"
                  />
                </FormField>
                <FormField label="Dosis" htmlFor={`rm-dosis-${idx}`}>
                  <input
                    id={`rm-dosis-${idx}`}
                    value={item.dosis}
                    onChange={(e) => updateResepRow(idx, 'dosis', e.target.value)}
                    className="mc-input"
                    placeholder="Contoh: 500mg"
                  />
                </FormField>
                <FormField label="Aturan pakai" htmlFor={`rm-aturan-${idx}`}>
                  <input
                    id={`rm-aturan-${idx}`}
                    value={item.aturan_pakai}
                    onChange={(e) => updateResepRow(idx, 'aturan_pakai', e.target.value)}
                    className="mc-input"
                    placeholder="Aturan pakai"
                  />
                </FormField>
                <div className="flex justify-end">
                  <Button variant="danger" onClick={() => removeResepRow(idx)}>
                    Hapus obat
                  </Button>
                </div>
              </div>
            ))}

            <div className="pt-2">
              <Button type="submit" variant="primary">
                Simpan rekam medis &amp; selesaikan pemeriksaan
              </Button>
            </div>
          </FormSection>
        </form>
      )}

      <section className="space-y-4">
        <FilterBar>
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Arsip rekam medis pasien
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Rekam medis yang tersimpan dikunci; perubahan wajib mencantumkan alasan adendum.
            </p>
          </div>
          <FormField label="Cari arsip" htmlFor="rm-search">
            <input
              id="rm-search"
              type="text"
              placeholder="Cari No. RM, pasien, diagnosa, dokter"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="mc-input w-full sm:w-[280px]"
            />
          </FormField>
        </FilterBar>

        <DataTable
          caption="Arsip rekam medis pasien"
          columns={columns}
          rows={paged}
          keyField="id_rekam"
          loading={loading}
          error={loadError}
          onRetry={loadData}
          emptyTitle="Belum ada rekam medis tercatat"
        />

        <PaginationBar page={page} total={sortedRekam.length} limit={limit} onPageChange={setPage} />
      </section>

      <Modal
        open={Boolean(amendModal)}
        title={`Adendum rekam medis — ${amendModal?.nama_pasien || ''} (${amendModal?.no_rm || ''})`}
        subtitle="Perubahan pada rekam medis terkunci wajib disertai alasan medis dan disimpan dalam riwayat revisi."
        onClose={() => setAmendModal(null)}
        maxWidth="max-w-xl"
      >
        {amendModal && (
          <form onSubmit={submitAmend} className="space-y-4">
            <FormSection>
              <FormField label="Tekanan darah" htmlFor="amend-td">
                <input
                  id="amend-td"
                  value={amendModal.tekanan_darah}
                  onChange={(e) => setAmendModal({ ...amendModal, tekanan_darah: e.target.value })}
                  className="mc-input tabular-nums"
                />
              </FormField>
              <FormField label="Suhu (°C)" htmlFor="amend-suhu">
                <input
                  id="amend-suhu"
                  type="number"
                  step="0.1"
                  value={amendModal.suhu_tubuh}
                  onChange={(e) => setAmendModal({ ...amendModal, suhu_tubuh: e.target.value })}
                  className="mc-input tabular-nums"
                />
              </FormField>
              <FormField label="Biaya tindakan (Rp)" htmlFor="amend-biaya">
                <input
                  id="amend-biaya"
                  type="number"
                  value={amendModal.biaya_tindakan}
                  onChange={(e) => setAmendModal({ ...amendModal, biaya_tindakan: Number(e.target.value) })}
                  className="mc-input tabular-nums"
                />
              </FormField>
              <FormField label="Diagnosa medis" htmlFor="amend-diagnosa" required>
                <input
                  id="amend-diagnosa"
                  value={amendModal.diagnosa}
                  onChange={(e) => setAmendModal({ ...amendModal, diagnosa: e.target.value })}
                  className="mc-input"
                  required
                />
              </FormField>
              <FormField label="Tindakan medis" htmlFor="amend-tindakan">
                <input
                  id="amend-tindakan"
                  value={amendModal.tindakan}
                  onChange={(e) => setAmendModal({ ...amendModal, tindakan: e.target.value })}
                  className="mc-input"
                />
              </FormField>
              <FormField label="Catatan klinis" htmlFor="amend-catatan">
                <textarea
                  id="amend-catatan"
                  rows={2}
                  value={amendModal.catatan}
                  onChange={(e) => setAmendModal({ ...amendModal, catatan: e.target.value })}
                  className="mc-input"
                />
              </FormField>
              <FormField label="Alasan adendum / koreksi klinis" htmlFor="amend-reason" required>
                <input
                  id="amend-reason"
                  placeholder="Contoh: Pembaruan hasil pemeriksaan penunjang laboratorium"
                  value={amendReason}
                  onChange={(e) => setAmendReason(e.target.value)}
                  className="mc-input"
                  required
                />
              </FormField>
            </FormSection>

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-divider)]">
              <Button variant="secondary" onClick={() => setAmendModal(null)}>
                Batal
              </Button>
              <Button type="submit" variant="primary">
                Simpan adendum &amp; catat riwayat
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={historyModal.open}
        title={historyModal.title}
        subtitle="Jejak audit perubahan diagnosa dan tindakan medis sebelumnya."
        onClose={() => setHistoryModal({ open: false, items: [], title: '' })}
      >
        <div className="divide-y divide-[var(--border-row)] border-t border-b border-[var(--border-divider)]">
          {historyModal.items.map((h) => (
            <div key={h.id_riwayat} className="py-3 text-[13px] space-y-1">
              <div className="flex items-center justify-between gap-2 text-[var(--text-secondary)]">
                <span className="font-medium text-[var(--text-primary)]">{h.nama_pengubah || 'Petugas medis'}</span>
                <span className="tabular-nums">{formatDateTime(h.created_at)}</span>
              </div>
              <p className="text-[var(--warning-text)] font-medium">Alasan: {h.alasan_perubahan}</p>
              <p><strong>Diagnosa sebelumnya:</strong> {h.diagnosa_lama || '-'}</p>
              <p><strong>Tindakan sebelumnya:</strong> {h.tindakan_lama || '-'}</p>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
