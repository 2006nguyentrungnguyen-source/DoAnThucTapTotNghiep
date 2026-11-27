import { useState } from 'react';
import { Check, X, Ban, HandPlatter } from 'lucide-react';
import { orderApi } from '../../api';
import { useToast } from '../../store/ToastContext';
import { money, ago, place } from '../../utils/format';
import { Button, Modal, StatusBadge, Textarea } from '../../components/ui';

const REASONS = ['Món đã hết', 'Khách gọi nhầm, đã xác nhận lại', 'Bếp quá tải, vui lòng đợi', 'Đơn trùng'];

/** Thẻ đơn hàng dùng cho phục vụ: xác nhận / từ chối / hủy món / đã phục vụ */
export default function OrderCard({ order, onChanged, compact }) {
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const [reject, setReject] = useState(false);
  const [reason, setReason] = useState('');
  const [cancelItem, setCancelItem] = useState(null);
  const [reasonErr, setReasonErr] = useState('');

  const act = async (key, fn, msg) => {
    setBusy(key);
    try {
      await fn();
      toast.success(msg);
      onChanged?.();
      return true;
    } catch (e) {
      toast.error(e);
      return false;
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="card card-tight stack" style={{ gap: 8 }}>
      <div className="row-between">
        <div>
          <span className="bold">{place(order.tableName, order.orderType)}</span> <span className="muted small">· {order.code}</span>
          <div className="xs muted">
            {order.customerName} · {ago(order.createdAt)}
          </div>
        </div>
        <StatusBadge kind="order" status={order.status} />
      </div>
      {order.items.map((it) => (
        <div key={it.id} className="row-between small" style={{ opacity: it.status === 'CANCELLED' ? 0.5 : 1 }}>
          <div className="grow">
            <span className="bold" style={{ textDecoration: it.status === 'CANCELLED' ? 'line-through' : 'none' }}>
              {it.quantity} × {it.name}
            </span>
            {it.note && <div className="xs" style={{ color: 'var(--brand)' }}>↳ {it.note}</div>}
          </div>
          {!compact && <StatusBadge kind="item" status={it.status} />}
          {it.status === 'READY' && (
            <Button size="sm" variant="success" icon={HandPlatter} loading={busy === `s${it.id}`} title="Đã mang ra" onClick={() => act(`s${it.id}`, () => orderApi.setItemStatus(it.id, 'SERVED'), `Đã phục vụ ${it.name}`)} />
          )}
          {['PENDING', 'QUEUED'].includes(it.status) && order.status !== 'REJECTED' && (
            <Button size="sm" variant="ghost" icon={Ban} title="Hủy món" onClick={() => setCancelItem(it)} />
          )}
        </div>
      ))}
      {order.note && <div className="xs muted">Ghi chú đơn: {order.note}</div>}
      <div className="row-between">
        <span className="price">{money(order.total)}</span>
        {order.status === 'PENDING' && (
          <div className="row">
            <Button size="sm" variant="secondary" icon={X} onClick={() => setReject(true)}>
              Từ chối
            </Button>
            <Button size="sm" icon={Check} loading={busy === 'confirm'} onClick={() => act('confirm', () => orderApi.confirm(order.id), `Đã xác nhận ${order.code}, chuyển xuống bếp`)}>
              Xác nhận
            </Button>
          </div>
        )}
      </div>

      <Modal
        open={reject}
        title={`Từ chối đơn ${order.code}`}
        onClose={() => setReject(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setReject(false)}>
              Đóng
            </Button>
            <Button
              variant="danger"
              loading={busy === 'reject'}
              onClick={async () => {
                if (!reason.trim()) return setReasonErr('Vui lòng nhập lý do');
                if (await act('reject', () => orderApi.reject(order.id, reason), 'Đã từ chối đơn')) setReject(false);
              }}
            >
              Từ chối đơn
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {REASONS.map((r) => (
              <button key={r} className={`chip ${reason === r ? 'active' : ''}`} onClick={() => { setReason(r); setReasonErr(''); }}>
                {r}
              </button>
            ))}
          </div>
          <Textarea label="Lý do (khách sẽ thấy)" required value={reason} error={reasonErr} onChange={(e) => { setReason(e.target.value); setReasonErr(''); }} />
        </div>
      </Modal>

      <Modal
        open={!!cancelItem}
        title={`Hủy món: ${cancelItem?.name}`}
        onClose={() => setCancelItem(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelItem(null)}>
              Đóng
            </Button>
            <Button
              variant="danger"
              loading={busy === 'cancel'}
              onClick={async () => {
                if (await act('cancel', () => orderApi.cancelItem(cancelItem.id, reason || 'Khách đổi ý'), 'Đã hủy món')) setCancelItem(null);
              }}
            >
              Hủy món
            </Button>
          </>
        }
      >
        <Textarea label="Lý do hủy" placeholder="Khách đổi ý / hết món..." value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </div>
  );
}
