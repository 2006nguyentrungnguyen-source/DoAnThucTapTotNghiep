import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, TicketPercent, Printer, CheckCircle2, Split, Lock } from 'lucide-react';
import { sessionApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useRealtime } from '../../hooks/useRealtime';
import { useToast } from '../../store/ToastContext';
import { money } from '../../utils/format';
import { PAYMENT_METHOD } from '../../constants';
import { Button, Input, PageHeader, PageLoading, ErrorState, Modal, ConfirmDialog } from '../../components/ui';
import Invoice from '../../components/Invoice';
import PayPanel from '../../components/PayPanel';


/**
 * Chia hóa đơn thành các phần cần thu. Phần cuối luôn lấy số còn lại để không lệch do làm tròn.
 * Chia đều: tính trên tổng hóa đơn, bỏ qua các phần đã thu (theo splitLabel).
 */
function buildParts(mode, bill, { people, picked, custom }) {
  const rem = bill.remaining;
  const full = [{ label: null, amount: rem }];
  if (rem <= 0) return [];
  if (mode === 'EQUAL') {
    const n = Math.max(2, Math.min(20, Number(people) || 2));
    const each = Math.floor(bill.total / n / 1000) * 1000;
    const paidLabels = bill.payments.filter((p) => p.status === 'PAID').map((p) => p.splitLabel);
    const parts = Array.from({ length: n }, (_, i) => ({ label: `Người ${i + 1}/${n}`, amount: each })).filter((p) => !paidLabels.includes(p.label));
    if (!parts.length) return full;
    parts[parts.length - 1].amount = rem - each * (parts.length - 1);
    return parts[parts.length - 1].amount > 0 ? parts : full;
  }
  if (mode === 'ITEMS') {
    const sel = bill.items.filter((l) => picked.includes(l.menuItemId + '-' + l.price));
    const selAmount = sel.reduce((a, l) => a + l.amount, 0);
    if (!selAmount) return full;
    const first = Math.min(rem, Math.round(selAmount * (bill.total / bill.subtotal)));
    return [{ label: `Theo món (${sel.map((l) => l.name).join(', ').slice(0, 60)})`, amount: first }, ...(rem - first > 0 ? [{ label: 'Phần còn lại', amount: rem - first }] : [])];
  }
  if (mode === 'CUSTOM') {
    const a = Math.min(rem, Math.max(0, Math.round(Number(custom) || 0)));
    if (!a) return full;
    return [{ label: `Thu ${a.toLocaleString('vi-VN')}đ`, amount: a }, ...(rem - a > 0 ? [{ label: 'Phần còn lại', amount: rem - a }] : [])];
  }
  return full;
}

