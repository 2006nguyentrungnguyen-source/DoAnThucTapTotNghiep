import { useState } from 'react';
import { Flame, CheckCheck, Undo2, Ban, Maximize2, Timer } from 'lucide-react';
import { kitchenApi, orderApi, menuApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useRealtime } from '../../hooks/useRealtime';
import { useInterval } from '../../hooks/useInterval';
import { useToast } from '../../store/ToastContext';
import { minutesSince, timeOnly, place } from '../../utils/format';
import { Button, ConfirmDialog, PageHeader, PageLoading, ErrorState } from '../../components/ui';

const COLS = [
  { status: 'QUEUED', title: 'Chờ làm', next: 'COOKING', nextLabel: 'Bắt đầu nấu', icon: Flame },
  { status: 'COOKING', title: 'Đang nấu', next: 'READY', nextLabel: 'Xong', icon: CheckCheck, back: 'QUEUED' },
  { status: 'READY', title: 'Chờ mang ra', back: 'COOKING' },
];
const LATE_MIN = 15;

export default function KitchenBoard() {
  const toast = useToast();
  const { data, loading, error, reload, setData } = useAsync(() => kitchenApi.items(), []);
  const [soldOut, setSoldOut] = useState(null);
  const [, tick] = useState(0);
  useInterval(() => tick((x) => x + 1), 30000);
  useRealtime({ 'order.created': () => reload(true), 'order.updated': () => reload(true), 'order_item.updated': () => reload(true), 'connection.open': () => reload(true) });

  if (loading) return <PageLoading />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const move = async (it, status) => {
    setData((d) => d.map((x) => (x.id === it.id ? { ...x, status } : x)));
    try {
      await orderApi.setItemStatus(it.id, status);
    } catch (e) {
      toast.error(e);
      reload(true);
    }
  };

  const markSoldOut = async () => {
    try {
      await menuApi.setAvailability(soldOut.menuItemId, false);
      toast.success(`Đã báo hết: ${soldOut.name}. Thực đơn của khách cập nhật ngay.`);
      setSoldOut(null);
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <>
      <PageHeader
        title="Màn hình bếp"
        subtitle="Món được sắp theo thời gian xác nhận, quá 15 phút được đánh dấu đỏ"
        actions={
          <Button variant="secondary" icon={Maximize2} onClick={() => document.documentElement.requestFullscreen?.()}>
            Toàn màn hình
          </Button>
        }
      />
      <div className="kds">
        {COLS.map((col) => {
          const items = data.filter((x) => x.status === col.status);
          return (
            <div key={col.status} className="kds-col">
              <h3>
                {col.title} <span className="badge">{items.length}</span>
              </h3>
              {items.length === 0 && <p className="small muted" style={{ padding: 8 }}>Trống</p>}
              {items.map((it) => {
                const mins = minutesSince(it.orderedAt);
                const late = col.status !== 'READY' && mins >= LATE_MIN;
                return (
                  <div key={it.id} className={`kds-card ${late ? 'late' : ''}`}>
                    <div className="row-between">
                      <span className="bold" style={{ fontSize: 'var(--fs-lg)' }}>
                        {place(it.tableName, it.orderType)}
                      </span>
                      <span className="row xs" style={{ color: late ? 'var(--danger)' : 'var(--ink-muted)', fontWeight: 700 }}>
                        <Timer size={14} /> {mins}′ · {timeOnly(it.orderedAt)}
                      </span>
                    </div>
                    <div style={{ fontSize: 'var(--fs-lg)', fontWeight: 700, margin: '6px 0' }}>
                      {it.quantity} × {it.name}
                    </div>
                    {it.note && (
                      <div className="small" style={{ background: 'var(--saffron-tint)', padding: '4px 8px', borderRadius: 6, marginBottom: 6 }}>
                        Ghi chú: {it.note}
                      </div>
                    )}
                    {it.orderNote && <div className="xs muted">Đơn: {it.orderNote}</div>}
                    <div className="row" style={{ marginTop: 8 }}>
                      {col.back && <Button size="sm" variant="ghost" icon={Undo2} title="Lùi trạng thái" onClick={() => move(it, col.back)} />}
                      {col.status === 'QUEUED' && <Button size="sm" variant="ghost" icon={Ban} title="Báo hết món" onClick={() => setSoldOut(it)} />}
                      <span className="grow" />
                      {col.next && (
                        <Button size="sm" variant={col.next === 'READY' ? 'success' : 'primary'} icon={col.icon} onClick={() => move(it, col.next)}>
                          {col.nextLabel}
                        </Button>
                      )}
                      {col.status === 'READY' && <span className="xs muted">Chờ phục vụ mang ra</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <ConfirmDialog
        open={!!soldOut}
        danger
        title="Báo hết món"
        message={`Ngừng bán "${soldOut?.name}"? Khách sẽ không gọi được món này nữa. Phục vụ cần hủy món trong các đơn đang chờ và báo khách.`}
        confirmText="Báo hết"
        onConfirm={markSoldOut}
        onClose={() => setSoldOut(null)}
      />
    </>
  );
}
