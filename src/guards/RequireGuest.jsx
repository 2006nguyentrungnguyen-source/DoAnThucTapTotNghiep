import { Navigate, Outlet } from 'react-router-dom';
import { useGuest } from '../store/GuestContext';

/** Khách chỉ vào được menu khi đã mở phiên ăn qua mã QR */
export default function RequireGuest() {
  const { guest } = useGuest();
  if (!guest?.sessionToken) return <Navigate to="/scan" replace />;
  return <Outlet />;
}
