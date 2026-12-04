import { useEffect, useState, useCallback } from 'react';
import { AlertTriangle } from 'lucide-react';
import api from '../services/api';
import {
  PageHeader,
  LoadingState,
  StatusText,
  EmptyState,
  Toast,
  SummaryList,
  Tabs,
  DataTable,
  Button,
} from '../components/ui';
import { formatDate, formatDateTime, formatRupiah, calculateAge } from '../utils/format';

function sortNewest(list, dateKey) {
  return [...(list || [])].sort((a, b) => {
    const ta = new Date(String(a?.[dateKey] || 0).replace(' ', 'T')).getTime() || 0;
    const tb = new Date(String(b?.[dateKey] || 0).replace(' ', 'T')).getTime() || 0;
    return tb - ta;
  });
}

export default function PatientProfilePage({ idPasien, onBack, onQuickDocument }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeSection, setActiveSection] = useState('kunjungan');

  const fetchProfile = useCallback(() => {
    if (!idPasien) return;
    setLoading(true);
    setError('');
    api
      .get(`/pasien/${idPasien}/profile`)
      .then((res) => setProfile(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Gagal memuat profil pasien.'))
      .finally(() => setLoading(false));
  }, [idPasien]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  if (loading) return <LoadingState label="Memuat profil dan riwayat klinis pasien..." />;
  if (error) {
    return (
      <div className="space-y-4">
        <Toast type="err" message={error} />
        <div className="flex gap-2">
          <Button variant="secondary" onClick={fetchProfile}>Coba lagi</Button>
          <Button variant="secondary" onClick={onBack}>Kembali</Button>
        </div>
      </div>
    );
  }
  if (!profile) return null;

  const { identitas: p, clinical_access, kunjungan, rekam_medis, resep, rawat_inap, pembayaran, dokumen } = profile;

  const sortedKunjungan = sortNewest(kunjungan, 'tgl_kunjungan');
  const sortedRekam = sortNewest(rekam_medis, 'tgl_kunjungan');
  const sortedResep = sortNewest(resep, 'tgl_resep');
  const sortedRawatInap = sortNewest(rawat_inap, 'tgl_masuk');
  const sortedPembayaran = sortNewest(pembayaran, 'tgl_bayar');
  const sortedDokumen = sortNewest(dokumen, 'created_at');

  const tabs = [
    { id: 'kunjungan', label: `Kunjungan (${sortedKunjungan.length})` },
    { id: 'rekam_medis', label: `Rekam medis (${sortedRekam.length})` },
    { id: 'resep', label: `Resep obat (${sortedResep.length})` },
    { id: 'rawat_inap', label: `Rawat inap (${sortedRawatInap.length})` },
    { id: 'pembayaran', label: `Pembayaran (${sortedPembayaran.length})` },
    { id: 'dokumen', label: `Dokumen (${sortedDokumen.length})` },
  ];

  const identityRows = [
    { label: 'Nama pasien', value: <strong>{p.nama_pasien}</strong> },
    { label: 'No. rekam medis', value: <span className="tabular-nums font-medium">{p.no_rm}</span> },
    {
      label: 'Tanggal lahir & usia',
      value: (
        <span className="tabular-nums">
          {formatDate(p.tgl_lahir)} ({calculateAge(p.tgl_lahir)})
        </span>
      ),
    },
    { label: 'NIK', value: <span className="tabular-nums">{p.nik}</span> },
    {
      label: 'Jenis kelamin & gol. darah',
      value: `${p.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'} · Golongan darah ${p.gol_darah || '-'}`,
    },
    { label: 'Telepon & alamat', value: `${p.no_hp || '-'} · ${p.alamat || '-'}` },
    { label: 'Kontak darurat', value: p.kontak_darurat || '-' },
    { label: 'Catatan administrasi', value: p.catatan_pasien || '-' },
    {
      label: 'Status pasien',
      value: <StatusText status={Number(p.status_aktif) === 1 ? 'Aktif' : 'Nonaktif'} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={p.nama_pasien}
        subtitle={`No. RM: ${p.no_rm} · Tanggal lahir: ${formatDate(p.tgl_lahir)} (${calculateAge(p.tgl_lahir)})`}
        actions={
          <div className="flex flex-wrap gap-2">
            {onQuickDocument && (
              <>
                <Button
                  variant="secondary"
                  onClick={() => onQuickDocument({ jenis_dokumen: 'KARTU_PASIEN', id_pasien: p.id_pasien })}
                >
                  Cetak kartu pasien
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => onQuickDocument({ jenis_dokumen: 'LABEL_PASIEN', id_pasien: p.id_pasien })}
                >
                  Cetak label RM
                </Button>
              </>
            )}
            <Button variant="primary" onClick={onBack}>
              Kembali
            </Button>
          </div>
        }
      />

      {/* Highlighted Allergy Banner only when allergy data exists */}
      {p.alergi && (
        <div
          role="alert"
          className="bg-[var(--danger-soft)] border border-[var(--border-divider)] border-l-4 border-l-[var(--danger)] rounded-[4px] px-4 py-3 flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 text-[var(--danger)] mt-0.5 shrink-0" />
          <div className="text-[14px]">
            <span className="font-semibold text-[var(--danger)]">Peringatan alergi: </span>
            <span className="text-[var(--text-primary)] font-medium">{p.alergi}</span>
          </div>
        </div>
      )}

      {/* Always-visible Patient Identity Summary List */}
      <section className="space-y-2">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Identitas pasien</h2>
        <SummaryList rows={identityRows} />
      </section>

      {/* Section Tabs */}
      <div className="space-y-4">
        <Tabs
          items={tabs}
          activeId={activeSection}
          onChange={setActiveSection}
          ariaLabel="Riwayat medis dan administrasi pasien"
        />

        {activeSection === 'kunjungan' && (
          <DataTable
            caption="Riwayat kunjungan pasien"
            keyField="id_kunjungan"
            rows={sortedKunjungan}
            emptyTitle="Belum ada riwayat kunjungan"
            columns={[
              {
                key: 'no_reg',
                label: 'No. registrasi',
                render: (k) => <span className="tabular-nums font-medium">{k.no_registrasi || `#${k.id_kunjungan}`}</span>,
              },
              {
                key: 'tgl',
                label: 'Tanggal',
                cellClassName: 'whitespace-nowrap tabular-nums',
                render: (k) => formatDateTime(k.tgl_kunjungan),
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
              { key: 'keluhan', label: 'Keluhan', render: (k) => k.keluhan || '-' },
              { key: 'status', label: 'Status', render: (k) => <StatusText status={k.status} /> },
            ]}
          />
        )}

        {activeSection === 'rekam_medis' && (
          !clinical_access ? (
            <Toast
              type="warn"
              message="Akses detail diagnosa dan catatan klinis dibatasi untuk Dokter, Perawat, dan Admin terotorisasi."
            />
          ) : sortedRekam.length === 0 ? (
            <EmptyState title="Belum ada catatan rekam medis" />
          ) : (
            <div className="divide-y divide-[var(--border-row)] border-t border-b border-[var(--border-divider)]">
              {sortedRekam.map((rm) => (
                <div key={rm.id_rekam} className="py-4 space-y-1.5 text-[14px]">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{rm.diagnosa}</span>
                    <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                      {formatDateTime(rm.tgl_kunjungan)} · {rm.nama_dokter}
                    </span>
                  </div>
                  <p className="text-[13px]">
                    <span className="text-[var(--text-secondary)]">Tindakan: </span>
                    {rm.tindakan || '-'}
                  </p>
                  <p className="text-[13px] tabular-nums">
                    <span className="text-[var(--text-secondary)]">Tanda vital: </span>
                    TD {rm.tekanan_darah || '-'} · Suhu {rm.suhu_tubuh || '-'} °C · BB {rm.berat_badan || '-'} kg
                  </p>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    Catatan: {rm.catatan || '-'}
                  </p>
                </div>
              ))}
            </div>
          )
        )}

        {activeSection === 'resep' && (
          sortedResep.length === 0 ? (
            <EmptyState title="Belum ada riwayat resep obat" />
          ) : (
            <div className="divide-y divide-[var(--border-row)] border-t border-b border-[var(--border-divider)]">
              {sortedResep.map((r) => (
                <div key={r.id_resep} className="py-4 space-y-2 text-[14px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold tabular-nums">{r.no_resep || `RSP-#${r.id_resep}`}</span>
                    <StatusText status={r.status_resep} />
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                    {formatDateTime(r.tgl_resep)} · {r.nama_dokter}
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-[13px]">
                    {(r.items || []).map((it) => (
                      <li key={it.id_detail}>
                        <strong>{it.nama_obat}</strong> — {it.jumlah} {it.satuan} ({it.aturan_pakai})
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )
        )}

        {activeSection === 'rawat_inap' && (
          <DataTable
            caption="Riwayat rawat inap pasien"
            keyField="id_rawat_inap"
            rows={sortedRawatInap}
            emptyTitle="Belum ada riwayat rawat inap"
            columns={[
              {
                key: 'ruangan',
                label: 'Ruangan / kelas',
                render: (ri) => <span className="font-medium">{ri.nama_ruangan} (Kelas {ri.kelas})</span>,
              },
              {
                key: 'masuk',
                label: 'Tgl masuk',
                cellClassName: 'tabular-nums whitespace-nowrap',
                render: (ri) => formatDate(ri.tgl_masuk),
              },
              {
                key: 'keluar',
                label: 'Tgl keluar',
                cellClassName: 'tabular-nums whitespace-nowrap',
                render: (ri) => (ri.tgl_keluar ? formatDate(ri.tgl_keluar) : 'Masih dirawat'),
              },
              {
                key: 'durasi',
                label: 'Durasi',
                align: 'right',
                render: (ri) => `${ri.durasi_hari} hari`,
              },
              {
                key: 'status',
                label: 'Status',
                render: (ri) => <StatusText status={ri.tgl_keluar ? ri.status_rawat : 'Dirawat'} />,
              },
            ]}
          />
        )}

        {activeSection === 'pembayaran' && (
          <DataTable
            caption="Riwayat pembayaran pasien"
            keyField="id_pembayaran"
            rows={sortedPembayaran}
            emptyTitle="Belum ada riwayat pembayaran"
            columns={[
              {
                key: 'invoice',
                label: 'No. invoice',
                render: (pb) => <span className="tabular-nums font-medium">{pb.no_invoice || `INV-#${pb.id_pembayaran}`}</span>,
              },
              {
                key: 'tgl',
                label: 'Tanggal',
                cellClassName: 'tabular-nums whitespace-nowrap',
                render: (pb) => formatDateTime(pb.tgl_bayar),
              },
              { key: 'metode', label: 'Metode', accessor: 'metode' },
              {
                key: 'total',
                label: 'Total biaya',
                align: 'right',
                render: (pb) => formatRupiah(pb.total_biaya),
              },
              { key: 'status', label: 'Status', render: (pb) => <StatusText status={pb.status} /> },
            ]}
          />
        )}

        {activeSection === 'dokumen' && (
          <DataTable
            caption="Riwayat dokumen pasien"
            keyField="id_dokumen"
            rows={sortedDokumen}
            emptyTitle="Belum ada dokumen resmi diterbitkan untuk pasien ini"
            columns={[
              {
                key: 'no_dokumen',
                label: 'No. dokumen',
                render: (d) => <span className="tabular-nums font-medium">{d.no_dokumen}</span>,
              },
              { key: 'jenis', label: 'Jenis', accessor: 'jenis_dokumen' },
              {
                key: 'tgl',
                label: 'Tanggal terbit',
                cellClassName: 'tabular-nums whitespace-nowrap',
                render: (d) => formatDateTime(d.created_at),
              },
              { key: 'pembuat', label: 'Penerbit', render: (d) => d.pembuat || '-' },
            ]}
          />
        )}
      </div>
    </div>
  );
}
