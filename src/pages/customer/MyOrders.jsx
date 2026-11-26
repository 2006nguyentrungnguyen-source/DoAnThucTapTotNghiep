import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ReceiptText, X } from 'lucide-react';
import { publicApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useRealtime } from '../../hooks/useRealtime';
import { useToast } from '../../store/ToastContext';
import { money, timeOnly } from '../../utils/format';
import { ITEM_FLOW } from '../../constants';
import { Button, ConfirmDialog, Empty, ErrorState, PageLoading, StatusBadge } from '../../components/ui';

function ItemProgress({ status }) {
  if (status === 'CANCELLED') return null;
  const idx = ITEM_FLOW.indexOf(status);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 3, marginTop: 6 }}>
      {ITEM_FLOW.map((s, i) => (
        <span key={s} style={{ height: 4, borderRadius: 4, background: i <= idx ? 'var(--accent)' : 'var(--line)' }} />
      ))}
    </div>
  );
}

export default function MyOrders() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => publicApi.orders(), []);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  useRealtime({
    'order.created': () => reload(true),
    'order.updated': (o) => {
      reload(true);
      if (o.status === 'CONFIRMED') toast.success(`Đơn ${o.code} đã được xác nhận`);
      if (o.status === 'REJECTED') toast.error(`Đơn ${o.code} bị từ chối: ${o.rejectReason || ''}`);
    },
    'order_item.updated': (it) => {
      reload(true);
      if (it.status === 'READY') toast.success(`${it.name} đã xong, đang mang ra bàn`);
    },
    'connection.open': () => reload(true),
  });

  const doCancel = async () => {
    setBusy(true);
    try {
      if (confirm.type === 'order') await publicApi.cancelOrder(confirm.id);
      else await publicApi.cancelItem(confirm.id);
      toast.success('Đã hủy');
      reload(true);
      setConfirm(null);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageLoading />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data.length)
    return (
      <div className="cust-body">
        <Empty icon={ReceiptText} title="Bạn chưa gọi món nào">
          <Link to="/menu" className="btn btn-primary">
            Gọi món ngay
          </Link>
        </Empty>
      </div>
    );

  const total = data.filter((o) => !['CANCELLED', 'REJECTED'].includes(o.status)).reduce((a, o) => a + o.total, 0);

  return (
    <div className="cust-body stack">
      <div className="row-between">
        <h2>Đơn trong phiên</h2>
        <span className="small muted">{data.length} đơn</span>
      </div>
      {data.map((o) => (
        <div key={o.id} className="card card-tight stack">
          <div className="row-between">
            <div>
              <div className="bold">{o.code}</div>
              <div className="xs muted">
                Gửi lúc {timeOnly(o.createdAt)} {o.createdBy ? '· nhân viên gọi hộ' : ''}
              </div>
            </div>
            <StatusBadge kind="order" status={o.status} />
          </div>
          {o.status === 'REJECTED' && <div className="small" style={{ color: 'var(--danger)' }}>Lý do: {o.rejectReason}</div>}
          {o.items.map((it) => (
            <div key={it.id} style={{ opacity: it.status === 'CANCELLED' ? 0.5 : 1 }}>
              <div className="row-between">
                <div className="grow">
                  <div className="small bold" style={{ textDecoration: it.status === 'CANCELLED' ? 'line-through' : 'none' }}>
                    {it.quantity} × {it.name}
                  </div>
                  {it.note && <div className="xs muted">Ghi chú: {it.note}</div>}
                </div>
                <StatusBadge kind="item" status={it.status} />
                {it.status === 'PENDING' && o.status === 'PENDING' && (
                  <Button variant="ghost" size="sm" icon={X} aria-label="Hủy món" onClick={() => setConfirm({ type: 'item', id: it.id, name: it.name })} />
                )}
              </div>
              <ItemProgress status={it.status} />
            </div>
          ))}
          <div className="row-between">
            <span className="price">{money(o.total)}</span>
            {o.status === 'PENDING' && (
              <Button size="sm" variant="secondary" onClick={() => setConfirm({ type: 'order', id: o.id, name: o.code })}>
                Hủy đơn
              </Button>
            )}
          </div>
        </div>
      ))}
      <div className="card card-tight row-between">
        <span>Tạm tính cả phiên</span>
        <span className="price" style={{ fontSize: 'var(--fs-xl)' }}>
          {money(total)}
        </span>
      </div>
      <ConfirmDialog
        open={!!confirm}
        danger
        title={confirm?.type === 'order' ? 'Hủy đơn hàng?' : 'Hủy món?'}
        message={`Bạn chắc chắn muốn hủy ${confirm?.name}? Chỉ hủy được khi nhà hàng chưa xác nhận.`}
        confirmText="Hủy"
        loading={busy}
        onConfirm={doCancel}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
