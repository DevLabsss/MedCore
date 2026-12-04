import { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import {
  PageHeader,
  Toast,
  StatusText,
  Modal,
  EmptyState,
  DataTable,
  Tabs,
  FormField,
  FormSection,
  Button,
  PatientRmButton,
} from '../components/ui';

const HARI_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export default function AntrianJadwalPage({ user, onOpenPatientProfile }) {
  const [subTab, setSubTab] = useState('antrian');
  const [tanggal, setTanggal] = useState(new Date().toISOString().slice(0, 10));
  const [selectedPoli, setSelectedPoli] = useState('');
  const [queueData, setQueueData] = useState({ poli_summary: [], daftar_antrian: [] });
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [queueError, setQueueError] = useState('');

  const [dokterList, setDokterList] = useState([]);
  const [jadwalList, setJadwalList] = useState([]);
  const [loadingSchedule, setLoadingSchedule] = useState(true);
  const [notif, setNotif] = useState(null);

  const [jadwalModal, setJadwalModal] = useState({
    open: false,
    editingId: null,
    data: {
      id_dokter: '',
      hari: 'Senin',
      jam_mulai: '08:00',
      jam_selesai: '14:00',
      kuota_slot: 20,
      status_jadwal: 'Aktif',
    },
  });

  const canCallQueue = ['admin', 'dokter', 'perawat'].includes(user?.role);
  const isAdmin = user?.role === 'admin';

  const loadQueue = useCallback(async () => {
    setLoadingQueue(true);
    setQueueError('');
    try {
      const res = await api.get('/kunjungan/antrian', {
        params: {
          tanggal,
          id_poli: selectedPoli || undefined,
        },
      });
      setQueueData(res.data);
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal memuat papan antrian.';
      setQueueError(msg);
      setNotif({ type: 'err', text: msg });
    } finally {
      setLoadingQueue(false);
    }
  }, [tanggal, selectedPoli]);

  const loadSchedule = useCallback(async () => {
    setLoadingSchedule(true);
    try {
      const [dRes, jRes] = await Promise.all([api.get('/dokter'), api.get('/dokter/jadwal')]);
      setDokterList(dRes.data);
      setJadwalList(jRes.data);
    } catch {
      // ignore
    } finally {
      setLoadingSchedule(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const handleCallNext = async (idPoli) => {
    try {
      const res = await api.post('/kunjungan/antrian/panggil-berikutnya', {
        id_poli: idPoli,
        tanggal,
      });
      setNotif({ type: 'ok', text: res.data.message });
      loadQueue();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Tidak ada antrian menunggu.' });
    }
  };

  const handleUpdateQueueStatus = async (idKunjungan, status) => {
    try {
      const res = await api.patch(`/kunjungan/${idKunjungan}/status`, { status });
      setNotif({ type: 'ok', text: res.data.message });
      loadQueue();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal mengubah status antrian.' });
    }
  };

  const handleSaveJadwal = async (e) => {
    e.preventDefault();
    try {
      if (jadwalModal.editingId) {
        const res = await api.put(`/dokter/jadwal/${jadwalModal.editingId}`, jadwalModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      } else {
        const res = await api.post('/dokter/jadwal', jadwalModal.data);
        setNotif({ type: 'ok', text: res.data.message });
      }
      setJadwalModal({ ...jadwalModal, open: false, editingId: null });
      loadSchedule();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menyimpan jadwal dokter.' });
    }
  };

  const handleDeleteJadwal = async (idJadwal) => {
    try {
      const res = await api.delete(`/dokter/jadwal/${idJadwal}`);
      setNotif({ type: 'ok', text: res.data.message });
      loadSchedule();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menghapus jadwal.' });
    }
  };

  const tabItems = [
    { id: 'antrian', label: 'Papan antrian rawat jalan' },
    { id: 'jadwal', label: `Master jadwal dokter (${jadwalList.length})` },
  ];

  const queueColumns = [
    {
      key: 'no_antrian',
      label: 'No. antrian',
      render: (q) => (
        <span className="text-[18px] font-semibold tabular-nums text-[var(--text-primary)]">
          {q.no_antrian || `#${q.id_kunjungan}`}
        </span>
      ),
    },
    {
      key: 'pasien',
      label: 'Pasien',
      render: (q) => (
        <div>
          <PatientRmButton
            idPasien={q.id_pasien}
            noRm={q.no_rm}
            onSelectPatient={onOpenPatientProfile}
          />
          <div className="font-medium text-[var(--text-primary)]">{q.nama_pasien}</div>
        </div>
      ),
    },
    {
      key: 'poli',
      label: 'Poliklinik & dokter',
      render: (q) => (
        <div>
          <div className="font-medium">{q.nama_poli}</div>
          <div className="text-[12px] text-[var(--text-secondary)]">{q.nama_dokter}</div>
        </div>
      ),
    },
    {
      key: 'estimasi',
      label: 'Estimasi tunggu',
      align: 'right',
      render: (q) =>
        ['Menunggu', 'Terdaftar'].includes(q.status) ? (
          <span className="font-medium text-[var(--warning-text)]">~{q.estimasi_menit} mnt</span>
        ) : (
          <span className="text-[var(--text-secondary)]">{q.menit_tunggu ?? 0} mnt</span>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (q) => <StatusText status={q.status} />,
    },
    ...(canCallQueue
      ? [
          {
            key: 'kontrol',
            label: 'Kontrol antrian',
            align: 'right',
            render: (q) => {
              const isFinal = q.status === 'Selesai' || q.status === 'Batal';
              if (isFinal) {
                return <span className="text-[12px] text-[var(--text-secondary)]">Selesai / ditutup</span>;
              }
              return (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {q.status !== 'Dipanggil' && (
                    <Button
                      variant="primary"
                      onClick={() => handleUpdateQueueStatus(q.id_kunjungan, 'Dipanggil')}
                    >
                      Panggil
                    </Button>
                  )}
                  {q.status !== 'Diperiksa' && (
                    <Button
                      variant="secondary"
                      onClick={() => handleUpdateQueueStatus(q.id_kunjungan, 'Diperiksa')}
                    >
                      Periksa
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    onClick={() => handleUpdateQueueStatus(q.id_kunjungan, 'Terlewat')}
                  >
                    Terlewat
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleUpdateQueueStatus(q.id_kunjungan, 'Selesai')}
                  >
                    Selesai
                  </Button>
                </div>
              );
            },
          },
        ]
      : []),
  ];

  const scheduleColumns = [
    { key: 'hari', label: 'Hari', render: (j) => <span className="font-medium">{j.hari}</span> },
    {
      key: 'jam',
      label: 'Jam praktik',
      cellClassName: 'tabular-nums whitespace-nowrap',
      render: (j) => `${String(j.jam_mulai).slice(0, 5)} – ${String(j.jam_selesai).slice(0, 5)}`,
    },
    {
      key: 'dokter',
      label: 'Dokter & spesialisasi',
      render: (j) => (
        <div>
          <div className="font-medium">{j.nama_dokter}</div>
          <div className="text-[12px] text-[var(--text-secondary)]">{j.spesialisasi}</div>
        </div>
      ),
    },
    {
      key: 'poli',
      label: 'Poliklinik & lokasi',
      render: (j) => (
        <div>
          <div className="font-medium">{j.nama_poli}</div>
          <div className="text-[12px] text-[var(--text-secondary)]">{j.lokasi || '-'}</div>
        </div>
      ),
    },
    {
      key: 'kuota',
      label: 'Kuota slot',
      align: 'right',
      render: (j) => `${j.kuota_slot} pasien`,
    },
    {
      key: 'status',
      label: 'Status',
      render: (j) => <StatusText status={j.status_jadwal || 'Aktif'} />,
    },
    ...(isAdmin
      ? [
          {
            key: 'aksi',
            label: 'Tindakan',
            align: 'right',
            render: (j) => (
              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  onClick={() =>
                    setJadwalModal({
                      open: true,
                      editingId: j.id_jadwal,
                      data: {
                        id_dokter: j.id_dokter,
                        hari: j.hari,
                        jam_mulai: String(j.jam_mulai).slice(0, 5),
                        jam_selesai: String(j.jam_selesai).slice(0, 5),
                        kuota_slot: j.kuota_slot || 20,
                        status_jadwal: j.status_jadwal || 'Aktif',
                      },
                    })
                  }
                >
                  Edit
                </Button>
                <Button variant="danger" onClick={() => handleDeleteJadwal(j.id_jadwal)}>
                  Hapus
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Antrian & jadwal dokter"
        subtitle="Pemanggilan antrian pasien per poliklinik, estimasi waktu tunggu, serta pengaturan jadwal praktik"
        actions={
          <div className="flex flex-wrap items-end gap-2">
            {subTab === 'antrian' && (
              <FormField label="Tanggal antrian" htmlFor="antrian-tanggal">
                <input
                  id="antrian-tanggal"
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="mc-input w-full sm:!w-[164px]"
                />
              </FormField>
            )}
            {subTab === 'jadwal' && isAdmin && (
              <Button
                variant="primary"
                onClick={() =>
                  setJadwalModal({
                    open: true,
                    editingId: null,
                    data: {
                      id_dokter: dokterList[0]?.id_dokter || '',
                      hari: 'Senin',
                      jam_mulai: '08:00',
                      jam_selesai: '14:00',
                      kuota_slot: 20,
                      status_jadwal: 'Aktif',
                    },
                  })
                }
              >
                Tambah jadwal praktik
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
        ariaLabel="Navigasi antrian dan jadwal dokter"
      />

      {subTab === 'antrian' && (
        <div className="space-y-8">
          {/* Polyclinic Queue Board */}
          {(queueData.poli_summary || []).length === 0 ? (
            <EmptyState title="Belum ada poliklinik aktif" />
          ) : (
            <div className="border-t-2 border-[var(--text-primary)] border-b border-b-[var(--border-divider)] bg-[var(--bg-subtle)] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {(queueData.poli_summary || []).map((ps) => (
                <div key={ps.id_poli} className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">{ps.nama_poli}</h2>
                      <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">{ps.kode_poli}</span>
                    </div>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-2">Sedang dilayani / dipanggil</p>
                    <p className="text-[36px] leading-[1.1] font-semibold tabular-nums text-[var(--accent)] mt-0.5">
                      {ps.antrian_saat_ini || '—'}
                    </p>
                    <p className="text-[13px] text-[var(--text-secondary)] tabular-nums mt-2">
                      Menunggu: <strong className="text-[var(--warning-text)]">{ps.menunggu || 0}</strong> · Selesai:{' '}
                      <strong className="text-[var(--text-primary)]">{ps.selesai || 0}</strong>
                    </p>
                  </div>
                  {canCallQueue && (
                    <Button
                      variant="primary"
                      disabled={Number(ps.menunggu || 0) === 0}
                      onClick={() => handleCallNext(ps.id_poli)}
                      className="w-full"
                    >
                      Panggil berikutnya
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Queue Detail Table */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[var(--border-divider)]">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                  Daftar antrian tanggal {tanggal}
                </h2>
                <p className="text-[13px] text-[var(--text-secondary)]">
                  Pembaruan status langsung tersimpan ke sistem.
                </p>
              </div>
              <FormField label="Poliklinik" htmlFor="antrian-filter-poli">
                <select
                  id="antrian-filter-poli"
                  value={selectedPoli}
                  onChange={(e) => setSelectedPoli(e.target.value)}
                  className="mc-input !w-auto min-w-[180px]"
                >
                  <option value="">Semua poliklinik</option>
                  {(queueData.poli_summary || []).map((p) => (
                    <option key={p.id_poli} value={p.id_poli}>
                      {p.nama_poli}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <DataTable
              caption={`Daftar antrian tanggal ${tanggal}`}
              columns={queueColumns}
              rows={queueData.daftar_antrian}
              keyField="id_kunjungan"
              loading={loadingQueue}
              error={queueError}
              onRetry={loadQueue}
              emptyTitle="Tidak ada antrian pasien pada tanggal ini"
              emptyDescription="Pilih tanggal lain atau daftarkan kunjungan baru pada menu Pendaftaran poli."
            />
          </section>
        </div>
      )}

      {subTab === 'jadwal' && (
        <section className="space-y-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Jadwal praktik &amp; kuota dokter poliklinik
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Sistem mencegah penambahan jadwal tumpang tindih pada dokter dan hari yang sama.
            </p>
          </div>
          <DataTable
            caption="Master jadwal praktik dokter"
            columns={scheduleColumns}
            rows={jadwalList}
            keyField="id_jadwal"
            loading={loadingSchedule}
            emptyTitle="Belum ada jadwal praktik dokter"
          />
        </section>
      )}

      <Modal
        open={jadwalModal.open}
        title={jadwalModal.editingId ? 'Ubah jadwal praktik dokter' : 'Tambah jadwal praktik dokter'}
        onClose={() => setJadwalModal({ ...jadwalModal, open: false })}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveJadwal} className="space-y-4">
          <FormSection>
            <FormField label="Dokter" htmlFor="jadwal-dokter" required>
              <select
                id="jadwal-dokter"
                value={jadwalModal.data.id_dokter}
                onChange={(e) =>
                  setJadwalModal({ ...jadwalModal, data: { ...jadwalModal.data, id_dokter: e.target.value } })
                }
                className="mc-input"
                required
              >
                <option value="">Pilih dokter</option>
                {dokterList.map((d) => (
                  <option key={d.id_dokter} value={d.id_dokter}>
                    {d.nama_dokter} ({d.nama_poli})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Hari praktik" htmlFor="jadwal-hari" required>
              <select
                id="jadwal-hari"
                value={jadwalModal.data.hari}
                onChange={(e) =>
                  setJadwalModal({ ...jadwalModal, data: { ...jadwalModal.data, hari: e.target.value } })
                }
                className="mc-input"
              >
                {HARI_LIST.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Kuota slot pasien" htmlFor="jadwal-kuota">
              <input
                id="jadwal-kuota"
                type="number"
                min="1"
                value={jadwalModal.data.kuota_slot}
                onChange={(e) =>
                  setJadwalModal({
                    ...jadwalModal,
                    data: { ...jadwalModal.data, kuota_slot: Number(e.target.value) },
                  })
                }
                className="mc-input tabular-nums"
              />
            </FormField>

            <FormField label="Jam mulai" htmlFor="jadwal-mulai" required>
              <input
                id="jadwal-mulai"
                type="time"
                value={jadwalModal.data.jam_mulai}
                onChange={(e) =>
                  setJadwalModal({ ...jadwalModal, data: { ...jadwalModal.data, jam_mulai: e.target.value } })
                }
                className="mc-input tabular-nums"
                required
              />
            </FormField>

            <FormField label="Jam selesai" htmlFor="jadwal-selesai" required>
              <input
                id="jadwal-selesai"
                type="time"
                value={jadwalModal.data.jam_selesai}
                onChange={(e) =>
                  setJadwalModal({ ...jadwalModal, data: { ...jadwalModal.data, jam_selesai: e.target.value } })
                }
                className="mc-input tabular-nums"
                required
              />
            </FormField>

            <FormField label="Status jadwal" htmlFor="jadwal-status">
              <select
                id="jadwal-status"
                value={jadwalModal.data.status_jadwal}
                onChange={(e) =>
                  setJadwalModal({
                    ...jadwalModal,
                    data: { ...jadwalModal.data, status_jadwal: e.target.value },
                  })
                }
                className="mc-input"
              >
                <option value="Aktif">Aktif</option>
                <option value="Cuti">Cuti</option>
                <option value="Libur">Libur</option>
              </select>
            </FormField>
          </FormSection>

          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-divider)]">
            <Button
              variant="secondary"
              onClick={() => setJadwalModal({ ...jadwalModal, open: false })}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary">
              Simpan jadwal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
