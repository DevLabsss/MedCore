import { useEffect, useId, useRef } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  X,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';

export function MedCoreLogo({ size = 28 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="4" fill="var(--accent)" />
      <path
        d="M12 6.5H16V12H21.5V16H16V21.5H12V16H6.5V12H12V6.5Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function Button({
  variant = 'secondary',
  type = 'button',
  disabled = false,
  className = '',
  children,
  ...props
}) {
  const variantMap = {
    primary: 'mc-btn mc-btn-primary',
    secondary: 'mc-btn mc-btn-secondary',
    danger: 'mc-btn mc-btn-danger',
    link: 'mc-btn-link',
  };
  const cls = variantMap[variant] || variantMap.secondary;
  return (
    <button type={type} disabled={disabled} className={`${cls} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pb-5 border-b border-[var(--border-divider)] no-print">
      <div className="min-w-0">
        <h1 className="text-[24px] leading-[1.25] font-semibold text-[var(--text-primary)] tracking-[-0.01em]">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[13px] text-[var(--text-secondary)] mt-1">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-end gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}

export function StatStrip({ items = [] }) {
  if (!items.length) return null;

  const toneClass = {
    default: 'text-[var(--text-primary)]',
    accent: 'text-[var(--accent)]',
    warning: 'text-[var(--warning-text)]',
    danger: 'text-[var(--danger)]',
  };

  return (
    <section
      aria-label="Ringkasan metrik"
      className="border-t-2 border-[var(--text-primary)] border-b border-b-[var(--border-divider)] bg-[var(--bg-subtle)] py-4 px-4 rounded-b-[4px]"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x lg:divide-[var(--border-divider)]">
        {items.map((item, index) => (
          <div
            key={item.key || item.label || index}
            className="min-w-0 lg:px-5 first:lg:pl-0 last:lg:pr-0"
          >
            <p className="text-[12px] font-medium text-[var(--text-secondary)]">
              {item.label}
            </p>
            <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
              <span
                className={`text-[32px] leading-[1.15] font-semibold tabular-nums ${
                  toneClass[item.tone || 'default'] || toneClass.default
                }`}
              >
                {item.value}
              </span>
              {item.suffix && (
                <span className="text-[13px] text-[var(--text-secondary)] tabular-nums">
                  {item.suffix}
                </span>
              )}
            </div>
            {item.indicator && <div className="mt-2">{item.indicator}</div>}
            {item.description && (
              <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                {item.description}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

const STATUS_META = {
  Selesai: { prefix: '✓', label: 'Selesai', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
  Lunas: { prefix: '✓', label: 'Lunas', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
  Diserahkan: { prefix: '✓', label: 'Diserahkan', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
  Aktif: { prefix: '●', label: 'Aktif', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
  Tersedia: { prefix: '●', label: 'Tersedia', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
  AMAN: { prefix: '✓', label: 'Aman', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
  Aman: { prefix: '✓', label: 'Aman', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
  Pulang: { prefix: '✓', label: 'Pulang', color: 'text-[var(--text-primary)] bg-[var(--bg-sidebar)]' },

  Menunggu: { prefix: '◷', label: 'Menunggu', color: 'text-[var(--warning-text)] bg-[var(--warning-soft)]' },
  Terdaftar: { prefix: '•', label: 'Terdaftar', color: 'text-[var(--text-primary)] bg-[var(--bg-sidebar)]' },
  Dipanggil: { prefix: '▸', label: 'Dipanggil', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
  Diperiksa: { prefix: '▸', label: 'Diperiksa', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
  Diproses: { prefix: '▸', label: 'Diproses', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
  Dirawat: { prefix: '•', label: 'Dirawat', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
  Sebagian: { prefix: '◐', label: 'Sebagian', color: 'text-[var(--warning-text)] bg-[var(--warning-soft)]' },
  Cuti: { prefix: '•', label: 'Cuti', color: 'text-[var(--warning-text)] bg-[var(--warning-soft)]' },
  Perbaikan: { prefix: '•', label: 'Perbaikan', color: 'text-[var(--warning-text)] bg-[var(--warning-soft)]' },
  Dirujuk: { prefix: '▸', label: 'Dirujuk', color: 'text-[var(--warning-text)] bg-[var(--warning-soft)]' },

  Batal: { prefix: '×', label: 'Batal', color: 'text-[var(--danger)] bg-[var(--danger-soft)]' },
  Refund: { prefix: '×', label: 'Refund', color: 'text-[var(--danger)] bg-[var(--danger-soft)]' },
  'Belum Lunas': { prefix: '!', label: 'Belum lunas', color: 'text-[var(--danger)] bg-[var(--danger-soft)]' },
  KRITIS: { prefix: '!', label: 'Kritis', color: 'text-[var(--danger)] bg-[var(--danger-soft)]' },
  Kritis: { prefix: '!', label: 'Kritis', color: 'text-[var(--danger)] bg-[var(--danger-soft)]' },
  IGD: { prefix: '!', label: 'IGD', color: 'text-[var(--danger)] bg-[var(--danger-soft)]' },
  Penuh: { prefix: '!', label: 'Penuh', color: 'text-[var(--danger)] bg-[var(--danger-soft)]' },
  'Rawat Jalan': { prefix: '•', label: 'Rawat jalan', color: 'text-[var(--text-primary)] bg-[var(--bg-sidebar)]' },
  'Rawat Inap': { prefix: '•', label: 'Rawat inap', color: 'text-[var(--text-primary)] bg-[var(--bg-sidebar)]' },
  KELUAR_RESEP: { prefix: '−', label: 'Keluar resep', color: 'text-[var(--warning-text)] bg-[var(--warning-soft)]' },
  MASUK: { prefix: '+', label: 'Masuk', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },
  PENYESUAIAN: { prefix: '±', label: 'Penyesuaian', color: 'text-[var(--text-primary)] bg-[var(--bg-sidebar)]' },
  RETUR: { prefix: '+', label: 'Retur', color: 'text-[var(--accent)] bg-[var(--accent-soft)]' },

  Terlewat: { prefix: '—', label: 'Terlewat', color: 'text-[var(--text-secondary)] bg-[var(--bg-sidebar)]' },
  Nonaktif: { prefix: '—', label: 'Nonaktif', color: 'text-[var(--text-secondary)] bg-[var(--bg-sidebar)]' },
  Libur: { prefix: '—', label: 'Libur', color: 'text-[var(--text-secondary)] bg-[var(--bg-sidebar)]' },
};

export function StatusText({ status, className = '' }) {
  const raw = String(status || '-');
  const meta = STATUS_META[raw];
  const label = meta ? meta.label : raw;
  const prefix = meta ? meta.prefix : '•';
  const color = meta ? meta.color : 'text-[var(--text-primary)] bg-[var(--bg-sidebar)]';

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] text-[12px] font-medium whitespace-nowrap ${color} ${className}`}>
      <span aria-hidden="true" className="text-[11px] leading-none">
        {prefix}
      </span>
      <span>{label}</span>
    </span>
  );
}

