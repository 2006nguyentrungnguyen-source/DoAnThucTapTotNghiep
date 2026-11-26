import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, Trash2, Wallet, CheckCircle2, Printer, PackagePlus } from 'lucide-react';
import { menuApi, categoryApi, takeawayApi, sessionApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../store/ToastContext';
import { money, stripVN } from '../../utils/format';
import { rules, validate } from '../../utils/validators';
import { config } from '../../config';
import { Button, Input, Modal, PageHeader, PageLoading, SearchInput, Badge, Textarea } from '../../components/ui';
import PayPanel from '../../components/PayPanel';
import Invoice from '../../components/Invoice';

/**
 * Đơn mang về tại quầy: chọn món → tạo đơn → thu tiền trước (tiền mặt / QR) → đơn mới chuyển xuống bếp.
 * /cashier/takeaway/new  : tạo mới
 * /cashier/takeaway/:id  : thu tiền đơn đang chờ thanh toán
 */
export default function TakeawayNew() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const items = useAsync(() => menuApi.list(), []);
  const cats = useAsync(() => categoryApi.list(), []);
  const [cat, setCat] = useState('ALL');
  const [q, setQ] = useState('');
  const [cart, setCart] = useState([]);
  const [info, setInfo] = useState({ customerName: '', phone: '', note: '', promoCode: '' });
  const [errors, setErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [order, setOrder] = useState(null); // { id, pickupCode, bill }
  const [paid, setPaid] = useState(null);
  const [printInv, setPrintInv] = useState(null);

  useEffect(() => {
    if (!id) return;
    Promise.all([sessionApi.get(id), sessionApi.bill(id)])
      .then(([s, bill]) => setOrder({ id: s.id, pickupCode: s.pickupCode, customerName: s.customerName, bill }))
      .catch((e) => toast.error(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const filtered = useMemo(() => (items.data || []).filter((m) => (cat === 'ALL' || m.categoryId === cat) && (!q || stripVN(m.name).includes(stripVN(q)))), [items.data, cat, q]);
  const subtotal = cart.reduce((a, x) => a + x.price * x.quantity, 0);
  const vat = Math.round(subtotal * config.vatRate);

  const addItem = (m) =>
    setCart((c) => {
      const f = c.find((x) => x.menuItemId === m.id && !x.note);
      return f ? c.map((x) => (x === f ? { ...x, quantity: Math.min(50, x.quantity + 1) } : x)) : [...c, { key: `${m.id}-${Date.now()}`, menuItemId: m.id, name: m.name, price: m.price, quantity: 1, note: '' }];
    });
  const upd = (key, patch) => setCart((c) => c.map((x) => (x.key === key ? { ...x, ...patch } : x)).filter((x) => x.quantity > 0));

  const create = async () => {
    const errs = validate(info, { phone: [rules.phoneVN()], customerName: [rules.maxLen(100)] });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setCreating(true);
    try {
      const res = await takeawayApi.create({
        customerName: info.customerName.trim(),
        phone: info.phone.replace(/\s/g, ''),
        note: info.note,
        promoCode: info.promoCode.trim() || undefined,
        items: cart.map(({ menuItemId, quantity, note }) => ({ menuItemId, quantity, note })),
      });
      setOrder({ id: res.id, pickupCode: res.pickupCode, customerName: res.customerName, bill: res.bill });
      navigate(`/cashier/takeaway/${res.id}`, { replace: true });
    } catch (e) {
      if (e.fieldErrors && Object.keys(e.fieldErrors).length) setErrors(e.fieldErrors);
      toast.error(e);
    } finally {
      setCreating(false);
    }
  };

  if (items.loading || (id && !order)) return <PageLoading />;

  /* ---------- Bước 3: đã thu tiền ---------- */
  if (paid) {
    return (
      <div className="card" style={{ maxWidth: 520, margin: '24px auto', textAlign: 'center' }}>
        <div className="stack" style={{ alignItems: 'center' }}>
          <CheckCircle2 size={56} color="var(--accent)" />
          <h2>Đã thu tiền, đơn đã chuyển xuống bếp</h2>
          <div className="muted small">Mã nhận món</div>
          <div style={{ fontSize: 56, fontWeight: 800, letterSpacing: 2, color: 'var(--brand)', lineHeight: 1 }}>{order.pickupCode}</div>
          <p className="small muted">Đưa mã này cho khách. Khi bếp làm xong, giao món ở màn hình Đơn mang về.</p>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            <Button variant="secondary" icon={Printer} onClick={() => setPrintInv(paid)}>
              In hóa đơn
            </Button>
            <Button icon={PackagePlus} onClick={() => { setPaid(null); setOrder(null); setCart([]); setInfo({ customerName: '', phone: '', note: '', promoCode: '' }); navigate('/cashier/takeaway/new', { replace: true }); }}>
              Tạo đơn mới
            </Button>
            <Link className="btn btn-ghost" to="/cashier/takeaway">
              Danh sách đơn mang về
            </Link>
          </div>
        </div>
        <Modal open={!!printInv} title="Hóa đơn" onClose={() => setPrintInv(null)} footer={<Button icon={Printer} onClick={() => window.print()}>In</Button>}>
          <div className="print-area">
            <Invoice invoice={printInv} />
          </div>
        </Modal>
      </div>
    );
  }

  /* ---------- Bước 2: thu tiền trước ---------- */
  if (order) {
    const b = order.bill;
    return (
      <>
        <PageHeader
          title={`Thu tiền đơn mang về ${order.pickupCode}`}
          subtitle={`${order.customerName} · đơn chỉ chuyển xuống bếp sau khi thu đủ tiền`}
          actions={
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/cashier/takeaway')}>
              Danh sách
            </Button>
          }
        />
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="card stack">
            <h3>Chi tiết đơn</h3>
            {b.items.map((l) => (
              <div key={`${l.menuItemId}-${l.price}`} className="row-between small">
                <span>
                  {l.quantity} × {l.name}
                </span>
                <span className="price">{money(l.amount)}</span>
              </div>
            ))}
            <div className="divider" />
            <div className="row-between"><span>Tạm tính</span><span>{money(b.subtotal)}</span></div>
            {b.discount > 0 && <div className="row-between" style={{ color: 'var(--accent)' }}><span>Giảm giá ({b.promoCode})</span><span>-{money(b.discount)}</span></div>}
            <div className="row-between"><span>VAT ({Math.round(b.vatRate * 100)}%)</span><span>{money(b.vat)}</span></div>
            <div className="xs muted">Mang về không tính phí phục vụ.</div>
            <div className="row-between" style={{ fontSize: 'var(--fs-xl)' }}><b>Cần thu</b><b className="price">{money(b.remaining)}</b></div>
          </div>
          <div className="card">
            <PayPanel sessionId={order.id} amount={b.remaining} onPrint={setPrintInv} onPaid={(res) => setPaid(res.payment)} />
          </div>
        </div>
        <Modal open={!!printInv} title={printInv?.status === 'PENDING' ? 'Phiếu thanh toán' : 'Hóa đơn'} onClose={() => setPrintInv(null)} footer={<Button icon={Printer} onClick={() => window.print()}>In</Button>}>
          <div className="print-area">
            <Invoice invoice={printInv} />
          </div>
        </Modal>
      </>
    );
  }

  /* ---------- Bước 1: chọn món ---------- */
  return (
    <>
      <PageHeader
        title="Tạo đơn mang về"
        subtitle="Khách gọi món tại quầy và thanh toán trước khi bếp làm"
        actions={
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/cashier/takeaway')}>
            Danh sách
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
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12 }}>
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
          <h3>Đơn mang về</h3>
          {!cart.length && <p className="small muted">Chạm vào món để thêm.</p>}
          {cart.map((c) => (
            <div key={c.key} className="stack" style={{ gap: 6, borderBottom: '1px solid var(--line)', paddingBottom: 8 }}>
              <div className="row-between small">
                <b>{c.name}</b>
                <Button size="sm" variant="ghost" icon={Trash2} onClick={() => upd(c.key, { quantity: 0 })} />
              </div>
              <input className="input" style={{ height: 32, fontSize: 13 }} placeholder="Ghi chú: ít cay, không hành..." maxLength={200} value={c.note} onChange={(e) => upd(c.key, { note: e.target.value })} />
              <div className="row-between">
                <div className="qty">
                  <button onClick={() => upd(c.key, { quantity: c.quantity - 1 })}>
                    <Minus size={14} />
                  </button>
                  <span>{c.quantity}</span>
                  <button onClick={() => upd(c.key, { quantity: Math.min(50, c.quantity + 1) })}>
                    <Plus size={14} />
                  </button>
                </div>
                <span className="price small">{money(c.price * c.quantity)}</span>
              </div>
            </div>
          ))}
          <Input label="Tên khách" placeholder="Khách mang về" value={info.customerName} error={errors.customerName} onChange={(e) => setInfo({ ...info, customerName: e.target.value })} />
          <Input label="Số điện thoại" type="tel" placeholder="Không bắt buộc" value={info.phone} error={errors.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} />
          <Input label="Mã khuyến mãi" placeholder="Không bắt buộc" value={info.promoCode} error={errors.promoCode} onChange={(e) => setInfo({ ...info, promoCode: e.target.value.toUpperCase() })} />
          <Textarea label="Ghi chú đơn" maxLength={300} value={info.note} onChange={(e) => setInfo({ ...info, note: e.target.value })} />
          <div className="row-between small"><span>Tạm tính</span><span>{money(subtotal)}</span></div>
          <div className="row-between small"><span>VAT ({Math.round(config.vatRate * 100)}%)</span><span>{money(vat)}</span></div>
          <div className="row-between"><b>Tổng (trước khuyến mãi)</b><b className="price">{money(subtotal + vat)}</b></div>
          <Button block icon={Wallet} disabled={!cart.length} loading={creating} onClick={create}>
            Tạo đơn & thu tiền
          </Button>
        </div>
      </div>
      <style>{`@media (max-width: 1000px) { .po-grid { grid-template-columns: 1fr !important; } }`}</style>
    </>
  );
}
