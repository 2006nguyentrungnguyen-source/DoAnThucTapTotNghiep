import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, Send, Trash2 } from 'lucide-react';
import { sessionApi, menuApi, categoryApi, orderApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../store/ToastContext';
import { money, stripVN } from '../../utils/format';
import { Button, PageHeader, PageLoading, SearchInput, ErrorState, Badge } from '../../components/ui';

/** Nhân viên gọi món hộ khách – đơn được xác nhận ngay và chuyển xuống bếp */
export default function PlaceOrder() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const session = useAsync(() => sessionApi.get(sessionId), [sessionId]);
  const items = useAsync(() => menuApi.list(), []);
  const cats = useAsync(() => categoryApi.list(), []);
  const [cat, setCat] = useState('ALL');
  const [q, setQ] = useState('');
  const [cart, setCart] = useState([]);
  const [sending, setSending] = useState(false);

  const filtered = useMemo(() => (items.data || []).filter((m) => (cat === 'ALL' || m.categoryId === cat) && (!q || stripVN(m.name).includes(stripVN(q)))), [items.data, cat, q]);

  if (session.loading || items.loading) return <PageLoading />;
  if (session.error) return <ErrorState error={session.error} />;

  const addItem = (m) =>
    setCart((c) => {
      const f = c.find((x) => x.menuItemId === m.id && !x.note);
      return f ? c.map((x) => (x === f ? { ...x, quantity: x.quantity + 1 } : x)) : [...c, { key: `${m.id}-${Date.now()}`, menuItemId: m.id, name: m.name, price: m.price, quantity: 1, note: '' }];
    });
  const upd = (key, patch) => setCart((c) => c.map((x) => (x.key === key ? { ...x, ...patch } : x)).filter((x) => x.quantity > 0));
  const total = cart.reduce((a, x) => a + x.price * x.quantity, 0);

  const submit = async () => {
    setSending(true);
    try {
      const o = await orderApi.create({ sessionId: Number(sessionId), items: cart.map(({ menuItemId, quantity, note }) => ({ menuItemId, quantity, note })) });
      toast.success(`Đã gửi đơn ${o.code} xuống bếp`);
      navigate('/waiter');
    } catch (e) {
      toast.error(e);
    } finally {
      setSending(false);
    }
  };

  const s = session.data;
  return (
    <>
      <PageHeader
        title={`Gọi món hộ · Bàn ${s.tableName}`}
        subtitle={`${s.customerName} · ${s.guestCount} khách`}
        actions={
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(-1)}>
            Quay lại
          </Button>
        }
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 360px', gap: 20 }} className="po-grid">
        <div className="stack">
          <SearchInput value={q} onChange={setQ} placeholder="Tìm món..." />
          <div className="chips">
            <button className={`chip ${cat === 'ALL' ? 'active' : ''}`} onClick={() => setCat('ALL')}>
              Tất cả
            </button>
            {cats.data?.map((c) => (
              <button key={c.id} className={`chip ${cat === c.id ? 'active' : ''}`} onClick={() => setCat(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 12 }}>
            {filtered.map((m) => (
              <button key={m.id} className="mini-dish" style={{ width: 'auto', opacity: m.available ? 1 : 0.5 }} disabled={!m.available} onClick={() => addItem(m)}>
                <img src={m.imageUrl} alt="" />
                <div className="p">
                  <div className="small bold">{m.name}</div>
                  <div className="row-between">
                    <span className="small price">{money(m.price)}</span>
                    {!m.available && <Badge tone="danger">Hết</Badge>}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
        <div className="card card-tight stack" style={{ position: 'sticky', top: 80, alignSelf: 'start' }}>
          <h3>Món đã chọn</h3>
          {!cart.length && <p className="small muted">Chạm vào món để thêm.</p>}
          {cart.map((c) => (
            <div key={c.key} className="stack" style={{ gap: 6, borderBottom: '1px solid var(--line)', paddingBottom: 8 }}>
              <div className="row-between small">
                <b>{c.name}</b>
                <Button size="sm" variant="ghost" icon={Trash2} onClick={() => upd(c.key, { quantity: 0 })} />
              </div>
              <input className="input" style={{ height: 32, fontSize: 13 }} placeholder="Ghi chú" value={c.note} onChange={(e) => upd(c.key, { note: e.target.value })} />
              <div className="row-between">
                <div className="qty">
                  <button onClick={() => upd(c.key, { quantity: c.quantity - 1 })}>
                    <Minus size={14} />
                  </button>
                  <span>{c.quantity}</span>
                  <button onClick={() => upd(c.key, { quantity: c.quantity + 1 })}>
                    <Plus size={14} />
                  </button>
                </div>
                <span className="price small">{money(c.price * c.quantity)}</span>
              </div>
            </div>
          ))}
          <div className="row-between">
            <span>Tổng</span>
            <span className="price">{money(total)}</span>
          </div>
          <Button block icon={Send} disabled={!cart.length} loading={sending} onClick={submit}>
            Gửi xuống bếp
          </Button>
        </div>
      </div>
      <style>{`@media (max-width: 1000px) { .po-grid { grid-template-columns: 1fr !important; } }`}</style>
    </>
  );
}