export default function Checkout() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [promo, setPromo] = useState('');
  const [applied, setApplied] = useState(undefined);
  const bill = useAsync(() => sessionApi.bill(sessionId, applied !== undefined ? { promoCode: applied } : {}), [sessionId, applied]);
  const [mode, setMode] = useState('FULL');
  const [people, setPeople] = useState(2);
  const [picked, setPicked] = useState([]);
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState('');
  const [printInv, setPrintInv] = useState(null);
  const [closeAsk, setCloseAsk] = useState(false);
  const [closed, setClosed] = useState(false);

  useRealtime({ 'order.updated': () => bill.reload(true), 'order.created': () => bill.reload(true) });

  useEffect(() => {
    if (bill.data && applied === undefined && bill.data.promoCode) setPromo(bill.data.promoCode);
  }, [bill.data, applied]);

  const parts = useMemo(() => (bill.data ? buildParts(mode, bill.data, { people, picked, custom }) : []), [bill.data, mode, people, picked, custom]);

  if (bill.loading && !bill.data) return <PageLoading />;
  if (bill.error) return <ErrorState error={bill.error} onRetry={bill.reload} />;
  const b = bill.data;
  const nextPart = parts[0];
  const promoLocked = b.paid > 0;

  const applyPromo = () => setApplied(promo.trim().toUpperCase());

  const closeSession = async () => {
    setBusy('close');
    try {
      await sessionApi.close(sessionId);
      toast.success('Đã kết thúc phiên, bàn đã trống');
      setCloseAsk(false);
      setClosed(true);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy('');
    }
  };


  return (
    <>
      <PageHeader
        title={`Thanh toán · Bàn ${b.tableName}`}
        subtitle={`${b.customerName}${b.phone ? ` · ${b.phone}` : ''} · ${b.guestCount} khách`}
        actions={
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/cashier')}>
            Danh sách bàn
          </Button>
        }
      />
      {b.pendingOrders > 0 && (
        <div className="card card-tight" style={{ borderColor: 'var(--danger)', marginBottom: 16, color: 'var(--danger)' }}>
          Bàn còn {b.pendingOrders} đơn chờ xác nhận. Phục vụ cần xác nhận hoặc từ chối trước khi thanh toán.
        </div>
      )}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* ===== Hóa đơn ===== */}
        <div className="card stack">
          <h3>Chi tiết hóa đơn</h3>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table">
              <thead>
                <tr>
                  {mode === 'ITEMS' && <th />}
                  <th>Món</th>
                  <th className="right">SL</th>
                  <th className="right">Đơn giá</th>
                  <th className="right">Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {b.items.map((l) => {
                  const k = l.menuItemId + '-' + l.price;
                  return (
                    <tr key={k}>
                      {mode === 'ITEMS' && (
                        <td>
                          <input type="checkbox" checked={picked.includes(k)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, k] : p.filter((x) => x !== k)))} />
                        </td>
                      )}
                      <td>{l.name}</td>
                      <td className="right">{l.quantity}</td>
                      <td className="right">{money(l.price)}</td>
                      <td className="right price">{money(l.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!b.items.length && <p className="muted">Chưa có món đã xác nhận.</p>}

          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="grow">
              <Input label="Mã khuyến mãi" placeholder="VD: CHAOMUNG10" value={promo} disabled={promoLocked} onChange={(e) => setPromo(e.target.value.toUpperCase())} error={b.promoError} hint={promoLocked ? 'Đã thu tiền một phần, không đổi được mã' : b.promoCode ? `Đã áp dụng ${b.promoCode}` : ''} />
            </div>
            <Button variant="secondary" icon={TicketPercent} disabled={promoLocked} onClick={applyPromo} style={{ marginBottom: b.promoError || promoLocked || b.promoCode ? 22 : 0 }}>
              Áp dụng
            </Button>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <div className="row-between"><span>Tạm tính</span><span>{money(b.subtotal)}</span></div>
            {b.discount > 0 && <div className="row-between" style={{ color: 'var(--accent)' }}><span>Giảm giá ({b.promoCode})</span><span>-{money(b.discount)}</span></div>}
            <div className="row-between"><span>Phí phục vụ ({Math.round(b.serviceRate * 100)}%)</span><span>{money(b.serviceFee)}</span></div>
            <div className="row-between"><span>VAT ({Math.round(b.vatRate * 100)}%)</span><span>{money(b.vat)}</span></div>
            <div className="divider" />
            <div className="row-between" style={{ fontSize: 'var(--fs-xl)' }}><b>Tổng cộng</b><b className="price">{money(b.total)}</b></div>
            {b.paid > 0 && <div className="row-between" style={{ color: 'var(--accent)' }}><span>Đã thu</span><span>{money(b.paid)}</span></div>}
            <div className="row-between" style={{ fontSize: 'var(--fs-lg)' }}><b>Còn lại</b><b className="price" style={{ color: 'var(--brand)' }}>{money(b.remaining)}</b></div>
          </div>

          {b.payments.filter((p) => p.status === 'PAID').length > 0 && (
            <div className="stack" style={{ gap: 4 }}>
              <strong className="small">Các lần thanh toán</strong>
              {b.payments.filter((p) => p.status === 'PAID').map((p) => (
                <div key={p.id} className="row-between small">
                  <span>{p.code} · {PAYMENT_METHOD[p.method]} {p.splitLabel && `· ${p.splitLabel}`}</span>
                  <span className="row">
                    {money(p.amount)}
                    <Button size="sm" variant="ghost" icon={Printer} onClick={() => setPrintInv(p)} />
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ===== Thu tiền ===== */}
        <div className="card stack">
          {closed ? (
            <div className="empty">
              <CheckCircle2 size={48} color="var(--accent)" />
              <h3>Đã kết thúc phiên bàn {b.tableName}</h3>
              <Button onClick={() => navigate('/cashier')}>Về danh sách</Button>
            </div>
          ) : b.remaining <= 0 && b.total > 0 ? (
            <div className="empty">
              <CheckCircle2 size={48} color="var(--accent)" />
              <h3>Đã thu đủ tiền</h3>
              <Button icon={Lock} onClick={() => setCloseAsk(true)}>
                Kết thúc phiên & giải phóng bàn
              </Button>
            </div>
          ) : (
            <>
              <h3 className="row">
                <Split size={18} /> Hình thức chia hóa đơn
              </h3>
              <div className="chips" style={{ flexWrap: 'wrap' }}>
                {[
                  ['FULL', 'Trả một lần'],
                  ['EQUAL', 'Chia đều'],
                  ['ITEMS', 'Theo món'],
                  ['CUSTOM', 'Số tiền tùy chọn'],
                ].map(([v, l]) => (
                  <button key={v} className={`chip ${mode === v ? 'active' : ''}`} onClick={() => setMode(v)}>
                    {l}
                  </button>
                ))}
              </div>
              {mode === 'EQUAL' && <Input label="Số người" type="number" min={2} max={20} value={people} onChange={(e) => setPeople(e.target.value)} />}
              {mode === 'ITEMS' && <p className="small muted">Tích chọn các món ở hóa đơn bên trái. Phí phục vụ, VAT và giảm giá được phân bổ theo tỷ lệ.</p>}
              {mode === 'CUSTOM' && <Input label="Số tiền thu lần này" type="number" value={custom} onChange={(e) => setCustom(e.target.value)} />}

              {parts.length > 0 && (
                <div className="stack" style={{ gap: 4 }}>
                  {parts.map((p, i) => (
                    <div key={i} className="row-between small" style={{ fontWeight: i === 0 ? 700 : 400 }}>
                      <span>
                        {i === 0 ? '▶ ' : ''}
                        {p.label || 'Toàn bộ hóa đơn'}
                      </span>
                      <span>{money(p.amount)}</span>
                    </div>
                  ))}
                </div>
              )}

              <PayPanel
                key={`${b.paid}-${nextPart?.amount}-${nextPart?.label}`}
                sessionId={sessionId}
                amount={nextPart?.amount}
                splitLabel={nextPart?.label}
                promoCode={promoLocked ? undefined : b.promoCode || ''}
                disabled={!nextPart || b.pendingOrders > 0 || !b.items.length}
                onPrint={setPrintInv}
                onPaid={async (res) => {
                  setPrintInv(res.payment);
                  await bill.reload(true);
                  if (mode === 'ITEMS') setPicked([]);
                  if (mode === 'CUSTOM') setCustom('');
                }}
              />
            </>
          )}
        </div>
      </div>

      <Modal
        open={!!printInv}
        title={printInv?.status === 'PENDING' ? 'Phiếu thanh toán' : 'Hóa đơn'}
        onClose={() => setPrintInv(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPrintInv(null)}>
              Đóng
            </Button>
            <Button icon={Printer} onClick={() => window.print()}>
              In hóa đơn
            </Button>
          </>
        }
      >
        <div className="print-area">
          <Invoice invoice={printInv} />
        </div>
      </Modal>
      <ConfirmDialog open={closeAsk} title="Kết thúc phiên bàn?" message={`Bàn ${b.tableName} sẽ chuyển về trạng thái trống. Khách không thể gọi thêm món bằng mã QR của phiên này.`} confirmText="Kết thúc" loading={busy === 'close'} onConfirm={closeSession} onClose={() => setCloseAsk(false)} />
    </>
  );
}
