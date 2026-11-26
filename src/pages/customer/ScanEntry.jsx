import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { UtensilsCrossed, Users } from 'lucide-react';
import { publicApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useForm } from '../../hooks/useForm';
import { rules } from '../../utils/validators';
import { useGuest } from '../../store/GuestContext';
import { Button, Input, PageLoading, ErrorState } from '../../components/ui';

export default function ScanEntry() {
  const { qrToken } = useParams();
  const navigate = useNavigate();
  const { guest, start } = useGuest();
  const { data, loading, error, reload } = useAsync(() => publicApi.table(qrToken), [qrToken]);

  const saved = JSON.parse(localStorage.getItem('sm_guest_profile') || '{}');
  const f = useForm(
    { customerName: saved.customerName || '', phone: saved.phone || '', guestCount: 2 },
    {
      customerName: [rules.required('Vui lòng nhập họ tên'), rules.minLen(2), rules.maxLen(100)],
      phone: [rules.required('Vui lòng nhập số điện thoại'), rules.phoneVN()],
      guestCount: [rules.required(), rules.integer(), rules.min(1), rules.max(50)],
    },
  );

  // Đã có phiên cho đúng bàn này trong tab => vào thẳng menu
  useEffect(() => {
    if (data && guest?.session?.tableId === data.table.id && guest.session.status !== 'CLOSED') navigate('/menu', { replace: true });
  }, [data, guest, navigate]);

  if (loading) return <PageLoading />;
  if (error)
    return (
      <div className="cust">
        <ErrorState error={error} onRetry={reload} />
      </div>
    );

  return (
    <div className="cust">
      <div className="cust-body stack-lg" style={{ paddingTop: 40 }}>
        <div className="stack center" style={{ alignItems: 'center' }}>
          <span className="brand-mark" style={{ width: 56, height: 56, borderRadius: 16 }}>
            <UtensilsCrossed size={28} />
          </span>
          <div className="muted small">{data.restaurantName}</div>
          <h1>Bàn {data.table.name}</h1>
          <div className="row muted small">
            <Users size={15} /> {data.table.area} · {data.table.seats} chỗ
          </div>
          {data.hasActiveSession && <p className="small" style={{ color: 'var(--accent)' }}>Bàn đang có phiên ăn – bạn sẽ tham gia cùng bàn.</p>}
        </div>
        <form
          className="card stack"
          noValidate
          onSubmit={f.submit(async (v) => {
            const res = await publicApi.openSession({ qrToken, customerName: v.customerName.trim(), phone: v.phone.replace(/\s/g, ''), guestCount: Number(v.guestCount) });
            localStorage.setItem('sm_guest_profile', JSON.stringify({ customerName: v.customerName, phone: v.phone }));
            start(res);
            navigate('/menu', { replace: true });
          })}
        >
          <Input label="Họ và tên" required autoComplete="name" placeholder="Nguyễn Văn A" {...f.bind('customerName')} error={f.errors.customerName} />
          <Input label="Số điện thoại" required type="tel" inputMode="tel" autoComplete="tel" placeholder="0912345678" {...f.bind('phone')} error={f.errors.phone} hint="Dùng để tích điểm và tra cứu lịch sử gọi món" />
          <Input label="Số khách" type="number" min={1} max={50} inputMode="numeric" {...f.bind('guestCount')} error={f.errors.guestCount} />
          <Button type="submit" size="lg" block loading={f.submitting}>
            Xem thực đơn
          </Button>
        </form>
      </div>
    </div>
  );
}
