import { useEffect, useState } from 'react';
import { X, Star, Search, ChevronLeft, ChevronRight, AlertTriangle, Inbox } from 'lucide-react';
import { ORDER_STATUS, ITEM_STATUS, TABLE_STATUS } from '../../constants';

export function Button({ variant = 'primary', size, block, loading, icon: Icon, children, className = '', ...rest }) {
  const cls = ['btn', `btn-${variant}`, size && `btn-${size}`, block && 'btn-block', !children && 'btn-icon', className].filter(Boolean).join(' ');
  return (
    <button className={cls} disabled={loading || rest.disabled} {...rest}>
      {loading ? <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> : Icon && <Icon size={size === 'sm' ? 15 : 18} />}
      {children}
    </button>
  );
}

export function Field({ label, required, error, hint, children }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      {label && (
        <label>
          {label} {required && <span className="req">*</span>}
        </label>
      )}
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

export const Input = ({ label, required, error, hint, ...rest }) => (
  <Field label={label} required={required} error={error} hint={hint}>
    <input className="input" aria-invalid={!!error} {...rest} />
  </Field>
);

export const Textarea = ({ label, required, error, hint, ...rest }) => (
  <Field label={label} required={required} error={error} hint={hint}>
    <textarea className="textarea" aria-invalid={!!error} {...rest} />
  </Field>
);

export const Select = ({ label, required, error, hint, options = [], placeholder, ...rest }) => (
  <Field label={label} required={required} error={error} hint={hint}>
    <select className="select" aria-invalid={!!error} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  </Field>
);

export function Modal({ open, title, onClose, children, footer, size }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${size === 'lg' ? 'modal-lg' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <Button variant="ghost" icon={X} onClick={onClose} aria-label="Đóng" />
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title = 'Xác nhận', message, confirmText = 'Đồng ý', danger, loading, onConfirm, onClose, children }) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>
            {confirmText}
          </Button>
        </>
      }
    >
      <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
        {danger && <AlertTriangle color="var(--danger)" style={{ flex: 'none' }} />}
        <div className="stack">
          <p>{message}</p>
          {children}
        </div>
      </div>
    </Modal>
  );
}

export const Badge = ({ tone = 'default', children }) => <span className={`badge ${tone !== 'default' ? `badge-${tone}` : ''}`}>{children}</span>;

const MAPS = { order: ORDER_STATUS, item: ITEM_STATUS, table: TABLE_STATUS };
export function StatusBadge({ kind, status }) {
  const s = MAPS[kind]?.[status] || { label: status, tone: 'default' };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export const Spinner = () => <span className="spinner" />;
export const PageLoading = () => (
  <div className="page-loading">
    <Spinner />
  </div>
);

export function Empty({ icon: Icon = Inbox, title = 'Chưa có dữ liệu', children }) {
  return (
    <div className="empty">
      <Icon size={36} strokeWidth={1.5} />
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="empty">
      <AlertTriangle size={36} color="var(--danger)" />
      <strong>{error?.message || 'Không tải được dữ liệu'}</strong>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={() => onRetry()}>
          Thử lại
        </Button>
      )}
    </div>
  );
}

export function Stars({ value = 0, onChange, size = 20 }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="row" style={{ gap: 2 }} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          onMouseEnter={() => onChange && setHover(n)}
          aria-label={`${n} sao`}
          style={{ background: 'none', border: 'none', padding: 2, cursor: onChange ? 'pointer' : 'default' }}
        >
          <Star size={size} fill={(hover || value) >= n ? 'var(--saffron)' : 'none'} color={(hover || value) >= n ? 'var(--saffron)' : 'var(--line-strong)'} />
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="row wrap">{actions}</div>}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Tìm kiếm...', delay = 300 }) {
  const [v, setV] = useState(value || '');
  useEffect(() => {
    const t = setTimeout(() => v !== value && onChange(v), delay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v]);
  return (
    <div style={{ position: 'relative', minWidth: 220 }}>
      <Search size={16} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--ink-muted)' }} />
      <input className="input" style={{ paddingLeft: 36 }} value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} />
    </div>
  );
}

export function Pagination({ meta, onPage }) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="row-between" style={{ marginTop: 12 }}>
      <span className="small muted">
        Trang {meta.page}/{meta.totalPages} · {meta.total} bản ghi
      </span>
      <div className="row">
        <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} />
        <Button variant="secondary" size="sm" icon={ChevronRight} disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)} />
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} className={`tab ${value === t.value ? 'active' : ''}`} onClick={() => onChange(t.value)}>
          {t.label}
          {t.count ? <span className="badge badge-danger" style={{ marginLeft: 6 }}>{t.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function StatCard({ label, value, delta, icon: Icon, hint }) {
  const up = delta > 0;
  return (
    <div className="card card-tight">
      <div className="row-between">
        <span className="stat-label">{label}</span>
        {Icon && <Icon size={18} color="var(--ink-muted)" />}
      </div>
      <div className="stat-value" style={{ marginTop: 6 }}>
        {value}
      </div>
      {delta !== undefined && delta !== null ? (
        <span className="stat-delta" style={{ color: up ? 'var(--accent)' : 'var(--danger)' }}>
          {up ? '▲' : '▼'} {Math.abs(delta)}% so với kỳ trước
        </span>
      ) : hint ? (
        <span className="stat-delta muted">{hint}</span>
      ) : null}
    </div>
  );
}
