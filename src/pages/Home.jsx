import { Link, Navigate } from 'react-router-dom';
import { QrCode, LogIn, UtensilsCrossed, RotateCcw } from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import { ROLE_HOME } from '../constants';
import { config } from '../config';
import { Button } from '../components/ui';

export default function Home() {
  const { user } = useAuth();
  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;
  const reset = async () => {
    const { resetMockDb } = await import('../mock/db.js');
    resetMockDb();
    localStorage.removeItem('sm_auth');
    sessionStorage.clear();
    window.location.reload();
  };
  return (
    <div className="auth-wrap">
      <div className="auth-art">
        <div className="disc" style={{ width: 380, height: 380, right: -120, top: -80, background: 'var(--saffron)', opacity: 0.9 }} />
        <div className="disc" style={{ width: 220, height: 220, right: 120, top: 220, border: '18px solid rgba(255,255,255,.35)' }} />
        <div className="row bold" style={{ fontSize: 20, position: 'relative' }}>
          <span className="brand-mark" style={{ background: '#fff', color: 'var(--brand)' }}>
            <UtensilsCrossed size={17} />
          </span>
          SmartMenu
        </div>
        <div style={{ position: 'relative' }}>
          <h1 style={{ fontSize: 44, lineHeight: 1.05 }}>Menu điện tử &amp; gọi món thông minh</h1>
          <p style={{ opacity: 0.85, marginTop: 12, maxWidth: 420 }}>Khách quét QR tại bàn để xem thực đơn, gọi món và theo dõi món theo thời gian thực. Nhân viên, bếp và thu ngân phối hợp trên cùng một hệ thống.</p>
        </div>
      </div>
      <div className="auth-form">
        <div className="stack-lg" style={{ width: '100%', maxWidth: 380 }}>
          <h2>Bạn là?</h2>
          <Link to="/scan" className="card row" style={{ color: 'inherit', textDecoration: 'none' }}>
            <QrCode size={32} color="var(--brand)" />
            <div>
              <div className="bold">Khách hàng</div>
              <div className="small muted">Quét mã QR tại bàn để gọi món</div>
            </div>
          </Link>
          <Link to="/login" className="card row" style={{ color: 'inherit', textDecoration: 'none' }}>
            <LogIn size={32} color="var(--accent)" />
            <div>
              <div className="bold">Nhân viên nhà hàng</div>
              <div className="small muted">Quản lý · Phục vụ · Bếp · Thu ngân</div>
            </div>
          </Link>
          {config.useMock && (
            <div className="card card-tight stack small">
              <strong>Chế độ demo (mock API)</strong>
              <span className="muted">Dữ liệu lưu trong trình duyệt. Mở nhiều tab (khách + phục vụ + bếp + thu ngân) để thấy cập nhật thời gian thực.</span>
              <Button size="sm" variant="secondary" icon={RotateCcw} onClick={reset}>
                Khôi phục dữ liệu demo
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
