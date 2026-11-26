import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, TrendingUp, LayoutGrid, ChefHat, Wallet, FolderTree, UtensilsCrossed, QrCode, TicketPercent,
  Users, Star, ScrollText, UserCog, ClipboardList, BellRing, Ban, Receipt, Menu as MenuIcon, LogOut, Moon, Sun, Volume2, VolumeX, ShoppingBag, Landmark, KeyRound,
} from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import { useTheme } from '../store/ThemeContext';
import { StaffNotifyProvider, useStaffNotify } from '../store/StaffNotifyContext';
import { ROLE_LABEL } from '../constants';
import { initials } from '../utils/format';
import { Button } from '../components/ui';
import ConnectionBanner from '../components/ConnectionBanner';
import ConnectionDot from '../components/ConnectionDot';

const NAV = [
  { section: 'Tổng quan', roles: ['ADMIN'], items: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/forecast', label: 'Dự báo', icon: TrendingUp },
  ] },
  { section: 'Phục vụ', roles: ['ADMIN', 'WAITER'], items: [
    { to: '/waiter', label: 'Sơ đồ bàn', icon: LayoutGrid, end: true },
    { to: '/waiter/orders', label: 'Đơn hàng', icon: ClipboardList, badge: 'pendingOrders' },
    { to: '/waiter/requests', label: 'Yêu cầu của khách', icon: BellRing, badge: 'pendingRequests' },
  ] },
  { section: 'Bếp', roles: ['ADMIN', 'KITCHEN'], items: [
    { to: '/kitchen', label: 'Màn hình bếp', icon: ChefHat, end: true },
    { to: '/kitchen/availability', label: 'Báo hết món', icon: Ban },
  ] },
  { section: 'Thu ngân', roles: ['ADMIN', 'CASHIER'], items: [
    { to: '/cashier', label: 'Thanh toán tại bàn', icon: Wallet, end: true },
    { to: '/cashier/takeaway', label: 'Đơn mang về', icon: ShoppingBag },
    { to: '/cashier/history', label: 'Lịch sử hóa đơn', icon: Receipt },
  ] },
  { section: 'Dữ liệu nền', roles: ['ADMIN'], items: [
    { to: '/admin/categories', label: 'Danh mục', icon: FolderTree },
    { to: '/admin/menu', label: 'Món ăn', icon: UtensilsCrossed },
    { to: '/admin/tables', label: 'Bàn & mã QR', icon: QrCode },
    { to: '/admin/promotions', label: 'Khuyến mãi', icon: TicketPercent },
  ] },
  { section: 'Khách hàng', roles: ['ADMIN'], items: [
    { to: '/admin/customers', label: 'Khách hàng', icon: Users },
    { to: '/admin/reviews', label: 'Đánh giá', icon: Star },
  ] },
  { section: 'Hệ thống', roles: ['ADMIN'], items: [
    { to: '/admin/staff', label: 'Nhân viên', icon: UserCog },
    { to: '/admin/logs', label: 'Nhật ký hoạt động', icon: ScrollText },
    { to: '/admin/settings', label: 'Cài đặt thanh toán', icon: Landmark },
  ] },
];

function Shell() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const notify = useStaffNotify();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const sections = NAV.filter((s) => s.roles.includes(user.role));

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-mark">
            <UtensilsCrossed size={17} />
          </span>
          SmartMenu
        </div>
        <nav className="nav" onClick={() => setOpen(false)}>
          {sections.map((s) => (
            <div key={s.section}>
              <div className="nav-section">{s.section}</div>
              {s.items.map((it) => (
                <NavLink key={it.to} to={it.to} end={it.end}>
                  <it.icon size={18} />
                  {it.label}
                  {it.badge && notify[it.badge] > 0 && <span className="nav-badge">{notify[it.badge]}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot row">
          <span className="avatar">{initials(user.fullName)}</span>
          <NavLink to="/profile" className="grow" style={{ color: 'inherit', textDecoration: 'none', minWidth: 0 }} title="Tài khoản của tôi">
            <div className="small bold" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.fullName}</div>
            <div className="xs muted">{ROLE_LABEL[user.role]}</div>
          </NavLink>
          <Button variant="ghost" icon={KeyRound} title="Đổi mật khẩu" onClick={() => navigate('/profile')} />
          <Button
            variant="ghost"
            icon={LogOut}
            title="Đăng xuất"
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
          />
        </div>
      </aside>
      {open && <div className="modal-backdrop" style={{ zIndex: 40 }} onClick={() => setOpen(false)} />}
      <div className="main">
        <header className="topbar">
          <Button variant="ghost" icon={MenuIcon} className="menu-toggle" onClick={() => setOpen(true)} aria-label="Mở menu" />
          <div className="grow" />
          <ConnectionDot />
          <Button variant="ghost" icon={notify.muted ? VolumeX : Volume2} onClick={notify.toggleMute} title={notify.muted ? 'Bật âm thanh' : 'Tắt âm thanh'} />
          <Button variant="ghost" icon={theme === 'light' ? Moon : Sun} onClick={toggle} title="Đổi giao diện sáng/tối" />
        </header>
        <ConnectionBanner />
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function StaffLayout() {
  return (
    <StaffNotifyProvider>
      <Shell />
    </StaffNotifyProvider>
  );
}
