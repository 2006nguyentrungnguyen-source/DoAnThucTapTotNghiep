export const ROLES = {
  ADMIN: 'ADMIN',
  WAITER: 'WAITER',
  KITCHEN: 'KITCHEN',
  CASHIER: 'CASHIER',
};

export const ROLE_LABEL = {
  ADMIN: 'Quản lý',
  WAITER: 'Phục vụ',
  KITCHEN: 'Bếp',
  CASHIER: 'Thu ngân',
};

export const ROLE_HOME = {
  ADMIN: '/admin',
  WAITER: '/waiter',
  KITCHEN: '/kitchen',
  CASHIER: '/cashier',
};

/** Kiểm tra vai trò có được vào đường dẫn không (dùng khi quay lại trang trước sau đăng nhập) */
export const canAccess = (role, path = '') =>
  role === 'ADMIN' || path === '/profile' || path.startsWith(ROLE_HOME[role] || '__none__');

export const ORDER_STATUS = {
  AWAITING_PAYMENT: { label: 'Chờ thanh toán', tone: 'warning' },
  PENDING: { label: 'Chờ xác nhận', tone: 'warning' },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'info' },
  REJECTED: { label: 'Bị từ chối', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
  COMPLETED: { label: 'Hoàn tất', tone: 'success' },
};

export const ITEM_STATUS = {
  PENDING: { label: 'Chờ xác nhận', tone: 'warning' },
  QUEUED: { label: 'Chờ bếp', tone: 'info' },
  COOKING: { label: 'Đang nấu', tone: 'brand' },
  READY: { label: 'Đã xong', tone: 'success' },
  SERVED: { label: 'Đã phục vụ', tone: 'default' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
};

export const ITEM_FLOW = ['PENDING', 'QUEUED', 'COOKING', 'READY', 'SERVED'];

export const TABLE_STATUS = {
  AVAILABLE: { label: 'Trống', tone: 'default', css: 'available' },
  OCCUPIED: { label: 'Có khách', tone: 'brand', css: 'occupied' },
  PAYMENT_REQUESTED: { label: 'Chờ thanh toán', tone: 'warning', css: 'payment' },
  RESERVED: { label: 'Đặt trước', tone: 'info', css: 'reserved' },
};

export const REQUEST_TYPE = {
  CALL_STAFF: 'Gọi nhân viên',
  PAYMENT: 'Yêu cầu thanh toán',
};

/** Nhà hàng chỉ nhận tiền mặt hoặc chuyển khoản qua mã VietQR (in trên phiếu thanh toán) */
export const PAYMENT_METHOD = {
  CASH: 'Tiền mặt',
  VIETQR: 'Chuyển khoản QR',
};

export const PAYMENT_STATUS = {
  PENDING: { label: 'Chờ thanh toán', tone: 'warning' },
  PAID: { label: 'Đã thanh toán', tone: 'success' },
  REFUNDED: { label: 'Đã hủy / hoàn tiền', tone: 'danger' },
  VOID: { label: 'Đã hủy', tone: 'default' },
};

export const TAKEAWAY_STAGE = {
  AWAITING_PAYMENT: { label: 'Chờ thanh toán', tone: 'warning' },
  PREPARING: { label: 'Bếp đang làm', tone: 'info' },
  READY: { label: 'Sẵn sàng giao', tone: 'success' },
  DELIVERED: { label: 'Đã giao', tone: 'default' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
};

/** Mã BIN ngân hàng theo NAPAS, dùng cho VietQR */
export const BANKS = [
  ['970436', 'Vietcombank'], ['970415', 'VietinBank'], ['970418', 'BIDV'], ['970405', 'Agribank'], ['970407', 'Techcombank'],
  ['970422', 'MB Bank'], ['970416', 'ACB'], ['970432', 'VPBank'], ['970423', 'TPBank'], ['970403', 'Sacombank'],
  ['970441', 'VIB'], ['970443', 'SHB'], ['970437', 'HDBank'], ['970448', 'OCB'], ['970426', 'MSB'],
  ['970440', 'SeABank'], ['970431', 'Eximbank'], ['970449', 'LPBank'], ['970428', 'Nam A Bank'], ['970409', 'Bac A Bank'],
];

export const PROMO_TYPE = {
  PERCENT: 'Giảm theo %',
  FIXED: 'Giảm số tiền',
};

export const WS_EVENTS = {
  ORDER_CREATED: 'order.created',
  ORDER_UPDATED: 'order.updated',
  ORDER_ITEM_UPDATED: 'order_item.updated',
  REQUEST_CREATED: 'request.created',
  REQUEST_RESOLVED: 'request.resolved',
  TABLE_UPDATED: 'table.updated',
  SESSION_UPDATED: 'session.updated',
  MENU_ITEM_UPDATED: 'menu_item.updated',
  PAYMENT_COMPLETED: 'payment.completed',
};
