import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BookOpen, ShoppingBag, ReceiptText, BellRing, HandPlatter, CreditCard, Star } from 'lucide-react';
import { useGuest } from '../store/GuestContext';
import { useToast } from '../store/ToastContext';
import { publicApi } from '../api';
import { Button, Modal, Textarea, Select } from '../components/ui';
import ConnectionBanner from '../components/ConnectionBanner';

export default function CustomerLayout() {
  const { session, totals, ended, leave } = useGuest();
  const toast = useToast();
  const navigate = useNavigate();
  const [sheet, setSheet] = useState(false);
  const [note, setNote] = useState('');
  const [method, setMethod] = useState('VIETQR');
  const [sending, setSending] = useState('');

  const send = async (type) => {
    setSending(type);
    try {
      await publicApi.request({ type, note, paymentMethod: type === 'PAYMENT' ? method : undefined });
      toast.success(type === 'PAYMENT' ? 'Đã gửi yêu cầu thanh toán. Nhân viên sẽ mang hóa đơn đến.' : 'Đã gọi nhân viên, vui lòng chờ trong giây lát.');
      setSheet(false);
      setNote('');
    } catch (e) {
      toast.error(e);
    } finally {
      setSending('');
    }
  };

  if (ended) {
    return (
      <div className="cust">
        <div className="cust-body stack-lg center" style={{ paddingTop: 80 }}>
          <h2>Cảm ơn quý khách!</h2>
          <p className="muted">Phiên ăn tại bàn đã kết thúc. Hẹn gặp lại bạn lần sau.</p>
          <Button icon={Star} onClick={() => navigate('/review')}>Đánh giá trải nghiệm</Button>
          <Button variant="ghost" onClick={() => { leave(); navigate('/scan'); }}>Thoát</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="cust">
      <header className="cust-head row-between">
        <div>
          <div className="xs muted">Bàn {session?.table?.name || session?.tableName} · {session?.table?.area}</div>
          <div className="bold">Xin chào, {session?.customerName}</div>
        </div>
        <Button size="sm" variant="secondary" icon={BellRing} onClick={() => setSheet(true)}>
          Gọi phục vụ
        </Button>
      </header>
      <ConnectionBanner />
      <Outlet />
      <nav className="bottom-nav">
        <NavLink to="/menu">
          <BookOpen size={22} />
          Thực đơn
        </NavLink>
        <NavLink to="/cart">
          <span className="icon-wrap">
            <ShoppingBag size={22} />
            {totals.count > 0 && <span className="dot-count">{totals.count}</span>}
          </span>
          Giỏ hàng
        </NavLink>
        <NavLink to="/orders">
          <ReceiptText size={22} />
          Đơn của tôi
        </NavLink>
        <button type="button" onClick={() => setSheet(true)}>
          <HandPlatter size={22} />
          Tiện ích
        </button>
      </nav>

      <Modal open={sheet} title="Bạn cần hỗ trợ gì?" onClose={() => setSheet(false)}>
        <div className="stack">
          <Textarea label="Lời nhắn (không bắt buộc)" placeholder="VD: Cho thêm chén, khăn giấy..." maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
          <Button size="lg" block icon={BellRing} loading={sending === 'CALL_STAFF'} onClick={() => send('CALL_STAFF')}>
            Gọi nhân viên
          </Button>
          <div className="divider" />
          <Select
            label="Hình thức thanh toán mong muốn"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            options={[
              { value: 'VIETQR', label: 'Chuyển khoản qua mã QR' },
              { value: 'CASH', label: 'Tiền mặt' },
            ]}
          />
          <Button size="lg" block variant="success" icon={CreditCard} loading={sending === 'PAYMENT'} onClick={() => send('PAYMENT')}>
            Yêu cầu thanh toán
          </Button>
          <Button variant="ghost" block icon={Star} onClick={() => { setSheet(false); navigate('/review'); }}>
            Gửi đánh giá
          </Button>
        </div>
      </Modal>
    </div>
  );
}
