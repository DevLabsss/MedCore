import { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import {
  PageHeader,
  Toast,
  EmptyState,
  FormField,
  FormSection,
  Button,
} from '../components/ui';
import DocumentRenderer from '../components/DocumentRenderer';
import { formatDateTime } from '../utils/format';

export default function DokumenCenterPage({ initialRequest, onClearInitialRequest }) {
  const [docTypes, setDocTypes] = useState([]);
  const [history, setHistory] = useState([]);
  const [pasien, setPasien] = useState([]);
  const [kunjungan, setKunjungan] = useState([]);
  const [resep, setResep] = useState([]);
  const [pembayaran, setPembayaran] = useState([]);
  const [rawatInap, setRawatInap] = useState([]);

  const [jenisDokumen, setJenisDokumen] = useState('SURAT_SAKIT');
  const [idPasien, setIdPasien] = useState('');
  const [idKunjungan, setIdKunjungan] = useState('');
  const [idResep, setIdResep] = useState('');
  const [idPembayaran, setIdPembayaran] = useState('');
  const [idRawatInap, setIdRawatInap] = useState('');
  const [params, setParams] = useState({
    jumlah_hari: 3,
    mulai_tanggal: new Date().toISOString().slice(0, 10),
    keperluan: 'Keperluan administrasi pekerjaan / pendidikan',
    rs_tujuan: 'RSUD Kota Bogor',
    poli_tujuan: 'Poli Penyakit Dalam',
    alasan_rujukan: '',
    jenis_pemeriksaan: '',
    prioritas: 'Rutin',
  });
  const [terbitkanUlang, setTerbitkanUlang] = useState(false);

  const [activePreview, setActivePreview] = useState(null);
  const [notif, setNotif] = useState(null);
  const [search, setSearch] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [tRes, hRes, pRes, kRes, rRes, pbRes, riRes] = await Promise.all([
        api.get('/dokumen/types'),
        api.get('/dokumen', { params: { q: search || undefined } }),
        api.get('/pasien'),
        api.get('/kunjungan/laporan'),
        api.get('/farmasi/resep'),
        api.get('/pembayaran').catch(() => ({ data: [] })),
        api.get('/rawat-inap').catch(() => ({ data: [] })),
      ]);
      setDocTypes(tRes.data);
      setHistory(hRes.data);
      setPasien(pRes.data);
      setKunjungan(kRes.data.filter((k) => k.status !== 'Batal'));
      setResep(rRes.data);
      setPembayaran(pbRes.data);
      setRawatInap(riRes.data);
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal memuat pusat dokumen.' });
    }
  }, [search]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!initialRequest) return;
    setJenisDokumen(initialRequest.jenis_dokumen);
    if (initialRequest.id_pasien) setIdPasien(String(initialRequest.id_pasien));
    if (initialRequest.id_kunjungan) setIdKunjungan(String(initialRequest.id_kunjungan));
    if (initialRequest.id_resep) setIdResep(String(initialRequest.id_resep));
    if (initialRequest.id_pembayaran) setIdPembayaran(String(initialRequest.id_pembayaran));
    if (initialRequest.id_rawat_inap) setIdRawatInap(String(initialRequest.id_rawat_inap));

    api
      .post('/dokumen/generate', initialRequest)
      .then((res) => {
        setActivePreview(res.data.dokumen);
        setNotif({ type: 'ok', text: res.data.message });
        loadAll();
      })
      .catch((err) => {
        setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menerbitkan dokumen otomatis.' });
      })
      .finally(() => {
        onClearInitialRequest?.();
      });
  }, [initialRequest, onClearInitialRequest, loadAll]);

  const currentTypeCfg = docTypes.find((t) => t.jenis_dokumen === jenisDokumen);

  const handleGenerate = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/dokumen/generate', {
        jenis_dokumen: jenisDokumen,
        id_pasien: idPasien || undefined,
        id_kunjungan: idKunjungan || undefined,
        id_resep: idResep || undefined,
        id_pembayaran: idPembayaran || undefined,
        id_rawat_inap: idRawatInap || undefined,
        parameter: params,
        terbitkan_ulang: terbitkanUlang,
      });
      setActivePreview(res.data.dokumen);
      setNotif({ type: 'ok', text: res.data.message });
      loadAll();
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Gagal menerbitkan dokumen.' });
    }
  };

  const openExistingDoc = async (idDokumen) => {
    try {
      const res = await api.get(`/dokumen/${idDokumen}`);
      setActivePreview(res.data);
    } catch (err) {
      setNotif({ type: 'err', text: err.response?.data?.message || 'Anda tidak memiliki akses ke dokumen ini.' });
    }
  };

  const handlePrintNow = () => {
    document.body.classList.add('printing-document');
    window.print();
    setTimeout(() => document.body.classList.remove('printing-document'), 400);
  };

  const needsPasienOnly = ['KARTU_PASIEN', 'LABEL_PASIEN'].includes(jenisDokumen);
  const needsResep = jenisDokumen === 'RESEP_OBAT';
  const needsPembayaran = jenisDokumen === 'KWITANSI';
  const needsRawatInap = jenisDokumen === 'SURAT_KELUAR_RI';
  const needsVisit = !needsPasienOnly && !needsResep && !needsPembayaran && !needsRawatInap;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dokumen & cetak"
        subtitle="Penerbitan surat keterangan medis, salinan resep, invoice/kwitansi kasir, resume rekam medis, dan kartu pasien"
        actions={
          activePreview && (
            <Button variant="primary" onClick={handlePrintNow}>
              Cetak dokumen / simpan PDF
            </Button>
          )
        }
      />

      {notif && <Toast type={notif.type} message={notif.text} onClose={() => setNotif(null)} />}

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left: Document Generator & History */}
        <div className="lg:col-span-5 space-y-8 no-print">
          <form onSubmit={handleGenerate} className="space-y-4">
            <FormSection
              title="Terbitkan dokumen baru"
              description="Nomor dokumen dibuat otomatis per transaksi."
            >
              <FormField
                label="Jenis dokumen resmi"
                htmlFor="dok-jenis"
                required
                error={
                  currentTypeCfg && !currentTypeCfg.permitted
                    ? 'Peran Anda tidak berwenang menerbitkan dokumen ini.'
                    : ''
                }
              >
                <select
                  id="dok-jenis"
                  value={jenisDokumen}
                  onChange={(e) => setJenisDokumen(e.target.value)}
                  className="mc-input"
                >
                  {docTypes.map((t) => (
                    <option key={t.jenis_dokumen} value={t.jenis_dokumen} disabled={!t.permitted}>
                      {t.label} ({t.format}) {!t.permitted ? '— Tidak diizinkan' : ''}
                    </option>
                  ))}
                </select>
              </FormField>

              {needsPasienOnly && (
                <FormField label="Pilih pasien" htmlFor="dok-pasien" required>
                  <select
                    id="dok-pasien"
                    value={idPasien}
                    onChange={(e) => setIdPasien(e.target.value)}
                    className="mc-input"
                    required
                  >
                    <option value="">Pilih pasien</option>
                    {pasien.map((p) => (
                      <option key={p.id_pasien} value={p.id_pasien}>
                        {p.no_rm} — {p.nama_pasien}
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              {needsVisit && (
                <FormField label="Pilih kunjungan pasien" htmlFor="dok-kunjungan" required>
                  <select
                    id="dok-kunjungan"
                    value={idKunjungan}
                    onChange={(e) => setIdKunjungan(e.target.value)}
                    className="mc-input"
                    required
                  >
                    <option value="">Pilih kunjungan terkait</option>
                    {kunjungan.map((k) => (
                      <option key={k.id_kunjungan} value={k.id_kunjungan}>
                        {k.no_registrasi || `#${k.id_kunjungan}`} — {k.no_rm} {k.nama_pasien} ({k.nama_poli})
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              {needsResep && (
                <FormField label="Pilih resep obat" htmlFor="dok-resep" required>
                  <select
                    id="dok-resep"
                    value={idResep}
                    onChange={(e) => setIdResep(e.target.value)}
                    className="mc-input"
                    required
                  >
                    <option value="">Pilih resep</option>
                    {resep.map((r) => (
                      <option key={r.id_resep} value={r.id_resep}>
                        {r.no_resep || `RSP-#${r.id_resep}`} — {r.nama_pasien} ({r.nama_dokter})
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              {needsPembayaran && (
                <FormField label="Pilih transaksi pembayaran kasir" htmlFor="dok-bayar" required>
                  <select
                    id="dok-bayar"
                    value={idPembayaran}
                    onChange={(e) => setIdPembayaran(e.target.value)}
                    className="mc-input"
                    required
                  >
                    <option value="">Pilih invoice pembayaran</option>
                    {pembayaran.map((pb) => (
                      <option key={pb.id_pembayaran} value={pb.id_pembayaran}>
                        {pb.no_invoice || `INV-#${pb.id_pembayaran}`} — {pb.nama_pasien} ({pb.status})
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              {needsRawatInap && (
                <FormField label="Pilih admisi rawat inap" htmlFor="dok-ranap" required>
                  <select
                    id="dok-ranap"
                    value={idRawatInap}
                    onChange={(e) => setIdRawatInap(e.target.value)}
                    className="mc-input"
                    required
                  >
                    <option value="">Pilih pasien rawat inap</option>
                    {rawatInap.map((ri) => (
                      <option key={ri.id_rawat_inap} value={ri.id_rawat_inap}>
                        {ri.no_rm} — {ri.nama_pasien} ({ri.nama_ruangan})
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              {jenisDokumen === 'SURAT_SAKIT' && (
                <>
                  <FormField label="Lama istirahat (hari)" htmlFor="dok-hari">
                    <input
                      id="dok-hari"
                      type="number"
                      min="1"
                      max="60"
                      value={params.jumlah_hari}
                      onChange={(e) => setParams({ ...params, jumlah_hari: Number(e.target.value) })}
                      className="mc-input tabular-nums"
                    />
                  </FormField>
                  <FormField label="Mulai tanggal" htmlFor="dok-mulai">
                    <input
                      id="dok-mulai"
                      type="date"
                      value={params.mulai_tanggal}
                      onChange={(e) => setParams({ ...params, mulai_tanggal: e.target.value })}
                      className="mc-input"
                    />
                  </FormField>
                </>
              )}

              {jenisDokumen === 'SURAT_SEHAT' && (
                <FormField label="Keperluan surat sehat" htmlFor="dok-keperluan">
                  <input
                    id="dok-keperluan"
                    value={params.keperluan}
                    onChange={(e) => setParams({ ...params, keperluan: e.target.value })}
                    className="mc-input"
                  />
                </FormField>
              )}

              {jenisDokumen === 'SURAT_RUJUKAN' && (
                <>
                  <FormField label="RS / faskes tujuan" htmlFor="dok-rs-tujuan" required>
                    <input
                      id="dok-rs-tujuan"
                      value={params.rs_tujuan}
                      onChange={(e) => setParams({ ...params, rs_tujuan: e.target.value })}
                      className="mc-input"
                      required
                    />
                  </FormField>
                  <FormField label="Poli / spesialis tujuan" htmlFor="dok-poli-tujuan">
                    <input
                      id="dok-poli-tujuan"
                      value={params.poli_tujuan}
                      onChange={(e) => setParams({ ...params, poli_tujuan: e.target.value })}
                      className="mc-input"
                    />
                  </FormField>
                  <FormField label="Alasan rujukan" htmlFor="dok-alasan-rujukan">
                    <input
                      id="dok-alasan-rujukan"
                      value={params.alasan_rujukan}
                      onChange={(e) => setParams({ ...params, alasan_rujukan: e.target.value })}
                      className="mc-input"
                      placeholder="Indikasi medis rujukan lanjutan"
                    />
                  </FormField>
                </>
              )}

              {(jenisDokumen === 'PENGANTAR_LAB' || jenisDokumen === 'PENGANTAR_RADIOLOGI') && (
                <>
                  <FormField label="Daftar pemeriksaan yang diminta" htmlFor="dok-pemeriksaan">
                    <input
                      id="dok-pemeriksaan"
                      value={params.jenis_pemeriksaan}
                      onChange={(e) => setParams({ ...params, jenis_pemeriksaan: e.target.value })}
                      className="mc-input"
                      placeholder={
                        jenisDokumen === 'PENGANTAR_LAB'
                          ? 'Contoh: Darah lengkap, SGOT/SGPT, gula darah sewaktu'
                          : 'Contoh: Rontgen thorax PA, USG abdomen'
                      }
                    />
                  </FormField>
                  <FormField label="Prioritas" htmlFor="dok-prioritas">
                    <select
                      id="dok-prioritas"
                      value={params.prioritas}
                      onChange={(e) => setParams({ ...params, prioritas: e.target.value })}
                      className="mc-input"
                    >
                      <option value="Rutin">Rutin / terjadwal</option>
                      <option value="CITO (Segera)">CITO (Segera / darurat)</option>
                    </select>
                  </FormField>
                </>
              )}

              <label className="flex items-center gap-2.5 text-[13px] text-[var(--text-primary)] cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={terbitkanUlang}
                  onChange={(e) => setTerbitkanUlang(e.target.checked)}
                  className="w-4 h-4 accent-[var(--accent)]"
                />
                <span>Terbitkan nomor dokumen baru meski salinan sebelumnya sudah ada</span>
              </label>

              <Button
                type="submit"
                variant="primary"
                disabled={currentTypeCfg && !currentTypeCfg.permitted}
                className="w-full"
              >
                Terbitkan &amp; pratinjau dokumen
              </Button>
            </FormSection>
          </form>

          {/* Document History List */}
          <section className="space-y-3 pt-4 border-t border-[var(--border-divider)]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                Riwayat penerbitan ({history.length})
              </h2>
              <FormField label="Cari dokumen" htmlFor="dok-history-search">
                <input
                  id="dok-history-search"
                  placeholder="Cari nomor / RM"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="mc-input w-full sm:w-[180px]"
                />
              </FormField>
            </div>

            {history.length === 0 ? (
              <EmptyState title="Belum ada dokumen diterbitkan" />
            ) : (
              <div className="divide-y divide-[var(--border-row)] border-t border-b border-[var(--border-divider)] max-h-80 overflow-y-auto">
                {history.map((h) => (
                  <div key={h.id_dokumen} className="py-2.5 flex items-center justify-between gap-3 text-[13px]">
                    <div className="min-w-0">
                      <p className="font-semibold tabular-nums text-[var(--text-primary)] truncate">
                        {h.no_dokumen}
                      </p>
                      <p className="text-[var(--text-primary)] truncate">{h.label_dokumen}</p>
                      <p className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                        {h.no_rm} — {h.nama_pasien} · {formatDateTime(h.created_at)}
                      </p>
                    </div>
                    <Button variant="secondary" onClick={() => openExistingDoc(h.id_dokumen)}>
                      Buka
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Live Print Preview Canvas */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-divider)] no-print">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                Pratinjau cetak dokumen
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)]">
                {activePreview
                  ? `${activePreview.meta.label_dokumen} · Format: ${activePreview.meta.format_cetak}`
                  : 'Pilih dokumen dari riwayat atau terbitkan dokumen baru.'}
              </p>
            </div>
            {activePreview && (
              <Button variant="secondary" onClick={handlePrintNow}>
                Cetak / PDF
              </Button>
            )}
          </div>

          <div className="bg-[var(--bg-sidebar)] border border-[var(--border-divider)] rounded-[4px] p-4 sm:p-6 overflow-x-auto overflow-y-auto min-h-[420px] lg:max-h-[calc(100vh-220px)]">
            {activePreview ? (
              <DocumentRenderer dokumen={activePreview} />
            ) : (
              <div className="py-20">
                <EmptyState
                  title="Pratinjau dokumen kosong"
                  description="Terbitkan dokumen medis, kwitansi kasir, resep, atau klik Buka pada riwayat dokumen."
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