export function FormField({
  label,
  htmlFor,
  required = false,
  error = '',
  hint = '',
  className = '',
  children,
}) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="mc-label">
          {label}
          {required && <span className="text-[var(--danger)] ml-0.5">*</span>}
        </label>
      )}
      {children}
      {error && (
        <p className="text-[12px] text-[var(--danger)] mt-1" role="alert">
          {error}
        </p>
      )}
      {!error && hint && (
        <p className="text-[12px] text-[var(--text-secondary)] mt-1">{hint}</p>
      )}
    </div>
  );
}

export function FormSection({
  title,
  description,
  children,
  className = '',
}) {
  return (
    <section className={`max-w-[640px] space-y-4 ${className}`}>
      {(title || description) && (
        <div className="border-b border-[var(--border-divider)] pb-2.5">
          {title && (
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)] border-l-[3px] border-[var(--accent)] pl-2.5">
              {title}
            </h2>
          )}
          {description && (
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">
              {description}
            </p>
          )}
        </div>
      )}
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function FilterBar({ children, className = '' }) {
  return (
    <div
      className={`flex flex-col md:flex-row md:items-end justify-between gap-3 p-3.5 bg-[var(--bg-subtle)] border border-[var(--border-divider)] rounded-[4px] no-print ${className}`}
    >
      {children}
    </div>
  );
}

