import { Link } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { useAuth } from '../../store/AuthContext';
import { ROLE_HOME, ROLE_LABEL } from '../../constants';

export default function Forbidden() {
  const { user } = useAuth();
  return (
    <div className="empty" style={{ minHeight: '100vh', justifyContent: 'center' }}>
      <ShieldX size={56} color="var(--danger)" />
      <h1>403 – Không có quyền truy cập</h1>
      <p>{user ? `Tài khoản ${ROLE_LABEL[user.role]} không được phép mở trang này.` : 'Vui lòng đăng nhập.'}</p>
      <Link className="btn btn-primary" to={user ? ROLE_HOME[user.role] : '/login'}>
        Về trang của tôi
      </Link>
    </div>
  );
}
