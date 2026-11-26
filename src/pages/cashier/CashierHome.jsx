import { useNavigate } from 'react-router-dom';
import { Wallet, CreditCard } from 'lucide-react';
import { sessionApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useRealtime } from '../../hooks/useRealtime';
import { money, minutesSince } from '../../utils/format';
import { Button, Empty, PageHeader, PageLoading, Badge } from '../../components/ui';

export default function CashierHome() {
  const navigate = useNavigate();
  const { data, loading, reload } = useAsync(() => sessionApi.list({ status: 'OPEN' }), []);
  useRealtime({ 'request.created': () => reload(true), 'session.updated': () => reload(true), 'order.updated': () => reload(true), 'order.created': () => reload(true), 'payment.completed': () => reload(true) });
  if (loading) return <PageLoading />;
  const sorted = [...data].sort((a, b) => (b.status === 'PAYMENT_REQUESTED') - (a.status === 'PAYMENT_REQUESTED'));
  return (
    <>
      <PageHeader title="Thanh toán" subtitle="Các bàn đang phục vụ – bàn yêu cầu thanh toán hiển thị đầu tiên" />
      {!sorted.length ? (
        <Empty icon={Wallet} title="Không có bàn nào đang phục vụ" />
      ) : (
        <div className="grid-3">
          {sorted.map((s) => (
            <div key={s.id} className="card card-tight stack" style={{ borderColor: s.status === 'PAYMENT_REQUESTED' ? 'var(--saffron)' : undefined, borderWidth: s.status === 'PAYMENT_REQUESTED' ? 2 : 1 }}>
              <div className="row-between">
                <h3>Bàn {s.tableName}</h3>
                {s.status === 'PAYMENT_REQUESTED' ? (
                  <Badge tone="warning">
                    <CreditCard size={12} /> Yêu cầu thanh toán
                  </Badge>
                ) : (
                  <Badge tone="brand">Đang phục vụ</Badge>
                )}
              </div>
              <div className="small muted">
                {s.customerName} · {s.guestCount} khách · {minutesSince(s.openedAt)} phút
                {s.mergedTableNames?.length ? ` · gộp ${s.mergedTableNames.join(', ')}` : ''}
              </div>
              <div className="row-between">
                <span className="price" style={{ fontSize: 'var(--fs-xl)' }}>
                  {money(s.total)}
                </span>
                <Button icon={Wallet} onClick={() => navigate(`/cashier/${s.id}`)}>
                  Tính tiền
                </Button>
              </div>
              {s.pendingOrders > 0 && <span className="xs" style={{ color: 'var(--danger)' }}>{s.pendingOrders} đơn chưa xác nhận</span>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
