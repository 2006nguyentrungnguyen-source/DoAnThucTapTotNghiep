import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { PageLoading } from './components/ui';
import RequireAuth from './guards/RequireAuth';
import RequireGuest from './guards/RequireGuest';
import StaffLayout from './layouts/StaffLayout';
import CustomerLayout from './layouts/CustomerLayout';
import { ROLES } from './constants';

const { ADMIN, WAITER, KITCHEN, CASHIER } = ROLES;
const L = (f) => lazy(f);

const Home = L(() => import('./pages/Home'));
const Login = L(() => import('./pages/auth/Login'));
const Forbidden = L(() => import('./pages/auth/Forbidden'));
const NotFound = L(() => import('./pages/auth/NotFound'));
const Profile = L(() => import('./pages/auth/Profile'));

const ScanHelp = L(() => import('./pages/customer/ScanHelp'));
const ScanEntry = L(() => import('./pages/customer/ScanEntry'));
const MenuPage = L(() => import('./pages/customer/MenuPage'));
const CartPage = L(() => import('./pages/customer/CartPage'));
const MyOrders = L(() => import('./pages/customer/MyOrders'));
const ReviewPage = L(() => import('./pages/customer/ReviewPage'));

const WaiterBoard = L(() => import('./pages/waiter/WaiterBoard'));
const WaiterOrders = L(() => import('./pages/waiter/WaiterOrders'));
const WaiterRequests = L(() => import('./pages/waiter/WaiterRequests'));
const PlaceOrder = L(() => import('./pages/waiter/PlaceOrder'));

const KitchenBoard = L(() => import('./pages/kitchen/KitchenBoard'));
const Availability = L(() => import('./pages/kitchen/Availability'));

const CashierHome = L(() => import('./pages/cashier/CashierHome'));
const Checkout = L(() => import('./pages/cashier/Checkout'));
const InvoiceHistory = L(() => import('./pages/cashier/InvoiceHistory'));
const TakeawayList = L(() => import('./pages/cashier/TakeawayList'));
const TakeawayNew = L(() => import('./pages/cashier/TakeawayNew'));
const Settings = L(() => import('./pages/admin/Settings'));

const Dashboard = L(() => import('./pages/admin/Dashboard'));
const Forecast = L(() => import('./pages/admin/Forecast'));
const Categories = L(() => import('./pages/admin/Categories'));
const MenuItems = L(() => import('./pages/admin/MenuItems'));
const Tables = L(() => import('./pages/admin/Tables'));
const Promotions = L(() => import('./pages/admin/Promotions'));
const Staff = L(() => import('./pages/admin/Staff'));
const Customers = L(() => import('./pages/admin/Customers'));
const Reviews = L(() => import('./pages/admin/Reviews'));
const ActivityLogs = L(() => import('./pages/admin/ActivityLogs'));

export default function App() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/403" element={<Forbidden />} />

        {/* ===== Khách ===== */}
        <Route path="/scan" element={<ScanHelp />} />
        <Route path="/t/:qrToken" element={<ScanEntry />} />
        <Route element={<RequireGuest />}>
          <Route path="/review" element={<ReviewPage />} />
          <Route element={<CustomerLayout />}>
            <Route path="/menu" element={<MenuPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/orders" element={<MyOrders />} />
          </Route>
        </Route>

        {/* ===== Nhân viên ===== */}
        <Route element={<RequireAuth />}>
          <Route element={<StaffLayout />}>
            <Route path="/profile" element={<Profile />} />
            <Route element={<RequireAuth roles={[ADMIN, WAITER]} />}>
              <Route path="/waiter" element={<WaiterBoard />} />
              <Route path="/waiter/orders" element={<WaiterOrders />} />
              <Route path="/waiter/requests" element={<WaiterRequests />} />
              <Route path="/waiter/order-for/:sessionId" element={<PlaceOrder />} />
            </Route>
            <Route element={<RequireAuth roles={[ADMIN, KITCHEN]} />}>
              <Route path="/kitchen" element={<KitchenBoard />} />
              <Route path="/kitchen/availability" element={<Availability />} />
            </Route>
            <Route element={<RequireAuth roles={[ADMIN, CASHIER]} />}>
              <Route path="/cashier" element={<CashierHome />} />
              <Route path="/cashier/history" element={<InvoiceHistory />} />
              <Route path="/cashier/takeaway" element={<TakeawayList />} />
              <Route path="/cashier/takeaway/new" element={<TakeawayNew />} />
              <Route path="/cashier/takeaway/:id" element={<TakeawayNew />} />
              <Route path="/cashier/:sessionId" element={<Checkout />} />
            </Route>
            <Route element={<RequireAuth roles={[ADMIN]} />}>
              <Route path="/admin" element={<Dashboard />} />
              <Route path="/admin/forecast" element={<Forecast />} />
              <Route path="/admin/categories" element={<Categories />} />
              <Route path="/admin/menu" element={<MenuItems />} />
              <Route path="/admin/tables" element={<Tables />} />
              <Route path="/admin/promotions" element={<Promotions />} />
              <Route path="/admin/staff" element={<Staff />} />
              <Route path="/admin/customers" element={<Customers />} />
              <Route path="/admin/reviews" element={<Reviews />} />
              <Route path="/admin/logs" element={<ActivityLogs />} />
              <Route path="/admin/settings" element={<Settings />} />
            </Route>
          </Route>
        </Route>

        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
