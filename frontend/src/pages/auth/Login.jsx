import { Navigate, useLocation, useNavigate, Link } from 'react-router-dom';
import { UtensilsCrossed, LogIn } from 'lucide-react';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useForm } from '../../hooks/useForm';
import { rules } from '../../utils/validators';
import { ROLE_HOME, canAccess } from '../../constants';
import { config } from '../../config';
import { Button, Input } from '../../components/ui';

const DEMO = [
  ['Quản lý', 'admin', 'Admin@123'],
  ['Phục vụ', 'phucvu1', 'Phucvu@123'],
  ['Bếp', 'bep1', 'Bep@1234'],
  ['Thu ngân', 'thungan1', 'Thungan@123'],
];

export default function Login() {
  const { login, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const f = useForm({ username: '', password: '' }, { username: [rules.required('Vui lòng nhập tên đăng nhập')], password: [rules.required('Vui lòng nhập mật khẩu')] });

  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;

  const onSubmit = f.submit(async (v) => {
    try {
      const u = await login(v.username, v.password);
      toast.success(`Xin chào ${u.fullName}`);
      const from = location.state?.from;
      navigate(from && canAccess(u.role, from) ? from : ROLE_HOME[u.role], { replace: true });
    } catch (e) {
      if (e.status === 422) throw e;
      f.setErrors({ password: e.message });
    }
  });

  return (
    <div className="auth-wrap">
      <div className="auth-art">
        <div className="disc" style={{ width: 420, height: 420, left: -140, bottom: -160, background: 'var(--saffron)' }} />
        <div className="disc" style={{ width: 160, height: 160, right: 80, top: 120, background: 'var(--accent)' }} />
        <Link to="/" className="row bold" style={{ fontSize: 20, color: '#fff', position: 'relative' }}>
          <span className="brand-mark" style={{ background: '#fff', color: 'var(--brand)' }}>
            <UtensilsCrossed size={17} />
          </span>
          SmartMenu
        </Link>
        <div style={{ position: 'relative' }}>
          <h1 style={{ fontSize: 40 }}>Khu vực nhân viên</h1>
          <p style={{ opacity: 0.85, marginTop: 8 }}>Đăng nhập để nhận đơn, điều phối bếp và thanh toán.</p>
        </div>
      </div>
      <div className="auth-form">
        <form className="stack-lg" onSubmit={onSubmit} noValidate>
          <div>
            <h2>Đăng nhập</h2>
            <p className="muted small">Sử dụng tài khoản do quản lý cấp</p>
          </div>
          <Input label="Tên đăng nhập" autoComplete="username" autoFocus {...f.bind('username')} error={f.errors.username} />
          <Input label="Mật khẩu" type="password" autoComplete="current-password" {...f.bind('password')} error={f.errors.password} />
          <Button type="submit" size="lg" block icon={LogIn} loading={f.submitting}>
            Đăng nhập
          </Button>
          {config.useMock && (
            <div className="card card-tight stack small">
              <strong>Tài khoản demo</strong>
              {DEMO.map(([role, u, p]) => (
                <button key={u} type="button" className="row-between btn btn-ghost btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => f.setValues({ username: u, password: p })}>
                  <span>{role}</span>
                  <code>
                    {u} / {p}
                  </code>
                </button>
              ))}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
