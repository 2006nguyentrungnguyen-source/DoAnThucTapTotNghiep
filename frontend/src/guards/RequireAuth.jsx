import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { PageLoading } from '../components/ui';

/** Route guard: chưa đăng nhập => /login; sai vai trò => /403 */
export default function RequireAuth({ roles }) {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (checking) return <PageLoading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/403" replace />;
  return <Outlet />;
}
