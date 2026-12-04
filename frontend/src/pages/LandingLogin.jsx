import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import api from "../services/api";
import { Button, DataTable, FormField, MedCoreLogo, Tabs, Toast } from "../components/ui";

export default function LandingLogin({ onLoginSuccess }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState({ rs: {}, dokter: [] });
  const [poliFilter, setPoliFilter] = useState("ALL");

  useEffect(() => {
    api
      .get("/auth/public-info")
      .then((res) => setInfo(res.data))
      .catch(() => {
        api
          .get("/dokter")
          .then((r) => setInfo((prev) => ({ ...prev, dokter: r.data })))
          .catch(() => {});
      });
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.post("/auth/login", { username, password });
      localStorage.setItem("medcore_token", res.data.token);
      localStorage.setItem("medcore_user", JSON.stringify(res.data.user));
      if (res.data.permissions) {
        localStorage.setItem(
          "medcore_permissions",
          JSON.stringify(res.data.permissions),
        );
      }
      if (res.data.rs) {
        localStorage.setItem("medcore_rs", JSON.stringify(res.data.rs));
      }
      onLoginSuccess(
        res.data.user,
        res.data.permissions || [],
        res.data.rs || {},
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Gagal terhubung ke server autentikasi rumah sakit.",
      );
    } finally {
      setLoading(false);
    }
  };

  const poliNames = [
    "ALL",
    ...Array.from(new Set((info.dokter || []).map((d) => d.nama_poli))),
  ];
  const filteredDokter =
    poliFilter === "ALL"
      ? info.dokter || []
      : (info.dokter || []).filter((d) => d.nama_poli === poliFilter);

  const poliTabs = poliNames.map((p) => ({
    id: p,
    label: p === "ALL" ? "Semua poliklinik" : p,
  }));

  const doctorColumns = [
    {
      key: "poli",
      label: "Poliklinik",
      render: (dok) => (
        <span className="font-medium text-[var(--text-primary)]">
          {dok.nama_poli}
        </span>
      ),
    },
    {
      key: "dokter",
      label: "Dokter",
      render: (dok) => (
        <div>
          <div className="font-medium text-[var(--text-primary)]">
            {dok.nama_dokter}
          </div>
          <div className="text-[12px] text-[var(--text-secondary)]">
            {dok.spesialisasi} ·{" "}
            <span className="tabular-nums">{dok.no_str}</span>
          </div>
        </div>
      ),
    },
    {
      key: "jadwal",
      label: "Jadwal praktik",
      render: (dok) => (
        <span className="text-[var(--text-secondary)]">
          {dok.jadwal || "Jadwal praktik belum ditetapkan"}
        </span>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] flex flex-col">
      {/* Top Institutional Bar */}
      <header className="bg-[var(--bg-sidebar)] border-t-[3px] border-t-[var(--accent)] border-b border-[var(--border-divider)]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <MedCoreLogo size={34} />
            <div>
              <span className="text-[16px] font-semibold text-[var(--text-primary)]">
                MedCore
              </span>
              <p className="text-[12px] text-[var(--text-secondary)]">
                {info.rs?.nama_rs || "RS Umum MedCore Utama"} · Kode faskes:{" "}
                {info.rs?.kode_faskes || "3271045"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[13px] text-[var(--text-secondary)]">
            <span className="tabular-nums">
              {info.rs?.telepon_rs || "(0251) 8324-900"}
            </span>
            <a
              href="#jadwal-dokter"
              className="text-[var(--accent)] hover:underline font-medium py-1"
            >
              Jadwal praktik dokter
            </a>
          </div>
        </div>
      </header>

      {/* Main Clinical Portal */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-12">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Hospital Overview */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <p className="text-[12px] font-medium text-[var(--accent)]">
                Sistem Informasi Rumah Sakit
              </p>
              <h1 className="text-[24px] sm:text-[32px] font-semibold text-[var(--text-primary)] leading-[1.2] tracking-[-0.01em]">
                Pelayanan klinis, rekam medis, farmasi, dan administrasi rumah
                sakit terpadu
              </h1>
              <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed max-w-2xl pt-1">
                Platform operasional untuk pendaftaran pasien, antrian
                poliklinik, rekam medis elektronik, manajemen ruang rawat inap,
                inventori farmasi, kasir pembayaran, serta pusat pencetakan
                dokumen resmi rumah sakit.
              </p>
            </div>

            <div className="border-t border-b border-[var(--border-divider)] divide-y divide-[var(--border-row)]">
              <div className="py-3 border-l-[3px] border-l-[var(--accent)] pl-3">
                <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Pelayanan &amp; rekam medis
                </p>
                <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                  Otorisasi berbasis peran medis dengan pencatatan riwayat
                  perubahan klinis.
                </p>
              </div>
              <div className="py-3 border-l-[3px] border-l-[var(--accent)] pl-3">
                <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Kontrol farmasi &amp; stok
                </p>
                <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                  Validasi stok otomatis saat transaksi resep dan kartu riwayat
                  mutasi obat.
                </p>
              </div>
              <div className="py-3 border-l-[3px] border-l-[var(--accent)] pl-3">
                <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Kasir &amp; dokumen resmi
                </p>
                <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                  Perhitungan tagihan terpusat dan cetak surat medis, kwitansi,
                  serta kartu pasien.
                </p>
              </div>
            </div>

            {info.rs?.alamat_rs && (
              <p className="text-[13px] text-[var(--text-secondary)]">
                Alamat: {info.rs.alamat_rs}
              </p>
            )}
          </div>

          {/* Right Authentication Panel */}
          <div className="lg:col-span-5 border border-[var(--border-divider)] border-t-[3px] border-t-[var(--accent)] rounded-[4px] p-6 bg-[var(--bg-subtle)] space-y-5">
            <div className="pb-3 border-b border-[var(--border-divider)]">
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                Masuk petugas
              </h2>
            </div>

            {error && (
              <Toast type="err" message={error} onClose={() => setError("")} />
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <FormField
                label="Username petugas"
                htmlFor="login-username"
                required
              >
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mc-input"
                  placeholder="Masukkan username"
                  autoComplete="username"
                  required
                />
              </FormField>

              <FormField label="Kata sandi" htmlFor="login-password" required>
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mc-input"
                  placeholder="Masukkan kata sandi"
                  autoComplete="current-password"
                  required
                />
              </FormField>

              <Button
                type="submit"
                variant="primary"
                disabled={loading}
                className="w-full"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Memverifikasi
                    sesi...
                  </>
                ) : (
                  "Masuk ke sistem"
                )}
              </Button>
            </form>

            <div className="pt-4 border-t border-[var(--border-divider)] space-y-2">
              <p className="text-[12px] font-medium text-[var(--text-secondary)]">
                Akses cepat akun pengujian peran
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { label: "Admin", u: "admin", p: "admin123" },
                  { label: "Dokter", u: "dr_andi", p: "dokter123" },
                  { label: "Perawat", u: "perawat1", p: "perawat123" },
                  { label: "Apoteker", u: "apt1", p: "apoteker123" },
                  { label: "Kasir", u: "kasir1", p: "kasir123" },
                  { label: "Widi (Admin)", u: "widi_admin", p: "widi123" },
                ].map((acc) => (
                  <button
                    key={acc.u}
                    type="button"
                    onClick={() => {
                      setUsername(acc.u);
                      setPassword(acc.p);
                      setError("");
                    }}
                    className="min-h-[44px] px-2.5 py-1.5 rounded-[4px] border border-[var(--border-input)] bg-[var(--bg-page)] hover:bg-[var(--bg-sidebar)] text-left transition-colors cursor-pointer"
                  >
                    <span className="block text-[12px] font-semibold text-[var(--text-primary)]">
                      {acc.label}
                    </span>
                    <span className="block text-[12px] text-[var(--text-secondary)] tabular-nums">
                      {acc.u}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Doctor Schedule Section */}
        <section
          id="jadwal-dokter"
          className="space-y-4 pt-6 border-t border-[var(--border-divider)]"
        >
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Jadwal praktik dokter poliklinik
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
              Daftar dokter dan jadwal praktik poliklinik aktif.
            </p>
          </div>

          <Tabs
            items={poliTabs}
            activeId={poliFilter}
            onChange={setPoliFilter}
            ariaLabel="Filter jadwal dokter per poliklinik"
          />

          <DataTable
            caption="Jadwal praktik dokter poliklinik"
            columns={doctorColumns}
            rows={filteredDokter}
            keyField="id_dokter"
            emptyTitle="Belum ada jadwal dokter"
            emptyDescription="Pilih poliklinik lain untuk melihat jadwal praktik."
          />
        </section>
      </main>
    </div>
  );
}