export function Tabs({ items = [], activeId, onChange, ariaLabel = 'Navigasi sub-halaman', className = '' }) {
  const handleKeyDown = (e, index) => {
    if (!items.length) return;
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (index + 1) % items.length;
    else if (e.key === 'ArrowLeft') nextIdx = (index - 1 + items.length) % items.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = items.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      onChange?.(items[nextIdx].id);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`flex flex-wrap gap-1 border-b border-[var(--border-divider)] no-print ${className}`}
    >
      {items.map((item, index) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onKeyDown={(e) => handleKeyDown(e, index)}
            onClick={() => onChange?.(item.id)}
            className={`min-h-[44px] px-3.5 py-2 text-[13px] border-b-2 -mb-[1px] rounded-t-[4px] transition-colors cursor-pointer ${
              active
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] font-normal'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

/* GOV.UK Summary List pattern for detail views */
export function SummaryList({ rows = [], className = '' }) {
  if (!rows.length) return null;
  return (
    <dl className={`divide-y divide-[var(--border-row)] border-t border-b border-[var(--border-divider)] ${className}`}>
      {rows.map((row, idx) => (
        <div
          key={row.key || row.label || idx}
          className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 items-baseline"
        >
          <dt className="text-[13px] font-medium text-[var(--text-secondary)]">
            {row.label}
          </dt>
          <dd className="sm:col-span-2 text-[14px] text-[var(--text-primary)] flex flex-wrap items-baseline justify-between gap-2">
            <div className="min-w-0 flex-1">{row.value ?? '-'}</div>
            {row.action && <div className="shrink-0">{row.action}</div>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* NHS Table & Carbon Data Table accessible pattern */
export function DataTable({
  caption,
  columns = [],
  rows = [],
  keyField = 'id',
  loading = false,
  error = '',
  onRetry,
  emptyTitle = 'Belum ada data',
  emptyDescription = 'Data akan tampil di sini setelah transaksi tercatat.',
  loadingLabel = 'Memuat data...',
  dense = false,
  maxHeight = '',
}) {
  if (loading) {
    return <LoadingState label={loadingLabel} />;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="py-6 px-4 border border-[var(--danger)] rounded-[4px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start gap-2.5 text-[14px] text-[var(--danger)]">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            Coba lagi
          </Button>
        )}
      </div>
    );
  }

  if (!rows || rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  const cellPad = dense ? 'py-2 px-3' : 'py-3 px-3';

  return (
    <div className={`overflow-x-auto border-b border-[var(--border-divider)] ${maxHeight ? `overflow-y-auto ${maxHeight}` : ''}`}>
      <table className="w-full border-collapse text-left">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className={maxHeight ? 'sticky top-0 z-10 bg-[var(--bg-subtle)]' : 'bg-[var(--bg-subtle)]'}>
          <tr className="border-t border-[var(--border-divider)] border-b border-b-[var(--text-primary)]">
            {columns.map((col) => (
              <th
                key={col.key || col.label}
                scope="col"
                className={`py-2.5 px-3 text-[12px] font-medium text-[var(--text-secondary)] whitespace-nowrap ${
                  col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                } ${col.headerClassName || ''}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-row)]">
          {rows.map((row, rowIndex) => {
            const rowKey =
              typeof keyField === 'function' ? keyField(row, rowIndex) : row[keyField] ?? rowIndex;
            return (
              <tr key={rowKey} className="hover:bg-[var(--accent-soft)]/50 transition-colors">
                {columns.map((col) => {
                  const content = col.render
                    ? col.render(row, rowIndex)
                    : row[col.accessor] ?? '-';
                  return (
                    <td
                      key={col.key || col.label}
                      className={`${cellPad} text-[14px] text-[var(--text-primary)] align-top ${
                        col.align === 'right'
                          ? 'text-right tabular-nums'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      } ${col.cellClassName || ''}`}
                    >
                      {content}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Toast({ type = 'info', message, onClose }) {
  if (!message) return null;
  const styles = {
    ok: {
      border: 'border-[var(--accent)]',
      text: 'text-[var(--accent)]',
      icon: CheckCircle2,
    },
    err: {
      border: 'border-[var(--danger)]',
      text: 'text-[var(--danger)]',
      icon: AlertCircle,
    },
    warn: {
      border: 'border-[var(--warning-text)]',
      text: 'text-[var(--warning-text)]',
      icon: AlertCircle,
    },
    info: {
      border: 'border-[var(--border-divider)]',
      text: 'text-[var(--text-primary)]',
      icon: Info,
    },
  };
  const cfg = styles[type] || styles.info;
  const Icon = cfg.icon;

  return (
    <div
      role={type === 'err' ? 'alert' : 'status'}
      className={`px-4 py-3 rounded-[4px] border bg-[var(--bg-page)] flex items-start justify-between gap-3 text-[14px] no-print ${cfg.border}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${cfg.text}`} />
        <span className="font-medium text-[var(--text-primary)]">{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer p-1 min-h-[28px] min-w-[28px] inline-flex items-center justify-center"
          aria-label="Tutup notifikasi"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  maxWidth = 'max-w-2xl',
  children,
  footer,
}) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement;
    dialogRef.current?.focus();
    const handler = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1B1D1C]/40 overflow-y-auto no-print">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? descId : undefined}
        className={`bg-[var(--bg-page)] border border-[var(--border-divider)] rounded-[4px] mc-overlay-shadow w-full ${maxWidth} max-h-[90vh] flex flex-col focus:outline-none`}
      >
        <div className="px-5 py-4 border-b border-[var(--border-divider)] flex items-start justify-between gap-3">
          <div>
            <h3 id={titleId} className="text-[16px] font-semibold text-[var(--text-primary)]">
              {title}
            </h3>
            {subtitle && (
              <p id={descId} className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)] cursor-pointer -mr-2 -mt-1"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-4 border-t border-[var(--border-divider)] bg-[var(--bg-sidebar)] rounded-b-[4px] flex flex-wrap justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  title,
  subtitle,
  onClose,
  width = 'max-w-lg',
  children,
  footer,
}) {
  const titleId = useId();
  const descId = useId();
  const drawerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement;
    drawerRef.current?.focus();
    const handler = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1B1D1C]/40 no-print">
      <div
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? descId : undefined}
        className={`bg-[var(--bg-page)] border-l border-[var(--border-divider)] mc-overlay-shadow w-full ${width} h-full flex flex-col focus:outline-none`}
      >
        <div className="px-5 py-4 border-b border-[var(--border-divider)] flex items-start justify-between gap-3">
          <div>
            <h3 id={titleId} className="text-[16px] font-semibold text-[var(--text-primary)]">
              {title}
            </h3>
            {subtitle && (
              <p id={descId} className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[4px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)] cursor-pointer -mr-2 -mt-1"
            aria-label="Tutup panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-4 border-t border-[var(--border-divider)] bg-[var(--bg-sidebar)] flex flex-wrap justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title = 'Konfirmasi tindakan',
  message,
  confirmLabel = 'Ya, lanjutkan',
  danger = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      maxWidth="max-w-md"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Batal
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-[14px] text-[var(--text-primary)] leading-relaxed">{message}</p>
    </Modal>
  );
}

export function LoadingState({ label = 'Memuat data...' }) {
  return (
    <div className="py-12 flex flex-col items-center justify-center text-[var(--text-secondary)] gap-2" role="status" aria-live="polite">
      <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
      <p className="text-[13px]">{label}</p>
    </div>
  );
}

export function EmptyState({
  title = 'Belum ada data',
  description = 'Data akan tampil di sini setelah transaksi tercatat.',
  action,
}) {
  return (
    <div className="py-10 px-4 flex flex-col items-center justify-center text-center border-t border-b border-[var(--border-row)]">
      <p className="text-[14px] font-medium text-[var(--text-primary)]">{title}</p>
      {description && (
        <p className="text-[13px] text-[var(--text-secondary)] mt-1 max-w-md">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PaginationBar({ page, total, limit, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil((total || 0) / (limit || 10)));
  if (total <= limit) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);

  return (
    <nav
      aria-label="Navigasi halaman tabel"
      className="pt-4 border-t border-[var(--border-divider)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-[var(--text-secondary)] no-print"
    >
      <span className="tabular-nums">
        Menampilkan <strong className="font-medium text-[var(--text-primary)]">{start}–{end}</strong> dari{' '}
        <strong className="font-medium text-[var(--text-primary)]">{total}</strong> data
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="w-4 h-4" /> Sebelumnya
        </Button>
        <span className="px-2 text-[13px] font-medium text-[var(--text-primary)] tabular-nums">
          {page} / {totalPages}
        </span>
        <Button
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Berikutnya <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </nav>
  );
}

export function PatientRmButton({ idPasien, noRm, onSelectPatient }) {
  if (!idPasien || !onSelectPatient) {
    return <span className="text-[14px] font-medium tabular-nums text-[var(--text-primary)]">{noRm}</span>;
  }
  return (
    <button
      type="button"
      onClick={() => onSelectPatient(idPasien)}
      title="Buka profil dan riwayat medis pasien"
      className="text-[14px] font-medium tabular-nums text-[var(--accent)] hover:text-[var(--accent-hover)] hover:underline cursor-pointer text-left py-1"
    >
      {noRm}
    </button>
  );
}
