import { BellRing, CreditCard, Check } from 'lucide-react';
import { requestApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useRealtime } from '../../hooks/useRealtime';
import { useToast } from '../../store/ToastContext';
import { ago, timeOnly } from '../../utils/format';
import { REQUEST_TYPE, PAYMENT_METHOD } from '../../constants';
import { Button, PageHeader, PageLoading, Badge, Empty } from '../../components/ui';

export default function WaiterRequests() {
  const toast = useToast();
  const { data, loading, reload } = useAsync(() => requestApi.list(), []);
  useRealtime({ 'request.created': () => reload(true), 'request.resolved': () => reload(true) });

  if (loading) return <PageLoading />;
  const resolve = async (r) => {
    try {
      await requestApi.resolve(r.id);
      toast.success('Đã xử lý');
      reload(true);
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <>
      <PageHeader title="Yêu cầu của khách" subtitle="Gọi nhân viên và yêu cầu thanh toán từ các bàn" />
      {!data.length ? (
        <Empty title="Chưa có yêu cầu" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Bàn</th>
                <th>Loại</th>
                <th>Lời nhắn</th>
                <th>Thời gian</th>
                <th>Trạng thái</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id}>
                  <td className="bold">{r.tableName}</td>
                  <td>
                    <span className="row">
                      {r.type === 'PAYMENT' ? <CreditCard size={16} /> : <BellRing size={16} />} {REQUEST_TYPE[r.type]}
                      {r.paymentMethod && <span className="muted">({PAYMENT_METHOD[r.paymentMethod]})</span>}
                    </span>
                  </td>
                  <td>{r.note || '—'}</td>
                  <td>{ago(r.createdAt)}</td>
                  <td>{r.status === 'PENDING' ? <Badge tone="warning">Đang chờ</Badge> : <Badge tone="success">Xong lúc {timeOnly(r.resolvedAt)}</Badge>}</td>
                  <td className="right">
                    {r.status === 'PENDING' && (
                      <Button size="sm" icon={Check} onClick={() => resolve(r)}>
                        Đã xử lý
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
