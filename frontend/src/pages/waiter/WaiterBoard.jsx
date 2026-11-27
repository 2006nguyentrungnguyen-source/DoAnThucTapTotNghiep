import { useMemo, useState } from 'react';
import { BellRing, CreditCard, ClipboardList, HandPlatter, Check, Users } from 'lucide-react';
import { tableApi, orderApi, requestApi, kitchenApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useRealtime } from '../../hooks/useRealtime';
import { useInterval } from '../../hooks/useInterval';
import { useToast } from '../../store/ToastContext';
import { useStaffNotify } from '../../store/StaffNotifyContext';
import { money, minutesSince, ago, place } from '../../utils/format';
import { TABLE_STATUS, REQUEST_TYPE } from '../../constants';
import { Button, PageHeader, PageLoading, ErrorState, StatCard, Empty, Badge } from '../../components/ui';
import OrderCard from './OrderCard';
import TableDetail from './TableDetail';

export default function WaiterBoard() {
  const toast = useToast();
  const notify = useStaffNotify();
  const tables = useAsync(() => tableApi.list(), []);
  const pending = useAsync(() => orderApi.list({ status: 'PENDING' }), []);
  const reqs = useAsync(() => requestApi.list({ status: 'PENDING' }), []);
  const ready = useAsync(() => kitchenApi.items({ status: 'READY' }), []);
  const [area, setArea] = useState('ALL');
  const [selected, setSelected] = useState(null);
  const [, tick] = useState(0);

  const reloadAll = () => {
    tables.reload(true);
    pending.reload(true);
    reqs.reload(true);
    ready.reload(true);
    notify.refresh();
  };

  useRealtime({
    'order.created': reloadAll,
    'order.updated': reloadAll,
    'order_item.updated': reloadAll,
    'request.created': reloadAll,
    'request.resolved': reloadAll,
    'table.updated': () => tables.reload(true),
    'session.updated': () => tables.reload(true),
    'payment.completed': () => tables.reload(true),
    'connection.open': reloadAll,
  });
  useInterval(() => tick((x) => x + 1), 60000);

  const areas = useMemo(() => ['ALL', ...new Set((tables.data || []).map((t) => t.area))], [tables.data]);
  if (tables.loading) return <PageLoading />;
  if (tables.error) return <ErrorState error={tables.error} onRetry={tables.reload} />;

  const list = tables.data.filter((t) => area === 'ALL' || t.area === area);
  const occupied = tables.data.filter((t) => t.session).length;
  const selectedTable = selected && tables.data.find((t) => t.id === selected);

  const resolve = async (r) => {
    try {
      await requestApi.resolve(r.id);
      toast.success(`Đã xử lý yêu cầu bàn ${r.tableName}`);
      reloadAll();
    } catch (e) {
      toast.error(e);
    }
  };
  const serve = async (it) => {
    try {
      await orderApi.setItemStatus(it.id, 'SERVED');
      reloadAll();
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <>
      <PageHeader title="Sơ đồ bàn" subtitle="Nhận đơn và yêu cầu của khách theo thời gian thực" />
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <StatCard label="Bàn có khách" value={`${occupied}/${tables.data.length}`} icon={Users} />
        <StatCard label="Đơn chờ xác nhận" value={pending.data?.length ?? 0} icon={ClipboardList} />
        <StatCard label="Yêu cầu đang chờ" value={reqs.data?.length ?? 0} icon={BellRing} />
        <StatCard label="Món chờ mang ra" value={ready.data?.length ?? 0} icon={HandPlatter} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(300px, 1fr)', gap: 20 }} className="waiter-grid">
        <div className="stack">
          <div className="row-between wrap">
            <div className="chips">
              {areas.map((a) => (
                <button key={a} className={`chip ${area === a ? 'active' : ''}`} onClick={() => setArea(a)}>
                  {a === 'ALL' ? 'Tất cả khu vực' : a}
                </button>
              ))}
            </div>
            <div className="row wrap small">
              {Object.entries(TABLE_STATUS).map(([k, v]) => (
                <Badge key={k} tone={v.tone}>
                  {v.label}
                </Badge>
              ))}
            </div>
          </div>
          <div className="table-map">
            {list.map((t) => {
              const css = t.mergedInto ? 'occupied' : TABLE_STATUS[t.status]?.css;
              return (
                <button key={t.id} className={`table-tile ${css} ${selected === t.id ? 'selected' : ''}`} onClick={() => setSelected(t.id)}>
                  {(t.pendingRequests > 0 || t.session?.pendingOrders > 0) && <span className="dot-count">{t.pendingRequests + (t.session?.pendingOrders || 0)}</span>}
                  <div className="row-between">
                    <span className="tname">{t.name}</span>
                    <span className="xs muted">{t.seats} chỗ</span>
                  </div>
                  {t.mergedInto ? (
                    <span className="xs">Gộp vào {t.mergedInto}</span>
                  ) : t.session ? (
                    <div className="xs">
                      <div className="bold" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.session.customerName}</div>
                      <div>
                        {t.session.guestCount} khách · {minutesSince(t.session.openedAt)}′
                      </div>
                      <div className="price">{money(t.session.total)}</div>
                    </div>
                  ) : (
                    <span className="xs muted">{TABLE_STATUS[t.status]?.label}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="stack">
          <div className="card card-tight">
            <div className="card-header">
              <h3>Yêu cầu của khách</h3>
              <Badge tone="danger">{reqs.data?.length || 0}</Badge>
            </div>
            {!reqs.data?.length ? (
              <p className="small muted">Không có yêu cầu nào.</p>
            ) : (
              <div className="stack">
                {reqs.data.map((r) => (
                  <div key={r.id} className="row-between">
                    <div className="row">
                      {r.type === 'PAYMENT' ? <CreditCard size={18} color="var(--saffron)" /> : <BellRing size={18} color="var(--brand)" />}
                      <div>
                        <div className="small bold">
                          Bàn {r.tableName} · {REQUEST_TYPE[r.type]}
                        </div>
                        <div className="xs muted">
                          {ago(r.createdAt)} {r.note && `· "${r.note}"`}
                        </div>
                      </div>
                    </div>
                    <Button size="sm" variant="secondary" icon={Check} onClick={() => resolve(r)}>
                      Xong
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card card-tight">
            <div className="card-header">
              <h3>Món đã xong – mang ra</h3>
              <Badge tone="success">{ready.data?.length || 0}</Badge>
            </div>
            {!ready.data?.length ? (
              <p className="small muted">Chưa có món nào chờ mang ra.</p>
            ) : (
              <div className="stack">
                {ready.data.map((it) => (
                  <div key={it.id} className="row-between small">
                    <span>
                      <b>{place(it.tableName, it.orderType)}</b> · {it.quantity} × {it.name}
                    </span>
                    <Button size="sm" variant="success" icon={HandPlatter} onClick={() => serve(it)}>
                      Đã mang
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <h3>Đơn chờ xác nhận</h3>
          {!pending.data?.length ? <Empty title="Không có đơn chờ" /> : pending.data.map((o) => <OrderCard key={o.id} order={o} compact onChanged={reloadAll} />)}
        </div>
      </div>

      <TableDetail table={selectedTable} tables={tables.data} onClose={() => setSelected(null)} onChanged={reloadAll} />
      <style>{`@media (max-width: 1100px) { .waiter-grid { grid-template-columns: 1fr !important; } }`}</style>
    </>
  );
}
