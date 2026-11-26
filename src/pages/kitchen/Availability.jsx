import { useMemo, useState } from 'react';
import { menuApi, categoryApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../store/ToastContext';
import { money, stripVN } from '../../utils/format';
import { PageHeader, PageLoading, SearchInput, Badge } from '../../components/ui';

export function Toggle({ checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      style={{ width: 44, height: 24, borderRadius: 999, border: 'none', cursor: 'pointer', background: checked ? 'var(--accent)' : 'var(--line-strong)', position: 'relative', transition: 'background .15s' }}
    >
      <span style={{ position: 'absolute', top: 3, left: checked ? 23 : 3, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left .15s' }} />
    </button>
  );
}

export default function Availability() {
  const toast = useToast();
  const items = useAsync(() => menuApi.list(), []);
  const cats = useAsync(() => categoryApi.list(), []);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(null);
  const groups = useMemo(
    () => (cats.data || []).map((c) => ({ ...c, items: (items.data || []).filter((m) => m.categoryId === c.id && (!q || stripVN(m.name).includes(stripVN(q)))) })).filter((g) => g.items.length),
    [cats.data, items.data, q],
  );
  if (items.loading || cats.loading) return <PageLoading />;
  const soldOut = items.data.filter((m) => !m.available).length;

  const toggle = async (m, available) => {
    setBusy(m.id);
    try {
      await menuApi.setAvailability(m.id, available);
      items.setData((d) => d.map((x) => (x.id === m.id ? { ...x, available } : x)));
      toast.success(`${m.name}: ${available ? 'mở bán lại' : 'đã báo hết'}`);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader title="Báo hết món" subtitle={`${soldOut} món đang tạm hết · thay đổi hiển thị ngay trên thực đơn của khách`} actions={<SearchInput value={q} onChange={setQ} placeholder="Tìm món" />} />
      <div className="grid-2">
        {groups.map((g) => (
          <div key={g.id} className="card card-tight">
            <h3 style={{ marginBottom: 8 }}>{g.name}</h3>
            {g.items.map((m) => (
              <div key={m.id} className="row-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
                <div className="row">
                  <img className="thumb" src={m.imageUrl} alt="" style={{ width: 40, height: 40 }} />
                  <div>
                    <div className="small bold">{m.name}</div>
                    <div className="xs muted">{money(m.price)}</div>
                  </div>
                </div>
                <div className="row">
                  {!m.available && <Badge tone="danger">Hết</Badge>}
                  <Toggle checked={m.available} disabled={busy === m.id} onChange={(v) => toggle(m, v)} />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
