import { useEffect, useState } from 'react';
import AppShell from './components/AppShell';
import LandingLogin from './pages/LandingLogin';
import DashboardOverview from './pages/DashboardOverview';
import PasienPage from './pages/PasienPage';
import KunjunganPage from './pages/KunjunganPage';
import AntrianJadwalPage from './pages/AntrianJadwalPage';
import RekamMedisPage from './pages/RekamMedisPage';
import RawatInapPage from './pages/RawatInapPage';
import FarmasiPage from './pages/FarmasiPage';
import KasirPage from './pages/KasirPage';
import DokumenCenterPage from './pages/DokumenCenterPage';
import PatientProfilePage from './pages/PatientProfilePage';
import LaporanPage from './pages/LaporanPage';
import AdminPage from './pages/AdminPage';

const MENU_GROUPS = [
  {
    label: '',
    items: [
      { id: 'overview', label: 'Dashboard', roles: ['admin', 'dokter', 'perawat', 'apoteker', 'kasir'] },
    ],
  },
  {
    label: 'Pelayanan',
    items: [
      { id: 'pasien', label: 'Data pasien', roles: ['admin', 'dokter', 'perawat', 'kasir'] },
      { id: 'kunjungan', label: 'Pendaftaran poli', roles: ['admin', 'dokter', 'perawat', 'kasir'] },
      { id: 'antrian', label: 'Antrian & jadwal dokter', roles: ['admin', 'dokter', 'perawat'] },
      { id: 'rekam-medis', label: 'Rekam medis (EMR)', roles: ['admin', 'dokter', 'perawat'] },
      { id: 'rawat-inap', label: 'Rawat inap', roles: ['admin', 'dokter', 'perawat', 'kasir'] },
    ],
  },
  {
    label: 'Farmasi & keuangan',
    items: [
      { id: 'farmasi', label: 'Apotek & inventori', roles: ['admin', 'apoteker', 'dokter'] },
      { id: 'kasir', label: 'Kasir & pembayaran', roles: ['admin', 'kasir'] },
    ],
  },
  {
    label: 'Administrasi',
    items: [
      { id: 'dokumen', label: 'Dokumen & cetak', roles: ['admin', 'dokter', 'perawat', 'apoteker', 'kasir'] },
      { id: 'laporan', label: 'Laporan & analitik', roles: ['admin', 'dokter', 'apoteker', 'kasir'] },
      { id: 'admin', label: 'Administrasi sistem', roles: ['admin'] },
    ],
  },
];

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('medcore_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [rsInfo, setRsInfo] = useState(() => {
    const saved = localStorage.getItem('medcore_rs');
    return saved ? JSON.parse(saved) : {};
  });
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [returnTab, setReturnTab] = useState('pasien');
  const [quickDocRequest, setQuickDocRequest] = useState(null);

  useEffect(() => {
    const handleUnauth = () => {
      setUser(null);
      setActiveTab('overview');
      setSelectedPatientId(null);
    };
    window.addEventListener('medcore:unauthorized', handleUnauth);
    return () => window.removeEventListener('medcore:unauthorized', handleUnauth);
  }, []);

  if (!user) {
    return (
      <LandingLogin
        onLoginSuccess={(u, _perms, rs) => {
          setUser(u);
          if (rs) setRsInfo(rs);
          setActiveTab('overview');
        }}
      />
    );
  }

  const allowedMenuGroups = MENU_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((m) => m.roles.includes(user.role)),
  })).filter((group) => group.items.length > 0);

  const handleLogout = () => {
    localStorage.clear();
    setUser(null);
    setSelectedPatientId(null);
    setActiveTab('overview');
  };

  const handleOpenPatientProfile = (idPasien) => {
    setReturnTab(activeTab);
    setSelectedPatientId(idPasien);
    setActiveTab('patient-profile');
  };

  const handleQuickDocument = (reqPayload) => {
    setQuickDocRequest(reqPayload);
    setActiveTab('dokumen');
  };

  const handleNavigate = (tabId) => {
    setActiveTab(tabId);
  };

  return (
    <AppShell
      brandTitle="MedCore"
      hospitalName={rsInfo?.nama_rs || 'RS Umum MedCore Utama'}
      menuGroups={allowedMenuGroups}
      activeTab={activeTab}
      onNavigate={handleNavigate}
      user={user}
      onLogout={handleLogout}
    >
      {activeTab === 'overview' && (
        <DashboardOverview
          onOpenPatientProfile={handleOpenPatientProfile}
          onNavigate={handleNavigate}
        />
      )}
      {activeTab === 'pasien' && (
        <PasienPage
          user={user}
          onOpenPatientProfile={handleOpenPatientProfile}
          onQuickDocument={handleQuickDocument}
        />
      )}
      {activeTab === 'kunjungan' && (
        <KunjunganPage
          user={user}
          onOpenPatientProfile={handleOpenPatientProfile}
          onNavigate={handleNavigate}
        />
      )}
      {activeTab === 'antrian' && (
        <AntrianJadwalPage
          user={user}
          onOpenPatientProfile={handleOpenPatientProfile}
        />
      )}
      {activeTab === 'rekam-medis' && (
        <RekamMedisPage
          user={user}
          onOpenPatientProfile={handleOpenPatientProfile}
          onQuickDocument={handleQuickDocument}
        />
      )}
      {activeTab === 'rawat-inap' && (
        <RawatInapPage
          user={user}
          onOpenPatientProfile={handleOpenPatientProfile}
          onQuickDocument={handleQuickDocument}
        />
      )}
      {activeTab === 'farmasi' && (
        <FarmasiPage
          user={user}
          onOpenPatientProfile={handleOpenPatientProfile}
          onQuickDocument={handleQuickDocument}
        />
      )}
      {activeTab === 'kasir' && (
        <KasirPage
          user={user}
          onOpenPatientProfile={handleOpenPatientProfile}
          onQuickDocument={handleQuickDocument}
        />
      )}
      {activeTab === 'dokumen' && (
        <DokumenCenterPage
          initialRequest={quickDocRequest}
          onClearInitialRequest={() => setQuickDocRequest(null)}
        />
      )}
      {activeTab === 'laporan' && (
        <LaporanPage onOpenPatientProfile={handleOpenPatientProfile} />
      )}
      {activeTab === 'admin' && user.role === 'admin' && <AdminPage />}
      {activeTab === 'patient-profile' && selectedPatientId && (
        <PatientProfilePage
          idPasien={selectedPatientId}
          onBack={() => setActiveTab(returnTab || 'pasien')}
          onQuickDocument={handleQuickDocument}
        />
      )}
    </AppShell>
  );
}
