import { useState } from 'react';
import { orderApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useRealtime } from '../../hooks/useRealtime';
import { PageHeader, PageLoading, ErrorState, Empty, Tabs } from '../../components/ui';
import OrderCard from './OrderCard';

const TABS = [
  { value: 'PENDING', label: 'Chờ xác nhận' },
  { value: 'CONFIRMED', label: 'Đang phục vụ' },
  { value: 'TODAY', label: 'Tất cả hôm nay' },
];

export default function WaiterOrders() {
  const [tab, setTab] = useState('PENDING');
  const { data, loading, error, reload } = useAsync(() => orderApi.list(tab === 'TODAY' ? { today: true } : { status: tab }), [tab]);
  const pendingCount = useAsync(() => orderApi.list({ status: 'PENDING' }), []);
  const refresh = () => {
    reload(true);
    pendingCount.reload(true);
  };
  useRealtime({ 'order.created': refresh, 'order.updated': refresh, 'order_item.updated': refresh });

  return (
    <>
      <PageHeader title="Đơn hàng" subtitle="Xác nhận hoặc từ chối đơn, hủy món, đánh dấu đã phục vụ" />
      <Tabs tabs={TABS.map((t) => ({ ...t, count: t.value === 'PENDING' ? pendingCount.data?.length : 0 }))} value={tab} onChange={setTab} />
      <div style={{ marginTop: 16 }}>
        {loading ? (
          <PageLoading />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data.length ? (
          <Empty title="Không có đơn nào" />
        ) : (
          <div className="grid-3">
            {data.map((o) => (
              <OrderCard key={o.id} order={o} onChanged={refresh} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
