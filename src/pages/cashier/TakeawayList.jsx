import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PackagePlus, HandPlatter, Wallet, X } from 'lucide-react';
import { takeawayApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useRealtime } from '../../hooks/useRealtime';
import { useToast } from '../../store/ToastContext';
import { money, timeOnly, isoDate } from '../../utils/format';
import { TAKEAWAY_STAGE } from '../../constants';
import { Badge, Button, ConfirmDialog, Empty, PageHeader, PageLoading, Tabs, Input, Textarea } from '../../components/ui';

const TABS = [
  { value: 'ACTIVE', label: 'Đang xử lý' },
  { value: 'READY', label: 'Sẵn sàng giao' },
  { value: 'ALL', label: 'Tất cả trong ngày' },
];

export default function TakeawayList() {
  const navigate = useNavigate();
  const toast = useToast();
  const [date, setDate] = useState(isoDate());
  const [tab, setTab] = useState('ACTIVE');
  const { data, loading, reload } = useAsync(() => takeawayApi.list({ date }), [date]);
  const [cancel, setCancel] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(null);
  useRealtime({ 'order.updated': () => reload(true), 'order_item.updated': () => reload(true), 'session.updated': () => reload(true), 'payment.completed': () => reload(true) });

  if (loading) return <PageLoading />;
  const list = data.filter((t) => (tab === 'ALL' ? true : tab === 'READY' ? t.stage === 'READY' : ['AWAITING_PAYMENT', 'PREPARING', 'READY'].includes(t.stage)));
  const readyCount = data.filter((t) => t.stage === 'READY').length;

  const deliver = async (t) => {
    setBusy(t.id);
    try {
      await takeawayApi.deliver(t.id);
      toast.success(`Đã giao đơn ${t.pickupCode}`);
      reload(true);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Đơn mang về"
        subtitle="Thu tiền trước, bếp làm xong thì giao cho khách theo mã nhận món"
        actions={
          <>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <Button icon={PackagePlus} onClick={() => navigate('/cashier/takeaway/new')}>
              Tạo đơn mang về
            </Button>
          </>
        }
      />
      <Tabs tabs={TABS.map((t) => ({ ...t, count: t.value === 'READY' ? readyCount : 0 }))} value={tab} onChange={setTab} />
      <div style={{ marginTop: 16 }}>
        {!list.length ? (
          <Empty title="Không có đơn mang về" />
        ) : (
          <div className="grid-3">
            {list.map((t) => {
              const st = TAKEAWAY_STAGE[t.stage];
              return (
                <div key={t.id} className="card card-tight stack" style={{ borderColor: t.stage === 'READY' ? 'var(--accent)' : undefined, borderWidth: t.stage === 'READY' ? 2 : 1 }}>
                  <div className="row-between">
                    <span style={{ fontSize: 'var(--fs-2xl)', fontWeight: 800, color: 'var(--brand)' }}>{t.pickupCode}</span>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                  <div className="small muted">
                    {t.customerName}
                    {t.phone ? ` · ${t.phone}` : ''} · tạo lúc {timeOnly(t.openedAt)}
                  </div>
                  <div className="small">{t.order?.items.filter((i) => i.status !== 'CANCELLED').map((i) => `${i.quantity}× ${i.name}`).join(', ')}</div>
                  {t.stage === 'PREPARING' && (
                    <div className="stack" style={{ gap: 4 }}>
                      <div className="xs muted">
                        Bếp xong {t.readyCount}/{t.itemCount} món
                      </div>
                      <div style={{ height: 6, borderRadius: 6, background: 'var(--line)' }}>
                        <div style={{ height: 6, borderRadius: 6, width: `${(t.readyCount / Math.max(1, t.itemCount)) * 100}%`, background: 'var(--accent)' }} />
                      </div>
                    </div>
                  )}
                  {t.cancelReason && <div className="xs" style={{ color: 'var(--danger)' }}>Lý do hủy: {t.cancelReason}</div>}
                  <div className="row-between">
                    <span className="price">{money(t.total)}</span>
                    <div className="row">
                      {t.stage === 'AWAITING_PAYMENT' && (
                        <>
                          <Button size="sm" variant="ghost" icon={X} title="Hủy đơn" onClick={() => { setCancel(t); setReason(''); }} />
                          <Button size="sm" icon={Wallet} onClick={() => navigate(`/cashier/takeaway/${t.id}`)}>
                            Thu tiền
                          </Button>
                        </>
                      )}
                      {t.stage === 'READY' && (
                        <Button size="sm" variant="success" icon={HandPlatter} loading={busy === t.id} onClick={() => deliver(t)}>
                          Giao cho khách
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={!!cancel}
        danger
        title={`Hủy đơn ${cancel?.pickupCode}?`}
        message="Đơn chưa thu tiền sẽ bị hủy và không chuyển xuống bếp."
        confirmText="Hủy đơn"
        onClose={() => setCancel(null)}
        onConfirm={async () => {
          try {
            await takeawayApi.cancel(cancel.id, reason || 'Khách không lấy nữa');
            toast.success('Đã hủy đơn');
            reload(true);
          } catch (e) {
            toast.error(e);
          }
          setCancel(null);
        }}
      >
        <Textarea label="Lý do" placeholder="Khách không lấy nữa" value={reason} onChange={(e) => setReason(e.target.value)} />
      </ConfirmDialog>
    </>
  );
}
