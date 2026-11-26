import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Merge, Split, Wallet, Users, Clock } from 'lucide-react';
import { sessionApi, tableApi } from '../../api';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useForm } from '../../hooks/useForm';
import { rules } from '../../utils/validators';
import { money, timeOnly, minutesSince } from '../../utils/format';
import { Button, Input, Modal, Select, StatusBadge, PageLoading } from '../../components/ui';
import OrderCard from './OrderCard';

function OpenSessionForm({ table, onDone }) {
  const navigate = useNavigate();
  const f = useForm({ customerName: 'Khách lẻ', phone: '', guestCount: 2 }, { customerName: [rules.required()], phone: [rules.phoneVN()], guestCount: [rules.min(1), rules.max(50)] });
  return (
    <form
      className="stack"
      onSubmit={f.submit(async (v) => {
        const s = await sessionApi.open({ tableId: table.id, ...v, guestCount: Number(v.guestCount) });
        onDone?.();
        navigate(`/waiter/order-for/${s.id}`);
      })}
    >
      <p className="muted small">Bàn đang trống. Mở phiên cho khách không dùng điện thoại, sau đó gọi món hộ.</p>
      <Input label="Tên khách" {...f.bind('customerName')} error={f.errors.customerName} />
      <div className="grid-2">
        <Input label="Số điện thoại" {...f.bind('phone')} error={f.errors.phone} />
        <Input label="Số khách" type="number" {...f.bind('guestCount')} error={f.errors.guestCount} />
      </div>
      <Button type="submit" loading={f.submitting} icon={Plus}>
        Mở bàn & gọi món
      </Button>
    </form>
  );
}

export default function TableDetail({ table, tables, onClose, onChanged }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [mode, setMode] = useState(null); // merge | split
  const [target, setTarget] = useState('');
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const sessionId = table?.session?.id;

  const load = () => sessionId && sessionApi.get(sessionId).then(setDetail).catch((e) => toast.error(e));
  useEffect(() => {
    setDetail(null);
    setMode(null);
    setPicked([]);
    setTarget('');
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  if (!table) return null;
  const others = tables.filter((t) => t.id !== table.id && !t.mergedInto);
  const free = others.filter((t) => !t.session);

  const doMerge = async () => {
    if (!target) return toast.error('Chọn bàn đích');
    setBusy(true);
    try {
      await tableApi.merge({ sourceTableId: table.id, targetTableId: Number(target) });
      toast.success('Đã gộp/chuyển bàn');
      onChanged();
      onClose();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };
  const doSplit = async () => {
    if (!target || !picked.length) return toast.error('Chọn bàn đích và ít nhất 1 món');
    setBusy(true);
    try {
      await tableApi.split({ sessionId, targetTableId: Number(target), orderItemIds: picked, guestCount: 1 });
      toast.success('Đã tách bàn');
      onChanged();
      onClose();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  const items = detail?.orders.filter((o) => !['REJECTED', 'CANCELLED'].includes(o.status)).flatMap((o) => o.items.filter((i) => i.status !== 'CANCELLED')) || [];

  return (
    <Modal open={!!table} title={`Bàn ${table.name} · ${table.area}`} onClose={onClose} size="lg">
      {!table.session ? (
        table.mergedInto ? <p>Bàn đã được gộp vào bàn {table.mergedInto}.</p> : <OpenSessionForm table={table} onDone={onChanged} />
      ) : !detail ? (
        <PageLoading />
      ) : (
        <div className="stack">
          <div className="row wrap" style={{ gap: 16 }}>
            <StatusBadge kind="table" status={table.status} />
            <span className="row small">
              <Users size={15} /> {detail.customerName} · {detail.guestCount} khách {detail.phone && `· ${detail.phone}`}
            </span>
            <span className="row small">
              <Clock size={15} /> Vào lúc {timeOnly(detail.openedAt)} ({minutesSince(detail.openedAt)} phút)
            </span>
            {detail.mergedTableNames?.length > 0 && <span className="badge badge-info">Gộp: {detail.mergedTableNames.join(', ')}</span>}
            <span className="grow" />
            <span className="price" style={{ fontSize: 'var(--fs-lg)' }}>
              {money(detail.total)}
            </span>
          </div>
          <div className="row wrap">
            <Button icon={Plus} onClick={() => navigate(`/waiter/order-for/${sessionId}`)}>
              Gọi món hộ
            </Button>
            <Button variant="secondary" icon={Merge} onClick={() => setMode(mode === 'merge' ? null : 'merge')}>
              Gộp / chuyển bàn
            </Button>
            <Button variant="secondary" icon={Split} onClick={() => setMode(mode === 'split' ? null : 'split')}>
              Tách bàn
            </Button>
            {['ADMIN', 'CASHIER'].includes(user.role) && (
              <Button variant="secondary" icon={Wallet} onClick={() => navigate(`/cashier/${sessionId}`)}>
                Thanh toán
              </Button>
            )}
          </div>

          {mode === 'merge' && (
            <div className="card card-tight stack" style={{ background: 'var(--surface-100)' }}>
              <strong>Gộp bàn {table.name} vào bàn khác</strong>
              <p className="small muted">Bàn đích có khách: toàn bộ đơn được gộp vào phiên bàn đích. Bàn đích trống: khách được chuyển sang bàn đó.</p>
              <Select label="Bàn đích" placeholder="-- Chọn bàn --" value={target} onChange={(e) => setTarget(e.target.value)} options={others.map((t) => ({ value: t.id, label: `${t.name} (${t.session ? `có khách: ${t.session.customerName}` : 'trống'})` }))} />
              <Button loading={busy} onClick={doMerge}>
                Xác nhận
              </Button>
            </div>
          )}

          {mode === 'split' && (
            <div className="card card-tight stack" style={{ background: 'var(--surface-100)' }}>
              <strong>Tách món sang bàn trống</strong>
              {items.map((it) => (
                <label key={it.id} className="checkbox small">
                  <input type="checkbox" checked={picked.includes(it.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, it.id] : p.filter((x) => x !== it.id)))} />
                  {it.quantity} × {it.name} – {money(it.price * it.quantity)}
                </label>
              ))}
              <Select label="Bàn đích (trống)" placeholder="-- Chọn bàn --" value={target} onChange={(e) => setTarget(e.target.value)} options={free.map((t) => ({ value: t.id, label: `${t.name} · ${t.area}` }))} />
              <Button loading={busy} onClick={doSplit}>
                Tách {picked.length} món
              </Button>
            </div>
          )}

          <h3>Đơn hàng</h3>
          {detail.orders.length === 0 && <p className="muted">Chưa có đơn.</p>}
          <div className="grid-2">
            {detail.orders.map((o) => (
              <OrderCard key={o.id} order={o} onChanged={() => { load(); onChanged(); }} />
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
