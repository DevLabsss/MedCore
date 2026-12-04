import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { MedCoreLogo } from './ui';

const ROLE_LABELS = {
  admin: 'Admin',
  dokter: 'Dokter',
  perawat: 'Perawat',
  apoteker: 'Apoteker',
  kasir: 'Kasir',
};

export default function AppShell({
  brandTitle = 'MedCore',
  hospitalName = 'RS Umum MedCore Utama',
  menuGroups = [],
  activeTab,
  onNavigate,
  user,
  onLogout,
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (id) => {
    onNavigate?.(id);
    setMobileMenuOpen(false);
  };

  const roleLabel = ROLE_LABELS[user?.role] || user?.role || 'Petugas';

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[var(--bg-page)] text-[var(--text-primary)] flex flex-col lg:flex-row app-shell-root">
      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-[var(--bg-sidebar)] border-t-[3px] border-t-[var(--accent)] border-b border-[var(--border-divider)] px-4 py-3 flex items-center justify-between app-shell-chrome no-print">
        <div className="flex items-center gap-2.5 min-w-0">
          <MedCoreLogo size={28} />
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-[var(--text-primary)] leading-tight truncate">
              {brandTitle}
            </div>
            <p className="text-[12px] text-[var(--text-secondary)] truncate">
              {hospitalName}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[4px] border border-[var(--border-input)] bg-[var(--bg-page)] text-[var(--text-primary)] cursor-pointer"
          aria-label="Buka atau tutup menu navigasi"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Light Sidebar (232px, viewport-locked on desktop with scrollable nav) */}
      <aside
        className={`${
          mobileMenuOpen ? 'flex max-h-[calc(100vh-72px)] overflow-y-auto' : 'hidden'
        } lg:flex lg:h-full lg:max-h-none lg:overflow-hidden w-full lg:w-[232px] bg-[var(--bg-sidebar)] border-b lg:border-b-0 lg:border-r lg:border-t-[3px] lg:border-t-[var(--accent)] border-[var(--border-divider)] px-3 py-5 flex-col shrink-0 app-shell-chrome no-print`}
      >
        {/* Brand with Simple Logo */}
        <div className="hidden lg:flex items-center gap-2.5 px-2 pb-4 mb-3 border-b border-[var(--border-divider)] shrink-0">
          <MedCoreLogo size={30} />
          <div className="min-w-0">
            <h1 className="text-[16px] font-semibold text-[var(--text-primary)] leading-tight truncate">
              {brandTitle}
            </h1>
            <p className="text-[12px] text-[var(--text-secondary)] mt-0.5 truncate">
              {hospitalName}
            </p>
          </div>
        </div>

        {/* Scrollable Grouped Navigation */}
        <nav aria-label="Navigasi utama" className="flex-1 min-h-0 lg:overflow-y-auto space-y-4 pr-0.5">
          {menuGroups.map((group, idx) => {
            if (!group.items || group.items.length === 0) return null;
            return (
              <div key={group.label || `group-${idx}`} className="space-y-1">
                {group.label && (
                  <p className="px-2.5 pb-1 text-[12px] font-medium text-[var(--accent)]">
                    {group.label}
                  </p>
                )}
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`w-full text-left px-2.5 py-2 min-h-[38px] rounded-[4px] text-[13px] transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[var(--bg-page)] border border-[var(--border-divider)] border-l-[3px] border-l-[var(--accent)] font-semibold text-[var(--text-primary)]'
                            : 'border border-transparent font-normal text-[var(--text-primary)] hover:bg-[var(--accent-soft)]/70'
                        }`}
                      >
                        <span className="block truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User Info & Logout pinned at bottom */}
        {user && (
          <div className="pt-3 mt-4 border-t border-[var(--border-divider)] shrink-0">
            <div className="bg-[var(--bg-page)] border border-[var(--border-divider)] rounded-[4px] p-3 space-y-2">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                  {user.nama_lengkap}
                </p>
                <p className="text-[12px] text-[var(--text-secondary)] flex items-center gap-1.5 mt-0.5 truncate">
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-[2px] bg-[var(--accent)] shrink-0"
                  />
                  <span>{roleLabel} · sesi aktif</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="text-[12px] font-medium text-[var(--danger)] hover:underline cursor-pointer py-0.5"
              >
                Keluar sistem
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* Scrollable Page Content */}
      <main className="flex-1 min-w-0 lg:h-full lg:overflow-y-auto bg-[var(--bg-page)] px-4 py-6 sm:px-8 sm:py-7 app-shell-main">
        <div className="max-w-[1200px] mx-auto">{children}</div>
      </main>
    </div>
  );
}
