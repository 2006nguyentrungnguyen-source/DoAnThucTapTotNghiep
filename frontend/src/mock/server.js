/* eslint-disable no-use-before-define */
// "Backend" chạy trong trình duyệt. Mỗi route ở đây tương ứng 1 endpoint trong docs/api/openapi.yaml.
// Nhóm backend có thể đọc file này như đặc tả hành vi (validation, mã lỗi, chuyển trạng thái).
import { db, save, nextId, emit } from './db';
import { forecastSeries } from '../utils/forecast';
import { config } from '../config';

/* ================= helpers ================= */
class HttpErr {
  constructor(status, code, message, details, headers) {
    Object.assign(this, { status, code, message, details, headers });
  }
}
const fail = (status, code, message, details, headers) => {
  throw new HttpErr(status, code, message, details, headers);
};
const invalid = (details) => fail(422, 'VALIDATION_ERROR', 'Dữ liệu nhập chưa hợp lệ.', details);
const notFound = (what = 'Dữ liệu') => fail(404, 'NOT_FOUND', `${what} không tồn tại.`);
const now = () => new Date().toISOString();
const b64 = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const rand = (n = 24) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, n);
const strip = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase();
const isPhone = (p) => /^(0|\+84)(3|5|7|8|9)\d{8}$/.test(String(p || '').replace(/\s/g, ''));
const dayKey = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const ACCESS_TTL = 15 * 60;
function signAccess(u) {
  const iat = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, username: u.username, role: u.role, name: u.fullName, iat, exp: iat + ACCESS_TTL })}.mock-signature`;
}
function verify(token) {
  try {
    const [, p, sig] = token.split('.');
    if (sig !== 'mock-signature') return null;
    const payload = JSON.parse(decodeURIComponent(escape(atob(p.replace(/-/g, '+').replace(/_/g, '/')))));
    if (payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
const publicUser = ({ password, ...u }) => u;

function requireUser(ctx, roles) {
  const h = ctx.headers.Authorization || ctx.headers.authorization || '';
  const payload = verify(h.replace(/^Bearer\s+/i, ''));
  if (!payload) fail(401, 'UNAUTHORIZED', 'Phiên đăng nhập đã hết hạn.');
  const user = db().users.find((u) => u.id === payload.sub);
  if (!user || !user.active) fail(401, 'UNAUTHORIZED', 'Tài khoản không còn hiệu lực.');
  if (roles && !roles.includes(user.role)) fail(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.');
  return user;
}
function requireGuest(ctx) {
  const t = ctx.headers['X-Session-Token'] || ctx.headers['x-session-token'];
  const s = db().sessions.find((x) => x.token === t);
  if (!s) fail(401, 'SESSION_INVALID', 'Phiên ăn không hợp lệ. Vui lòng quét lại mã QR.');
  if (s.status === 'CLOSED' && s.mergedInto) {
    const target = sessionById(s.mergedInto);
    if (target && target.status !== 'CLOSED') return target; // bàn đã được gộp: dùng phiên của bàn đích
  }
  if (s.status === 'CLOSED') fail(410, 'SESSION_CLOSED', 'Phiên ăn đã kết thúc. Cảm ơn quý khách!');
  return s;
}

/* ---- rate limit (cửa sổ trượt) ---- */
const buckets = new Map();
function rateLimit(key, limit, windowSec) {
  const t = Date.now();
  const arr = (buckets.get(key) || []).filter((x) => t - x < windowSec * 1000);
  if (arr.length >= limit) {
    const retry = Math.ceil((windowSec * 1000 - (t - arr[0])) / 1000);
    fail(429, 'RATE_LIMITED', `Bạn thao tác quá nhiều lần. Thử lại sau ${retry} giây.`, [], { 'retry-after': String(retry) });
  }
  arr.push(t);
  buckets.set(key, arr);
}

function log(user, action, entity, entityId, detail) {
  const d = db();
  d.logs.unshift({ id: nextId('logs'), userId: user?.id ?? null, username: user?.username ?? 'guest', action, entity, entityId, detail, ip: '127.0.0.1', createdAt: now() });
  if (d.logs.length > 2000) d.logs.length = 2000;
}

function paginate(list, { page = 1, pageSize = 20 } = {}) {
  const p = Math.max(1, Number(page));
  const ps = Math.min(100, Math.max(1, Number(pageSize)));
  return { data: list.slice((p - 1) * ps, p * ps), meta: { page: p, pageSize: ps, total: list.length, totalPages: Math.ceil(list.length / ps) } };
}

function inRange(iso, from, to) {
  const k = dayKey(iso);
  return (!from || k >= from) && (!to || k <= to);
}

/* ---- domain helpers ---- */
const tableById = (id) => db().tables.find((t) => t.id === Number(id));
const sessionById = (id) => db().sessions.find((s) => s.id === Number(id));
const openSessionOfTable = (tableId) => db().sessions.find((s) => s.tableId === tableId && s.status !== 'CLOSED');
const ordersOf = (sessionId) => db().orders.filter((o) => o.sessionId === sessionId);
const findItem = (itemId) => {
  for (const o of db().orders) {
    const it = o.items.find((i) => i.id === Number(itemId));
    if (it) return { order: o, item: it };
  }
  return notFound('Món trong đơn');
};

const isTakeaway = (s) => s?.type === 'TAKEAWAY';
/** Tên hiển thị nơi phục vụ: tên bàn, hoặc mã nhận món với đơn mang về */
const placeName = (s) => (isTakeaway(s) ? s.pickupCode : tableById(s?.tableId)?.name);
const placeFields = (s) => ({ orderType: s?.type || 'DINE_IN', pickupCode: s?.pickupCode || null, tableName: placeName(s) });
const settings = () => db().settings;

function decorateOrder(o) {
  const s = sessionById(o.sessionId);
  const total = o.items.filter((i) => i.status !== 'CANCELLED').reduce((a, i) => a + i.price * i.quantity, 0);
  return { ...o, ...placeFields(s), customerName: s?.customerName, total };
}

function sessionSummary(s) {
  const orders = ordersOf(s.id);
  const total = orders
    .filter((o) => !['REJECTED', 'CANCELLED'].includes(o.status))
    .flatMap((o) => o.items)
    .filter((i) => i.status !== 'CANCELLED')
    .reduce((a, i) => a + i.price * i.quantity, 0);
  return {
    ...s,
    token: undefined,
    ...placeFields(s),
    type: s.type || 'DINE_IN',
    mergedTableNames: (s.mergedTableIds || []).map((id) => tableById(id)?.name),
    orderCount: orders.length,
    pendingOrders: orders.filter((o) => o.status === 'PENDING').length,
    total,
  };
}

function setTableStatus(table, status) {
  table.status = status;
  emit('table.updated', { id: table.id, status }, { staff: true });
}

function promoDiscount(code, subtotal) {
  if (!code) return { discount: 0 };
  const p = db().promotions.find((x) => x.code.toUpperCase() === String(code).trim().toUpperCase());
  if (!p || !p.active) return { error: 'Mã khuyến mãi không tồn tại hoặc đã ngưng.' };
  const t = Date.now();
  if (new Date(p.startAt).getTime() > t || new Date(p.endAt).getTime() < t) return { error: 'Mã khuyến mãi đã hết hạn hoặc chưa bắt đầu.' };
  if (p.usageLimit && p.usedCount >= p.usageLimit) return { error: 'Mã khuyến mãi đã hết lượt sử dụng.' };
  if (subtotal < p.minOrder) return { error: `Hóa đơn tối thiểu ${p.minOrder.toLocaleString('vi-VN')}đ để dùng mã này.` };
  let discount = p.type === 'PERCENT' ? Math.round((subtotal * p.value) / 100) : p.value;
  if (p.maxDiscount) discount = Math.min(discount, p.maxDiscount);
  return { promotion: p, discount: Math.min(discount, subtotal) };
}

function computeBill(s, promoCode) {
  const lines = {};
  ordersOf(s.id)
    .filter((o) => !['REJECTED', 'CANCELLED', 'PENDING'].includes(o.status)) // gồm cả AWAITING_PAYMENT (mang về)
    .forEach((o) =>
      o.items
        .filter((i) => i.status !== 'CANCELLED')
        .forEach((i) => {
          const k = `${i.menuItemId}-${i.price}`;
          lines[k] = lines[k] || { menuItemId: i.menuItemId, name: i.name, price: i.price, quantity: 0, itemIds: [] };
          lines[k].quantity += i.quantity;
          lines[k].itemIds.push(i.id);
        }),
    );
  const items = Object.values(lines).map((l) => ({ ...l, amount: l.price * l.quantity }));
  const subtotal = items.reduce((a, l) => a + l.amount, 0);
  const code = promoCode ?? s.promoCode;
  const promo = promoDiscount(code, subtotal);
  const discount = promo.discount || 0;
  const serviceRate = isTakeaway(s) ? 0 : config.serviceRate; // mang về không thu phí phục vụ
  const serviceFee = Math.round((subtotal - discount) * serviceRate);
  const vat = Math.round((subtotal - discount + serviceFee) * config.vatRate);
  const total = subtotal - discount + serviceFee + vat;
  const payments = db().payments.filter((p) => p.sessionId === s.id);
  const paid = payments.filter((p) => p.status === 'PAID').reduce((a, p) => a + p.amount, 0);
  const pendingOrders = ordersOf(s.id).filter((o) => o.status === 'PENDING').length;
  return {
    sessionId: s.id,
    ...placeFields(s),
    status: s.status,
    customerName: s.customerName,
    phone: s.phone,
    guestCount: s.guestCount,
    openedAt: s.openedAt,
    items,
    subtotal,
    promoCode: promo.promotion ? promo.promotion.code : null,
    promoError: promo.error || null,
    discount,
    serviceRate,
    serviceFee,
    vatRate: config.vatRate,
    vat,
    total,
    paid,
    remaining: Math.max(0, total - paid),
    payments,
    pendingOrders,
  };
}

function validateCartItems(items) {
  if (!Array.isArray(items) || items.length === 0) invalid([{ field: 'items', message: 'Đơn hàng phải có ít nhất 1 món.' }]);
  if (items.length > 50) invalid([{ field: 'items', message: 'Tối đa 50 dòng món mỗi đơn.' }]);
  const d = db();
  const details = [];
  const rows = items.map((it, idx) => {
    const m = d.menuItems.find((x) => x.id === Number(it.menuItemId) && x.active);
    const qty = Number(it.quantity);
    if (!m) details.push({ field: `items[${idx}].menuItemId`, message: 'Món không tồn tại.' });
    else if (!m.available) details.push({ field: `items[${idx}].menuItemId`, message: `"${m.name}" đã hết.` });
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) details.push({ field: `items[${idx}].quantity`, message: 'Số lượng từ 1 đến 50.' });
    if (it.note && String(it.note).length > 200) details.push({ field: `items[${idx}].note`, message: 'Ghi chú tối đa 200 ký tự.' });
    return { m, qty, note: (it.note || '').trim() };
  });
  if (details.length) {
    const unavailable = details.some((x) => x.message.includes('đã hết'));
    fail(unavailable ? 409 : 422, unavailable ? 'ITEM_UNAVAILABLE' : 'VALIDATION_ERROR', unavailable ? 'Một số món đã hết, vui lòng cập nhật giỏ hàng.' : 'Dữ liệu nhập chưa hợp lệ.', details);
  }
  return rows;
}

function createOrder(s, rows, { createdBy = null, status = 'PENDING', note = '' }) {
  const order = {
    id: nextId('orders'),
    code: `DH${String(db().seq.orders).padStart(6, '0')}`,
    sessionId: s.id,
    tableId: s.tableId,
    createdBy,
    status,
    note: (note || '').slice(0, 300),
    createdAt: now(),
    items: rows.map(({ m, qty, note: n }) => ({
      id: nextId('items'),
      menuItemId: m.id,
      name: m.name,
      price: m.price,
      quantity: qty,
      note: n,
      status: status === 'PENDING' ? 'PENDING' : 'QUEUED',
      updatedAt: now(),
    })),
  };
  db().orders.push(order);
  return order;
}

function pushOrderEvent(event, order) {
  emit(event, decorateOrder(order), { staff: true, sessionIds: [order.sessionId] });
}

function refreshOrderStatus(order) {
  const active = order.items.filter((i) => i.status !== 'CANCELLED');
  if (!active.length && order.status !== 'REJECTED') order.status = 'CANCELLED';
  else if (active.every((i) => i.status === 'SERVED') && order.status === 'CONFIRMED') order.status = 'COMPLETED';
}

function soldCounts(days = 30) {
  const since = Date.now() - days * 864e5;
  const map = {};
  db().orders.forEach((o) => {
    if (['REJECTED', 'CANCELLED'].includes(o.status) || new Date(o.createdAt).getTime() < since) return;
    o.items.forEach((i) => {
      if (i.status === 'CANCELLED') return;
      map[i.menuItemId] = (map[i.menuItemId] || 0) + i.quantity;
    });
  });
  return map;
}

/* ================= routes ================= */
const routes = [];
const route = (method, path, handler) => {
  const keys = [];
  const re = new RegExp(`^${path.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)'))}$`);
  routes.push({ method, re, keys, handler });
};

/* ---------- AUTH ---------- */
route('POST', '/auth/login', ({ body }) => {
  const details = [];
  if (!body.username?.trim()) details.push({ field: 'username', message: 'Vui lòng nhập tên đăng nhập.' });
  if (!body.password) details.push({ field: 'password', message: 'Vui lòng nhập mật khẩu.' });
  if (details.length) invalid(details);
  rateLimit(`login:${body.username.toLowerCase()}`, 5, 60);
  const d = db();
  const u = d.users.find((x) => x.username === body.username.trim().toLowerCase());
  if (!u || u.password !== body.password) fail(401, 'INVALID_CREDENTIALS', 'Sai tên đăng nhập hoặc mật khẩu.');
  if (!u.active) fail(403, 'ACCOUNT_DISABLED', 'Tài khoản đã bị khóa. Liên hệ quản lý.');
  const refreshToken = rand(48);
  d.refreshTokens.push({ token: refreshToken, userId: u.id, expiresAt: Date.now() + 7 * 864e5 });
  u.lastLoginAt = now();
  log(u, 'LOGIN', 'auth', null, 'Đăng nhập hệ thống');
  save();
  return { accessToken: signAccess(u), refreshToken, tokenType: 'Bearer', expiresIn: ACCESS_TTL, user: publicUser(u) };
});

route('POST', '/auth/refresh', ({ body }) => {
  const d = db();
  const rt = d.refreshTokens.find((x) => x.token === body.refreshToken && x.expiresAt > Date.now());
  if (!rt) fail(401, 'REFRESH_INVALID', 'Phiên đăng nhập đã hết hạn.');
  const u = d.users.find((x) => x.id === rt.userId && x.active);
  if (!u) fail(401, 'REFRESH_INVALID', 'Tài khoản không còn hiệu lực.');
  return { accessToken: signAccess(u), refreshToken: rt.token, expiresIn: ACCESS_TTL };
});

route('POST', '/auth/logout', ({ body, ctx }) => {
  const d = db();
  d.refreshTokens = d.refreshTokens.filter((x) => x.token !== body.refreshToken);
  try {
    log(requireUser(ctx), 'LOGOUT', 'auth', null, 'Đăng xuất');
  } catch {
    /* token hết hạn vẫn cho đăng xuất */
  }
  save();
  return { success: true };
});

route('GET', '/auth/me', ({ ctx }) => publicUser(requireUser(ctx)));

route('POST', '/auth/change-password', ({ ctx, body }) => {
  const u = requireUser(ctx);
  if (u.password !== body.currentPassword) invalid([{ field: 'currentPassword', message: 'Mật khẩu hiện tại không đúng.' }]);
  if (!body.newPassword || body.newPassword.length < 8 || !/\d/.test(body.newPassword) || !/[A-Za-z]/.test(body.newPassword))
    invalid([{ field: 'newPassword', message: 'Tối thiểu 8 ký tự, gồm chữ và số.' }]);
  u.password = body.newPassword;
  log(u, 'UPDATE', 'user', u.id, 'Đổi mật khẩu');
  save();
  return { success: true };
});

/* ---------- USERS ---------- */
function validateUser(body, isNew) {
  const details = [];
  if (isNew && !/^[a-z0-9_.]{3,30}$/.test(body.username || '')) details.push({ field: 'username', message: '3–30 ký tự: chữ thường, số, dấu _ .' });
  if (!body.fullName?.trim()) details.push({ field: 'fullName', message: 'Vui lòng nhập họ tên.' });
  if (!['ADMIN', 'WAITER', 'KITCHEN', 'CASHIER'].includes(body.role)) details.push({ field: 'role', message: 'Vai trò không hợp lệ.' });
  if (body.phone && !isPhone(body.phone)) details.push({ field: 'phone', message: 'Số điện thoại không hợp lệ.' });
  if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) details.push({ field: 'email', message: 'Email không hợp lệ.' });
  if (isNew && (!body.password || body.password.length < 8 || !/\d/.test(body.password) || !/[A-Za-z]/.test(body.password)))
    details.push({ field: 'password', message: 'Tối thiểu 8 ký tự, gồm chữ và số.' });
  if (details.length) invalid(details);
}

route('GET', '/users', ({ ctx, params }) => {
  requireUser(ctx, ['ADMIN']);
  let list = db().users.map(publicUser);
  if (params.role) list = list.filter((u) => u.role === params.role);
  if (params.q) list = list.filter((u) => strip(`${u.fullName} ${u.username} ${u.phone}`).includes(strip(params.q)));
  return list;
});
route('POST', '/users', ({ ctx, body }) => {
  const me = requireUser(ctx, ['ADMIN']);
  validateUser(body, true);
  const d = db();
  if (d.users.some((u) => u.username === body.username)) fail(409, 'USERNAME_TAKEN', 'Tên đăng nhập đã tồn tại.', [{ field: 'username', message: 'Tên đăng nhập đã tồn tại.' }]);
  const u = { id: nextId('users'), username: body.username, password: body.password, fullName: body.fullName.trim(), phone: body.phone || '', email: body.email || '', role: body.role, active: true, createdAt: now(), lastLoginAt: null };
  d.users.push(u);
  log(me, 'CREATE', 'user', u.id, `Tạo tài khoản ${u.username} (${u.role})`);
  save();
  return publicUser(u);
});
route('PUT', '/users/:id', ({ ctx, body, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  const u = db().users.find((x) => x.id === Number(p.id)) || notFound('Tài khoản');
  validateUser(body, false);
  if (u.id === me.id && body.role !== 'ADMIN') fail(409, 'SELF_ROLE', 'Không thể tự hạ quyền của chính mình.');
  Object.assign(u, { fullName: body.fullName.trim(), phone: body.phone || '', email: body.email || '', role: body.role });
  log(me, 'UPDATE', 'user', u.id, `Cập nhật tài khoản ${u.username}`);
  save();
  return publicUser(u);
});
route('PATCH', '/users/:id/status', ({ ctx, body, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  const u = db().users.find((x) => x.id === Number(p.id)) || notFound('Tài khoản');
  if (u.id === me.id) fail(409, 'SELF_LOCK', 'Không thể khóa chính mình.');
  u.active = !!body.active;
  log(me, 'UPDATE', 'user', u.id, `${u.active ? 'Mở khóa' : 'Khóa'} tài khoản ${u.username}`);
  save();
  return publicUser(u);
});
route('POST', '/users/:id/reset-password', ({ ctx, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  const u = db().users.find((x) => x.id === Number(p.id)) || notFound('Tài khoản');
  const temp = `Sm${rand(6)}9`;
  u.password = temp;
  log(me, 'UPDATE', 'user', u.id, `Đặt lại mật khẩu ${u.username}`);
  save();
  return { temporaryPassword: temp };
});
route('DELETE', '/users/:id', ({ ctx, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  if (Number(p.id) === me.id) fail(409, 'SELF_DELETE', 'Không thể xóa chính mình.');
  const d = db();
  const u = d.users.find((x) => x.id === Number(p.id)) || notFound('Tài khoản');
  d.users = d.users.filter((x) => x !== u);
  log(me, 'DELETE', 'user', u.id, `Xóa tài khoản ${u.username}`);
  save();
  return { success: true };
});

/* ---------- CATEGORIES ---------- */
route('GET', '/categories', ({ ctx }) => {
  requireUser(ctx);
  const d = db();
  return [...d.categories].sort((a, b) => a.sortOrder - b.sortOrder).map((c) => ({ ...c, itemCount: d.menuItems.filter((m) => m.categoryId === c.id && m.active).length }));
});
function validateCategory(body) {
  const details = [];
  if (!body.name?.trim()) details.push({ field: 'name', message: 'Vui lòng nhập tên danh mục.' });
  else if (body.name.length > 100) details.push({ field: 'name', message: 'Tối đa 100 ký tự.' });
  if (body.sortOrder !== undefined && !Number.isInteger(Number(body.sortOrder))) details.push({ field: 'sortOrder', message: 'Phải là số nguyên.' });
  if (details.length) invalid(details);
}
route('POST', '/categories', ({ ctx, body }) => {
  const me = requireUser(ctx, ['ADMIN']);
  validateCategory(body);
  const d = db();
  if (d.categories.some((c) => strip(c.name) === strip(body.name))) fail(409, 'DUPLICATE', 'Tên danh mục đã tồn tại.', [{ field: 'name', message: 'Tên danh mục đã tồn tại.' }]);
  const c = { id: nextId('categories'), name: body.name.trim(), description: body.description || '', sortOrder: Number(body.sortOrder) || d.categories.length + 1, active: body.active !== false };
  d.categories.push(c);
  log(me, 'CREATE', 'category', c.id, `Tạo danh mục ${c.name}`);
  save();
  return c;
});
route('PUT', '/categories/:id', ({ ctx, body, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  validateCategory(body);
  const c = db().categories.find((x) => x.id === Number(p.id)) || notFound('Danh mục');
  Object.assign(c, { name: body.name.trim(), description: body.description || '', sortOrder: Number(body.sortOrder) || c.sortOrder, active: body.active !== false });
  log(me, 'UPDATE', 'category', c.id, `Cập nhật danh mục ${c.name}`);
  save();
  return c;
});
route('DELETE', '/categories/:id', ({ ctx, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  const d = db();
  const c = d.categories.find((x) => x.id === Number(p.id)) || notFound('Danh mục');
  if (d.menuItems.some((m) => m.categoryId === c.id && m.active)) fail(409, 'CATEGORY_IN_USE', 'Danh mục còn món ăn, hãy chuyển hoặc xóa món trước.');
  d.categories = d.categories.filter((x) => x !== c);
  log(me, 'DELETE', 'category', c.id, `Xóa danh mục ${c.name}`);
  save();
  return { success: true };
});

/* ---------- MENU ITEMS ---------- */
route('GET', '/menu-items', ({ ctx, params }) => {
  requireUser(ctx);
  let list = db().menuItems.filter((m) => m.active);
  if (params.categoryId) list = list.filter((m) => m.categoryId === Number(params.categoryId));
  if (params.available !== undefined && params.available !== '') list = list.filter((m) => String(m.available) === String(params.available));
  if (params.q) list = list.filter((m) => strip(m.name).includes(strip(params.q)));
  const sold = soldCounts(30);
  return list.map((m) => ({ ...m, soldLast30Days: sold[m.id] || 0 }));
});
route('GET', '/menu-items/:id', ({ ctx, p }) => {
  requireUser(ctx);
  return db().menuItems.find((m) => m.id === Number(p.id)) || notFound('Món ăn');
});
function validateMenuItem(body) {
  const details = [];
  if (!body.name?.trim()) details.push({ field: 'name', message: 'Vui lòng nhập tên món.' });
  else if (body.name.length > 150) details.push({ field: 'name', message: 'Tối đa 150 ký tự.' });
  if (!db().categories.some((c) => c.id === Number(body.categoryId))) details.push({ field: 'categoryId', message: 'Vui lòng chọn danh mục.' });
  const price = Number(body.price);
  if (!Number.isFinite(price) || price < 1000 || price > 100000000) details.push({ field: 'price', message: 'Giá từ 1.000đ đến 100.000.000đ.' });
  else if (price % 500 !== 0) details.push({ field: 'price', message: 'Giá phải là bội số của 500đ.' });
  if (body.description && body.description.length > 500) details.push({ field: 'description', message: 'Tối đa 500 ký tự.' });
  if (body.ingredients !== undefined) {
    if (!Array.isArray(body.ingredients)) details.push({ field: 'ingredients', message: 'Thành phần phải là danh sách.' });
    else if (body.ingredients.length > 20) details.push({ field: 'ingredients', message: 'Tối đa 20 thành phần.' });
    else if (body.ingredients.some((x) => typeof x !== 'string' || !x.trim() || x.length > 50)) details.push({ field: 'ingredients', message: 'Mỗi thành phần từ 1 đến 50 ký tự.' });
  }
  if (details.length) invalid(details);
}
const pickMenu = (b) => ({
  name: b.name.trim(),
  categoryId: Number(b.categoryId),
  price: Number(b.price),
  description: b.description || '',
  imageUrl: b.imageUrl || '',
  tags: Array.isArray(b.tags) ? b.tags : [],
  ingredients: Array.isArray(b.ingredients) ? b.ingredients.map((x) => x.trim()).filter(Boolean) : [],
  prepMinutes: Number(b.prepMinutes) || 10,
  available: b.available !== false,
});
route('POST', '/menu-items', ({ ctx, body }) => {
  const me = requireUser(ctx, ['ADMIN']);
  validateMenuItem(body);
  const m = { id: nextId('menuItems'), ...pickMenu(body), active: true, createdAt: now() };
  db().menuItems.push(m);
  log(me, 'CREATE', 'menu_item', m.id, `Thêm món ${m.name}`);
  save();
  return m;
});
route('PUT', '/menu-items/:id', ({ ctx, body, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  validateMenuItem(body);
  const m = db().menuItems.find((x) => x.id === Number(p.id)) || notFound('Món ăn');
  Object.assign(m, pickMenu(body));
  log(me, 'UPDATE', 'menu_item', m.id, `Cập nhật món ${m.name}`);
  save();
  emit('menu_item.updated', m, { all: true });
  return m;
});
route('DELETE', '/menu-items/:id', ({ ctx, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  const m = db().menuItems.find((x) => x.id === Number(p.id)) || notFound('Món ăn');
  m.active = false; // xóa mềm để giữ lịch sử đơn
  log(me, 'DELETE', 'menu_item', m.id, `Xóa món ${m.name}`);
  save();
  return { success: true };
});
route('PATCH', '/menu-items/:id/availability', ({ ctx, body, p }) => {
  const me = requireUser(ctx, ['ADMIN', 'KITCHEN']);
  const m = db().menuItems.find((x) => x.id === Number(p.id)) || notFound('Món ăn');
  m.available = !!body.available;
  log(me, 'UPDATE', 'menu_item', m.id, `${m.available ? 'Mở bán lại' : 'Báo hết món'}: ${m.name}`);
  save();
  emit('menu_item.updated', m, { all: true });
  return m;
});
route('POST', '/uploads/images', async ({ ctx, rawBody }) => {
  requireUser(ctx, ['ADMIN']);
  const file = rawBody instanceof FormData ? rawBody.get('file') : null;
  if (!file) invalid([{ field: 'file', message: 'Chưa chọn ảnh.' }]);
  if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) invalid([{ field: 'file', message: 'Chỉ nhận PNG, JPG, WEBP.' }]);
  if (file.size > 2 * 1024 * 1024) invalid([{ field: 'file', message: 'Ảnh tối đa 2MB.' }]);
  const url = await new Promise((res) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.readAsDataURL(file);
  });
  return { url };
});

/* ---------- TABLES ---------- */
route('GET', '/tables', ({ ctx, params }) => {
  requireUser(ctx);
  const d = db();
  let list = d.tables.filter((t) => t.active);
  if (params.area) list = list.filter((t) => t.area === params.area);
  return list.map((t) => {
    const s = openSessionOfTable(t.id) || d.sessions.find((x) => x.status !== 'CLOSED' && x.mergedTableIds.includes(t.id));
    const pendingRequests = s ? d.requests.filter((r) => r.sessionId === s.id && r.status === 'PENDING').length : 0;
    return { ...t, session: s ? sessionSummary(s) : null, mergedInto: s && s.tableId !== t.id ? tableById(s.tableId)?.name : null, pendingRequests };
  });
});
function validateTable(body, id) {
  const details = [];
  if (!body.name?.trim()) details.push({ field: 'name', message: 'Vui lòng nhập tên bàn.' });
  else if (db().tables.some((t) => t.active && t.name.toLowerCase() === body.name.trim().toLowerCase() && t.id !== id)) details.push({ field: 'name', message: 'Tên bàn đã tồn tại.' });
  const seats = Number(body.seats);
  if (!Number.isInteger(seats) || seats < 1 || seats > 30) details.push({ field: 'seats', message: 'Số ghế từ 1 đến 30.' });
  if (!body.area?.trim()) details.push({ field: 'area', message: 'Vui lòng nhập khu vực.' });
  if (details.length) invalid(details);
}
route('POST', '/tables', ({ ctx, body }) => {
  const me = requireUser(ctx, ['ADMIN']);
  validateTable(body);
  const t = { id: nextId('tables'), name: body.name.trim(), area: body.area.trim(), seats: Number(body.seats), qrToken: rand(10), status: 'AVAILABLE', active: true };
  db().tables.push(t);
  log(me, 'CREATE', 'table', t.id, `Thêm bàn ${t.name}`);
  save();
  return t;
});
route('PUT', '/tables/:id', ({ ctx, body, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  const t = tableById(p.id) || notFound('Bàn');
  validateTable(body, t.id);
  Object.assign(t, { name: body.name.trim(), area: body.area.trim(), seats: Number(body.seats) });
  log(me, 'UPDATE', 'table', t.id, `Cập nhật bàn ${t.name}`);
  save();
  return t;
});
route('DELETE', '/tables/:id', ({ ctx, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  const t = tableById(p.id) || notFound('Bàn');
  if (openSessionOfTable(t.id)) fail(409, 'TABLE_IN_USE', 'Bàn đang có khách, không thể xóa.');
  t.active = false;
  log(me, 'DELETE', 'table', t.id, `Xóa bàn ${t.name}`);
  save();
  return { success: true };
});
route('POST', '/tables/:id/regenerate-qr', ({ ctx, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  const t = tableById(p.id) || notFound('Bàn');
  t.qrToken = rand(10);
  log(me, 'UPDATE', 'table', t.id, `Tạo lại mã QR bàn ${t.name}`);
  save();
  return t;
});
route('POST', '/tables/merge', ({ ctx, body }) => {
  const me = requireUser(ctx, ['ADMIN', 'WAITER']);
  const source = tableById(body.sourceTableId) || notFound('Bàn nguồn');
  const target = tableById(body.targetTableId) || notFound('Bàn đích');
  if (source.id === target.id) invalid([{ field: 'targetTableId', message: 'Bàn đích phải khác bàn nguồn.' }]);
  const ss = openSessionOfTable(source.id);
  if (!ss) fail(409, 'NO_SESSION', `Bàn ${source.name} không có khách.`);
  const ts = openSessionOfTable(target.id);
  if (!ts) {
    // chuyển bàn
    ss.tableId = target.id;
    ordersOf(ss.id).forEach((o) => (o.tableId = target.id));
    setTableStatus(target, source.status);
    setTableStatus(source, 'AVAILABLE');
    log(me, 'UPDATE', 'table', target.id, `Chuyển bàn ${source.name} → ${target.name}`);
    save();
    emit('session.updated', sessionSummary(ss), { staff: true, sessionIds: [ss.id] });
    return sessionSummary(ss);
  }
  ordersOf(ss.id).forEach((o) => {
    o.sessionId = ts.id;
    o.tableId = target.id;
  });
  db().requests.filter((r) => r.sessionId === ss.id).forEach((r) => (r.sessionId = ts.id));
  ts.mergedTableIds = [...new Set([...ts.mergedTableIds, source.id, ...ss.mergedTableIds])];
  ts.guestCount += ss.guestCount;
  ss.status = 'CLOSED';
  ss.closedAt = now();
  ss.mergedInto = ts.id;
  setTableStatus(source, 'OCCUPIED');
  log(me, 'UPDATE', 'table', target.id, `Gộp bàn ${source.name} vào ${target.name}`);
  save();
  emit('session.updated', { ...sessionSummary(ss), mergedIntoToken: ts.token }, { staff: true, sessionIds: [ss.id] });
  emit('session.updated', sessionSummary(ts), { staff: true, sessionIds: [ts.id] });
  return sessionSummary(ts);
});
route('POST', '/tables/split', ({ ctx, body }) => {
  const me = requireUser(ctx, ['ADMIN', 'WAITER']);
  const s = sessionById(body.sessionId) || notFound('Phiên bàn');
  if (s.status === 'CLOSED') fail(409, 'SESSION_CLOSED', 'Phiên đã kết thúc.');
  const target = tableById(body.targetTableId) || notFound('Bàn đích');
  const ids = (body.orderItemIds || []).map(Number);
  if (!ids.length) invalid([{ field: 'orderItemIds', message: 'Chọn ít nhất 1 món để tách.' }]);
  // bàn đích có thể là bàn đã gộp (đang thuộc phiên này) hoặc bàn trống
  if (openSessionOfTable(target.id)) fail(409, 'TABLE_OCCUPIED', `Bàn ${target.name} đang có khách.`);
  if (target.id === s.tableId) invalid([{ field: 'targetTableId', message: 'Bàn đích phải khác bàn hiện tại.' }]);
  const ns = { id: nextId('sessions'), tableId: target.id, mergedTableIds: [], customerId: s.customerId, customerName: `${s.customerName} (tách)`, phone: s.phone, guestCount: Math.max(1, Number(body.guestCount) || 1), status: 'ACTIVE', token: rand(32), openedAt: now(), closedAt: null, openedBy: me.id };
  db().sessions.push(ns);
  const moved = [];
  ordersOf(s.id).forEach((o) => {
    const take = o.items.filter((i) => ids.includes(i.id) && i.status !== 'CANCELLED');
    if (!take.length) return;
    o.items = o.items.filter((i) => !take.includes(i));
    moved.push(...take);
    refreshOrderStatus(o);
  });
  if (!moved.length) invalid([{ field: 'orderItemIds', message: 'Món đã chọn không hợp lệ.' }]);
  const no = { id: nextId('orders'), code: `DH${String(db().seq.orders).padStart(6, '0')}`, sessionId: ns.id, tableId: target.id, createdBy: me.id, status: 'CONFIRMED', note: `Tách từ bàn ${tableById(s.tableId).name}`, createdAt: now(), items: moved };
  db().orders.push(no);
  s.mergedTableIds = s.mergedTableIds.filter((id) => id !== target.id);
  s.guestCount = Math.max(1, s.guestCount - ns.guestCount);
  setTableStatus(target, 'OCCUPIED');
  log(me, 'UPDATE', 'table', target.id, `Tách ${moved.length} món từ bàn ${tableById(s.tableId).name} sang ${target.name}`);
  save();
  emit('session.updated', sessionSummary(s), { staff: true, sessionIds: [s.id] });
  return { source: sessionSummary(s), target: sessionSummary(ns) };
});

/* ---------- PROMOTIONS ---------- */
function validatePromo(body, id) {
  const details = [];
  if (!/^[A-Z0-9_-]{3,30}$/.test(String(body.code || '').toUpperCase())) details.push({ field: 'code', message: '3–30 ký tự: chữ, số, - _' });
  else if (db().promotions.some((x) => x.code === body.code.toUpperCase() && x.id !== id)) details.push({ field: 'code', message: 'Mã đã tồn tại.' });
  if (!body.name?.trim()) details.push({ field: 'name', message: 'Vui lòng nhập tên chương trình.' });
  if (!['PERCENT', 'FIXED'].includes(body.type)) details.push({ field: 'type', message: 'Loại giảm giá không hợp lệ.' });
  const v = Number(body.value);
  if (body.type === 'PERCENT' && !(v > 0 && v <= 100)) details.push({ field: 'value', message: 'Phần trăm từ 1 đến 100.' });
  if (body.type === 'FIXED' && !(v >= 1000)) details.push({ field: 'value', message: 'Số tiền tối thiểu 1.000đ.' });
  if (Number(body.minOrder) < 0) details.push({ field: 'minOrder', message: 'Không được âm.' });
  if (!body.startAt) details.push({ field: 'startAt', message: 'Chọn ngày bắt đầu.' });
  if (!body.endAt) details.push({ field: 'endAt', message: 'Chọn ngày kết thúc.' });
  else if (body.startAt && new Date(body.endAt) <= new Date(body.startAt)) details.push({ field: 'endAt', message: 'Ngày kết thúc phải sau ngày bắt đầu.' });
  if (details.length) invalid(details);
}
const pickPromo = (b) => ({
  code: b.code.toUpperCase().trim(),
  name: b.name.trim(),
  type: b.type,
  value: Number(b.value),
  maxDiscount: b.maxDiscount ? Number(b.maxDiscount) : null,
  minOrder: Number(b.minOrder) || 0,
  startAt: new Date(b.startAt).toISOString(),
  endAt: new Date(b.endAt).toISOString(),
  usageLimit: b.usageLimit ? Number(b.usageLimit) : null,
  active: b.active !== false,
});
route('GET', '/promotions', ({ ctx }) => {
  requireUser(ctx, ['ADMIN', 'CASHIER']);
  return [...db().promotions].reverse();
});
route('POST', '/promotions', ({ ctx, body }) => {
  const me = requireUser(ctx, ['ADMIN']);
  validatePromo(body);
  const p = { id: nextId('promotions'), ...pickPromo(body), usedCount: 0 };
  db().promotions.push(p);
  log(me, 'CREATE', 'promotion', p.id, `Tạo mã ${p.code}`);
  save();
  return p;
});
route('PUT', '/promotions/:id', ({ ctx, body, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  const pr = db().promotions.find((x) => x.id === Number(p.id)) || notFound('Khuyến mãi');
  validatePromo(body, pr.id);
  Object.assign(pr, pickPromo(body));
  log(me, 'UPDATE', 'promotion', pr.id, `Cập nhật mã ${pr.code}`);
  save();
  return pr;
});
route('DELETE', '/promotions/:id', ({ ctx, p }) => {
  const me = requireUser(ctx, ['ADMIN']);
  const d = db();
  const pr = d.promotions.find((x) => x.id === Number(p.id)) || notFound('Khuyến mãi');
  d.promotions = d.promotions.filter((x) => x !== pr);
  log(me, 'DELETE', 'promotion', pr.id, `Xóa mã ${pr.code}`);
  save();
  return { success: true };
});
route('POST', '/promotions/validate', ({ ctx, body }) => {
  requireUser(ctx);
  const r = promoDiscount(body.code, Number(body.amount) || 0);
  if (r.error) fail(422, 'PROMO_INVALID', r.error, [{ field: 'code', message: r.error }]);
  return { promotion: r.promotion, discount: r.discount };
});

/* ---------- PUBLIC (khách) ---------- */
route('GET', '/public/tables/:token', ({ p }) => {
  const t = db().tables.find((x) => x.qrToken === p.token && x.active);
  if (!t) fail(404, 'TABLE_NOT_FOUND', 'Mã QR không hợp lệ hoặc đã được thay mới.');
  const s = openSessionOfTable(t.id);
  return { table: { id: t.id, name: t.name, area: t.area, seats: t.seats }, hasActiveSession: !!s, restaurantName: config.restaurantName };
});
route('POST', '/public/sessions', ({ body }) => {
  rateLimit(`open-session:${body.qrToken}`, 10, 60);
  const d = db();
  const t = d.tables.find((x) => x.qrToken === body.qrToken && x.active);
  if (!t) fail(404, 'TABLE_NOT_FOUND', 'Mã QR không hợp lệ hoặc đã được thay mới.');
  const details = [];
  const name = String(body.customerName || '').trim();
  if (name.length < 2 || name.length > 100) details.push({ field: 'customerName', message: 'Họ tên từ 2 đến 100 ký tự.' });
  if (!isPhone(body.phone)) details.push({ field: 'phone', message: 'Số điện thoại không hợp lệ (VD: 0912345678).' });
  const gc = Number(body.guestCount || 1);
  if (!Number.isInteger(gc) || gc < 1 || gc > 50) details.push({ field: 'guestCount', message: 'Số khách từ 1 đến 50.' });
  if (details.length) invalid(details);
  const phone = String(body.phone).replace(/\s/g, '').replace(/^\+84/, '0');
  let cust = d.customers.find((c) => c.phone === phone);
  if (!cust) {
    cust = { id: nextId('customers'), fullName: name, phone, createdAt: now(), visitCount: 0, totalSpent: 0, lastVisitAt: null };
    d.customers.push(cust);
  }
  let s = openSessionOfTable(t.id);
  if (!s) {
    s = { id: nextId('sessions'), tableId: t.id, mergedTableIds: [], customerId: cust.id, customerName: name, phone, guestCount: gc, status: 'ACTIVE', token: rand(32), openedAt: now(), closedAt: null, openedBy: null };
    d.sessions.push(s);
    setTableStatus(t, 'OCCUPIED');
    log(null, 'CREATE', 'session', s.id, `Khách ${name} mở phiên bàn ${t.name}`);
  }
  save();
  emit('session.updated', sessionSummary(s), { staff: true });
  return { sessionToken: s.token, session: { ...sessionSummary(s), table: { id: t.id, name: t.name, area: t.area } } };
});
route('GET', '/public/sessions/current', ({ ctx }) => {
  const s = requireGuest(ctx);
  const t = tableById(s.tableId);
  return { ...sessionSummary(s), table: { id: t.id, name: t.name, area: t.area } };
});
route('GET', '/public/menu', () => {
  const d = db();
  const sold = soldCounts(30);
  return {
    categories: d.categories.filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder),
    items: d.menuItems.filter((m) => m.active).map((m) => ({ ...m, soldLast30Days: sold[m.id] || 0 })),
  };
});
route('GET', '/public/recommendations/best-sellers', ({ params }) => {
  const sold = soldCounts(30);
  const limit = Math.min(20, Number(params.limit) || 8);
  return db()
    .menuItems.filter((m) => m.active)
    .map((m) => ({ ...m, soldLast30Days: sold[m.id] || 0 }))
    .sort((a, b) => b.soldLast30Days - a.soldLast30Days)
    .slice(0, limit);
});
route('GET', '/public/recommendations/frequently-together', ({ params }) => {
  // Luật kết hợp đơn giản: confidence(A→B) = số phiên có cả A,B / số phiên có A
  const base = String(params.itemIds || '').split(',').map(Number).filter(Boolean);
  const limit = Math.min(12, Number(params.limit) || 6);
  if (!base.length) return [];
  const d = db();
  const bySession = {};
  d.orders.forEach((o) => {
    if (['REJECTED', 'CANCELLED'].includes(o.status)) return;
    bySession[o.sessionId] = bySession[o.sessionId] || new Set();
    o.items.forEach((i) => i.status !== 'CANCELLED' && bySession[o.sessionId].add(i.menuItemId));
  });
  const co = {};
  let support = 0;
  Object.values(bySession).forEach((set) => {
    if (!base.some((b) => set.has(b))) return;
    support++;
    set.forEach((id) => {
      if (!base.includes(id)) co[id] = (co[id] || 0) + 1;
    });
  });
  return Object.entries(co)
    .map(([id, c]) => ({ item: d.menuItems.find((m) => m.id === Number(id)), confidence: support ? c / support : 0, count: c }))
    .filter((x) => x.item && x.item.active && x.item.available)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, limit)
    .map((x) => ({ ...x.item, confidence: Math.round(x.confidence * 100) / 100, coCount: x.count }));
});
route('POST', '/public/orders', ({ ctx, body }) => {
  const s = requireGuest(ctx);
  rateLimit(`order:${s.id}`, 6, 60);
  const rows = validateCartItems(body.items);
  const o = createOrder(s, rows, { note: body.note });
  log(null, 'CREATE', 'order', o.id, `Khách gửi đơn ${o.code} (bàn ${tableById(s.tableId).name})`);
  save();
  pushOrderEvent('order.created', o);
  return decorateOrder(o);
});
route('GET', '/public/orders', ({ ctx }) => {
  const s = requireGuest(ctx);
  return ordersOf(s.id).map(decorateOrder).reverse();
});
route('POST', '/public/orders/:id/cancel', ({ ctx, p }) => {
  const s = requireGuest(ctx);
  const o = db().orders.find((x) => x.id === Number(p.id) && x.sessionId === s.id) || notFound('Đơn hàng');
  if (o.status !== 'PENDING') fail(409, 'ORDER_NOT_CANCELLABLE', 'Đơn đã được nhà hàng xác nhận, vui lòng gọi nhân viên để hủy.');
  o.status = 'CANCELLED';
  o.items.forEach((i) => {
    i.status = 'CANCELLED';
    i.cancelReason = 'Khách hủy';
    i.updatedAt = now();
  });
  log(null, 'UPDATE', 'order', o.id, `Khách hủy đơn ${o.code}`);
  save();
  pushOrderEvent('order.updated', o);
  return decorateOrder(o);
});
route('POST', '/public/order-items/:id/cancel', ({ ctx, p }) => {
  const s = requireGuest(ctx);
  const { order, item } = findItem(p.id);
  if (order.sessionId !== s.id) notFound('Món trong đơn');
  if (order.status !== 'PENDING' || item.status !== 'PENDING') fail(409, 'ITEM_NOT_CANCELLABLE', 'Món đã được xác nhận, vui lòng gọi nhân viên.');
  item.status = 'CANCELLED';
  item.cancelReason = 'Khách hủy';
  item.updatedAt = now();
  refreshOrderStatus(order);
  save();
  pushOrderEvent('order.updated', order);
  return decorateOrder(order);
});
route('POST', '/public/requests', ({ ctx, body }) => {
  const s = requireGuest(ctx);
  if (!['CALL_STAFF', 'PAYMENT'].includes(body.type)) invalid([{ field: 'type', message: 'Loại yêu cầu không hợp lệ.' }]);
  rateLimit(`request:${s.id}`, 5, 60);
  const d = db();
  if (d.requests.some((r) => r.sessionId === s.id && r.type === body.type && r.status === 'PENDING'))
    fail(409, 'REQUEST_PENDING', 'Yêu cầu của bạn đã được gửi, nhân viên sẽ đến ngay.');
  const t = tableById(s.tableId);
  const r = { id: nextId('requests'), sessionId: s.id, tableId: t.id, tableName: t.name, type: body.type, note: String(body.note || '').slice(0, 200), paymentMethod: body.paymentMethod || null, status: 'PENDING', createdAt: now(), resolvedAt: null, resolvedBy: null };
  d.requests.push(r);
  if (body.type === 'PAYMENT') {
    s.status = 'PAYMENT_REQUESTED';
    setTableStatus(t, 'PAYMENT_REQUESTED');
  }
  save();
  emit('request.created', r, { staff: true, sessionIds: [s.id] });
  return r;
});
route('GET', '/public/requests', ({ ctx }) => {
  const s = requireGuest(ctx);
  return db().requests.filter((r) => r.sessionId === s.id).reverse();
});
route('POST', '/public/reviews', ({ ctx, body }) => {
  const t0 = ctx.headers['X-Session-Token'] || ctx.headers['x-session-token'];
  const s = db().sessions.find((x) => x.token === t0);
  if (!s) fail(401, 'SESSION_INVALID', 'Phiên ăn không hợp lệ.');
  const details = [];
  ['rating', 'foodRating', 'serviceRating'].forEach((f) => {
    const v = Number(body[f]);
    if (!Number.isInteger(v) || v < 1 || v > 5) details.push({ field: f, message: 'Chọn từ 1 đến 5 sao.' });
  });
  if (body.comment && body.comment.length > 500) details.push({ field: 'comment', message: 'Tối đa 500 ký tự.' });
  if (details.length) invalid(details);
  const d = db();
  if (d.reviews.some((r) => r.sessionId === s.id)) fail(409, 'ALREADY_REVIEWED', 'Bạn đã gửi đánh giá cho lượt ăn này. Cảm ơn bạn!');
  const r = { id: nextId('reviews'), sessionId: s.id, customerName: s.customerName, tableName: placeName(s), rating: Number(body.rating), foodRating: Number(body.foodRating), serviceRating: Number(body.serviceRating), comment: (body.comment || '').trim(), createdAt: now() };
  d.reviews.push(r);
  save();
  return r;
});

/* ---------- SESSIONS / ORDERS (nhân viên) ---------- */
route('GET', '/sessions', ({ ctx, params }) => {
  requireUser(ctx);
  let list = db().sessions.filter((s) => (params.type ? (s.type || 'DINE_IN') === params.type : !isTakeaway(s)));
  if (params.status === 'OPEN' || !params.status) list = list.filter((s) => s.status !== 'CLOSED');
  else list = list.filter((s) => s.status === params.status);
  return list.map(sessionSummary).reverse();
});
route('GET', '/sessions/:id', ({ ctx, p }) => {
  requireUser(ctx);
  const s = sessionById(p.id) || notFound('Phiên bàn');
  return { ...sessionSummary(s), orders: ordersOf(s.id).map(decorateOrder).reverse(), requests: db().requests.filter((r) => r.sessionId === s.id).reverse() };
});
route('POST', '/sessions', ({ ctx, body }) => {
  const me = requireUser(ctx, ['ADMIN', 'WAITER']);
  const t = tableById(body.tableId) || notFound('Bàn');
  if (openSessionOfTable(t.id)) fail(409, 'TABLE_OCCUPIED', `Bàn ${t.name} đang có khách.`);
  const details = [];
  if (!String(body.customerName || '').trim()) details.push({ field: 'customerName', message: 'Nhập tên khách (VD: Khách lẻ).' });
  if (body.phone && !isPhone(body.phone)) details.push({ field: 'phone', message: 'Số điện thoại không hợp lệ.' });
  if (details.length) invalid(details);
  const d = db();
  let cust = body.phone ? d.customers.find((c) => c.phone === body.phone) : null;
  if (body.phone && !cust) {
    cust = { id: nextId('customers'), fullName: body.customerName.trim(), phone: body.phone, createdAt: now(), visitCount: 0, totalSpent: 0, lastVisitAt: null };
    d.customers.push(cust);
  }
  const s = { id: nextId('sessions'), tableId: t.id, mergedTableIds: [], customerId: cust?.id ?? null, customerName: body.customerName.trim(), phone: body.phone || '', guestCount: Number(body.guestCount) || 1, status: 'ACTIVE', token: rand(32), openedAt: now(), closedAt: null, openedBy: me.id };
  d.sessions.push(s);
  setTableStatus(t, 'OCCUPIED');
  log(me, 'CREATE', 'session', s.id, `Mở phiên bàn ${t.name} cho ${s.customerName}`);
  save();
  emit('session.updated', sessionSummary(s), { staff: true });
  return sessionSummary(s);
});
route('GET', '/sessions/:id/bill', ({ ctx, p, params }) => {
  requireUser(ctx, ['ADMIN', 'CASHIER', 'WAITER']);
  const s = sessionById(p.id) || notFound('Phiên bàn');
  return computeBill(s, params.promoCode);
});
route('POST', '/sessions/:id/close', ({ ctx, p }) => {
  const me = requireUser(ctx, ['ADMIN', 'CASHIER']);
  const s = sessionById(p.id) || notFound('Phiên bàn');
  if (s.status === 'CLOSED') fail(409, 'SESSION_CLOSED', 'Phiên đã kết thúc.');
  if (isTakeaway(s)) fail(409, 'TAKEAWAY_SESSION', 'Đơn mang về kết thúc khi giao món cho khách.');
  const bill = computeBill(s);
  if (bill.remaining > 0) fail(409, 'UNPAID', `Còn ${bill.remaining.toLocaleString('vi-VN')}đ chưa thanh toán.`);
  const d = db();
  s.status = 'CLOSED';
  s.closedAt = now();
  ordersOf(s.id).forEach((o) => {
    if (o.status === 'PENDING') {
      o.status = 'CANCELLED';
      o.items.forEach((i) => (i.status = 'CANCELLED'));
    } else if (o.status === 'CONFIRMED') o.status = 'COMPLETED';
  });
  d.requests.filter((r) => r.sessionId === s.id && r.status === 'PENDING').forEach((r) => {
    r.status = 'DONE';
    r.resolvedAt = now();
  });
  [s.tableId, ...s.mergedTableIds].forEach((id) => setTableStatus(tableById(id), 'AVAILABLE'));
  if (s.promoCode) {
    const pr = d.promotions.find((x) => x.code === s.promoCode);
    if (pr) pr.usedCount += 1;
  }
  const cust = d.customers.find((c) => c.id === s.customerId);
  if (cust) {
    cust.visitCount += 1;
    cust.totalSpent += bill.total;
    cust.lastVisitAt = now();
  }
  log(me, 'UPDATE', 'session', s.id, `Kết thúc phiên bàn ${bill.tableName}, tổng ${bill.total.toLocaleString('vi-VN')}đ`);
  save();
  emit('session.updated', sessionSummary(s), { staff: true, sessionIds: [s.id] });
  return sessionSummary(s);
});

route('GET', '/orders', ({ ctx, params }) => {
  requireUser(ctx);
  let list = db().orders;
  if (params.status) list = list.filter((o) => params.status.split(',').includes(o.status));
  if (params.sessionId) list = list.filter((o) => o.sessionId === Number(params.sessionId));
  if (params.today === 'true') list = list.filter((o) => dayKey(o.createdAt) === dayKey(now()));
  return list.slice(-200).map(decorateOrder).reverse();
});
route('POST', '/orders', ({ ctx, body }) => {
  const me = requireUser(ctx, ['ADMIN', 'WAITER']);
  const s = sessionById(body.sessionId) || notFound('Phiên bàn');
  if (s.status === 'CLOSED') fail(409, 'SESSION_CLOSED', 'Phiên đã kết thúc.');
  if (isTakeaway(s)) fail(409, 'TAKEAWAY_SESSION', 'Đơn mang về không gọi thêm món, hãy tạo đơn mang về mới.');
  const rows = validateCartItems(body.items);
  const o = createOrder(s, rows, { createdBy: me.id, status: 'CONFIRMED', note: body.note });
  log(me, 'CREATE', 'order', o.id, `Gọi món hộ khách: đơn ${o.code} bàn ${tableById(s.tableId).name}`);
  save();
  pushOrderEvent('order.created', o);
  return decorateOrder(o);
});
route('POST', '/orders/:id/confirm', ({ ctx, p }) => {
  const me = requireUser(ctx, ['ADMIN', 'WAITER']);
  const o = db().orders.find((x) => x.id === Number(p.id)) || notFound('Đơn hàng');
  if (o.status !== 'PENDING') fail(409, 'INVALID_STATE', 'Đơn không ở trạng thái chờ xác nhận.');
  o.status = 'CONFIRMED';
  o.confirmedBy = me.id;
  o.confirmedAt = now();
  o.items.forEach((i) => {
    if (i.status === 'PENDING') {
      i.status = 'QUEUED';
      i.updatedAt = now();
    }
  });
  log(me, 'UPDATE', 'order', o.id, `Xác nhận đơn ${o.code}`);
  save();
  pushOrderEvent('order.updated', o);
  return decorateOrder(o);
});
route('POST', '/orders/:id/reject', ({ ctx, p, body }) => {
  const me = requireUser(ctx, ['ADMIN', 'WAITER']);
  const o = db().orders.find((x) => x.id === Number(p.id)) || notFound('Đơn hàng');
  if (o.status !== 'PENDING') fail(409, 'INVALID_STATE', 'Đơn không ở trạng thái chờ xác nhận.');
  if (!String(body.reason || '').trim()) invalid([{ field: 'reason', message: 'Vui lòng nhập lý do từ chối.' }]);
  o.status = 'REJECTED';
  o.rejectReason = body.reason.trim();
  o.items.forEach((i) => {
    i.status = 'CANCELLED';
    i.cancelReason = body.reason.trim();
    i.updatedAt = now();
  });
  log(me, 'UPDATE', 'order', o.id, `Từ chối đơn ${o.code}: ${o.rejectReason}`);
  save();
  pushOrderEvent('order.updated', o);
  return decorateOrder(o);
});
route('POST', '/order-items/:id/cancel', ({ ctx, p, body }) => {
  const me = requireUser(ctx, ['ADMIN', 'WAITER']);
  const { order, item } = findItem(p.id);
  if (!['PENDING', 'QUEUED'].includes(item.status)) fail(409, 'ITEM_NOT_CANCELLABLE', 'Món đã được bếp chế biến, không thể hủy.');
  item.status = 'CANCELLED';
  item.cancelReason = String(body.reason || 'Nhân viên hủy').slice(0, 200);
  item.updatedAt = now();
  refreshOrderStatus(order);
  log(me, 'UPDATE', 'order_item', item.id, `Hủy món ${item.name} (đơn ${order.code}): ${item.cancelReason}`);
  save();
  pushOrderEvent('order.updated', order);
  return decorateOrder(order);
});
const TRANSITIONS = {
  KITCHEN: { QUEUED: ['COOKING'], COOKING: ['READY', 'QUEUED'], READY: ['COOKING'] },
  WAITER: { READY: ['SERVED'] },
  ADMIN: { QUEUED: ['COOKING'], COOKING: ['READY', 'QUEUED'], READY: ['SERVED', 'COOKING'] },
};
route('PATCH', '/order-items/:id/status', ({ ctx, p, body }) => {
  const me = requireUser(ctx, ['ADMIN', 'KITCHEN', 'WAITER']);
  const { order, item } = findItem(p.id);
  const allowed = TRANSITIONS[me.role]?.[item.status] || [];
  if (!allowed.includes(body.status)) fail(409, 'INVALID_TRANSITION', `Không thể chuyển từ ${item.status} sang ${body.status}.`);
  item.status = body.status;
  item.updatedAt = now();
  if (body.status === 'COOKING') item.startedAt = item.startedAt || now();
  if (body.status === 'READY') item.readyAt = now();
  refreshOrderStatus(order);
  save();
  emit('order_item.updated', { ...item, orderId: order.id, orderCode: order.code, ...placeFields(sessionById(order.sessionId)), sessionId: order.sessionId }, { staff: true, sessionIds: [order.sessionId] });
  return item;
});
route('GET', '/kitchen/items', ({ ctx, params }) => {
  requireUser(ctx, ['ADMIN', 'KITCHEN', 'WAITER']);
  const statuses = (params.status || 'QUEUED,COOKING,READY').split(',');
  const out = [];
  db().orders.forEach((o) => {
    if (o.status !== 'CONFIRMED') return;
    o.items.forEach((i) => {
      if (statuses.includes(i.status)) out.push({ ...i, orderId: o.id, orderCode: o.code, orderNote: o.note, ...placeFields(sessionById(o.sessionId)), sessionId: o.sessionId, orderedAt: o.confirmedAt || o.createdAt });
    });
  });
  return out.sort((a, b) => new Date(a.orderedAt) - new Date(b.orderedAt));
});
route('GET', '/requests', ({ ctx, params }) => {
  requireUser(ctx);
  let list = db().requests;
  if (params.status) list = list.filter((r) => r.status === params.status);
  return list.slice(-100).reverse();
});
route('POST', '/requests/:id/resolve', ({ ctx, p }) => {
  const me = requireUser(ctx, ['ADMIN', 'WAITER', 'CASHIER']);
  const r = db().requests.find((x) => x.id === Number(p.id)) || notFound('Yêu cầu');
  r.status = 'DONE';
  r.resolvedAt = now();
  r.resolvedBy = me.id;
  log(me, 'UPDATE', 'request', r.id, `Xử lý yêu cầu "${r.type}" bàn ${r.tableName}`);
  save();
  emit('request.resolved', r, { staff: true, sessionIds: [r.sessionId] });
  return r;
});

/* ---------- PAYMENTS ---------- */
route('POST', '/payments', ({ ctx, body }) => {
  const me = requireUser(ctx, ['ADMIN', 'CASHIER']);
  const s = sessionById(body.sessionId) || notFound('Phiên bàn');
  if (s.status === 'CLOSED') fail(409, 'SESSION_CLOSED', 'Phiên đã kết thúc.');
  if (!['CASH', 'VIETQR'].includes(body.method)) invalid([{ field: 'method', message: 'Chỉ nhận tiền mặt (CASH) hoặc chuyển khoản QR (VIETQR).' }]);
  if (body.promoCode !== undefined) {
    const sub = computeBill(s, null).subtotal;
    const r = body.promoCode ? promoDiscount(body.promoCode, sub) : { discount: 0 };
    if (r.error) fail(422, 'PROMO_INVALID', r.error, [{ field: 'promoCode', message: r.error }]);
    s.promoCode = r.promotion?.code || null;
  }
  const bill = computeBill(s);
  if (bill.pendingOrders) fail(409, 'PENDING_ORDERS', 'Còn đơn chờ xác nhận, hãy xác nhận hoặc từ chối trước khi thanh toán.');
  if (bill.total <= 0) fail(409, 'EMPTY_BILL', 'Hóa đơn chưa có món nào.');
  const amount = Math.round(Number(body.amount ?? bill.remaining));
  if (!(amount > 0) || amount > bill.remaining) invalid([{ field: 'amount', message: `Số tiền từ 1đ đến ${bill.remaining.toLocaleString('vi-VN')}đ.` }]);
  const d = db();
  d.payments.filter((x) => x.sessionId === s.id && x.status === 'PENDING').forEach((x) => (x.status = 'VOID'));
  const pay = {
    id: nextId('payments'),
    code: `HD${String(d.seq.payments).padStart(6, '0')}`,
    sessionId: s.id,
    tableName: bill.tableName,
    customerName: s.customerName,
    items: bill.items.map(({ name, price, quantity }) => ({ name, price, quantity })),
    subtotal: bill.subtotal,
    discount: bill.discount,
    promoCode: bill.promoCode,
    serviceFee: bill.serviceFee,
    vat: bill.vat,
    total: bill.total,
    amount,
    method: body.method,
    status: 'PENDING',
    splitLabel: body.splitLabel || null,
    cashierId: me.id,
    createdAt: now(),
    paidAt: null,
  };
  const st = settings();
  pay.vietqr = { bankId: st.bankId, bankName: st.bankName, accountNo: st.accountNo, accountName: st.accountName, amount, addInfo: `SMARTMENU ${pay.code}` };
  Object.assign(pay, placeFields(s));
  d.payments.push(pay);
  save();
  return pay;
});
route('POST', '/payments/:id/confirm', ({ ctx, p }) => {
  const me = requireUser(ctx, ['ADMIN', 'CASHIER']);
  const pay = db().payments.find((x) => x.id === Number(p.id)) || notFound('Thanh toán');
  if (pay.status !== 'PENDING') fail(409, 'INVALID_STATE', 'Giao dịch đã được xử lý.');
  pay.status = 'PAID';
  pay.paidAt = now();
  log(me, 'PAYMENT', 'payment', pay.id, `Thu ${pay.amount.toLocaleString('vi-VN')}đ (${pay.method}) hóa đơn ${pay.code} bàn ${pay.tableName}`);
  save();
  const s = sessionById(pay.sessionId);
  const bill = computeBill(s);
  if (isTakeaway(s) && bill.remaining <= 0) {
    // đơn mang về: thu đủ tiền mới chuyển xuống bếp
    ordersOf(s.id)
      .filter((o) => o.status === 'AWAITING_PAYMENT')
      .forEach((o) => {
        o.status = 'CONFIRMED';
        o.confirmedAt = now();
        o.confirmedBy = me.id;
        o.items.forEach((i) => {
          if (i.status === 'PENDING') {
            i.status = 'QUEUED';
            i.updatedAt = now();
          }
        });
        save();
        pushOrderEvent('order.updated', o);
      });
    s.status = 'ACTIVE';
    save();
  }
  emit('payment.completed', { paymentId: pay.id, sessionId: s.id, remaining: bill.remaining }, { staff: true, sessionIds: [s.id] });
  return { payment: pay, bill };
});
route('GET', '/payments', ({ ctx, params }) => {
  requireUser(ctx, ['ADMIN', 'CASHIER']);
  return db()
    .payments.filter((x) => ['PAID', 'REFUNDED'].includes(x.status) && (!params.status || x.status === params.status) && inRange(x.paidAt, params.from, params.to))
    .slice(-500)
    .reverse();
});
route('GET', '/invoices/:id', ({ ctx, p }) => {
  requireUser(ctx, ['ADMIN', 'CASHIER']);
  const pay = db().payments.find((x) => x.id === Number(p.id)) || notFound('Hóa đơn');
  const st = settings();
  return { ...pay, restaurant: { name: st.restaurantName, address: st.address, phone: st.phone } };
});

/* ---------- MANG VỀ (tạo tại quầy, thu tiền trước) ---------- */
function takeawayView(s) {
  const order = ordersOf(s.id)[0];
  const items = order ? order.items.filter((i) => i.status !== 'CANCELLED') : [];
  const bill = computeBill(s);
  let stage = 'AWAITING_PAYMENT';
  if (s.cancelled) stage = 'CANCELLED';
  else if (s.status === 'CLOSED') stage = 'DELIVERED';
  else if (order && order.status === 'CONFIRMED') stage = items.length && items.every((i) => ['READY', 'SERVED'].includes(i.status)) ? 'READY' : 'PREPARING';
  return {
    ...sessionSummary(s),
    stage,
    order: order ? decorateOrder(order) : null,
    readyCount: items.filter((i) => ['READY', 'SERVED'].includes(i.status)).length,
    itemCount: items.length,
    total: bill.total,
    paid: bill.paid,
    remaining: bill.remaining,
  };
}

route('POST', '/takeaway-orders', ({ ctx, body }) => {
  const me = requireUser(ctx, ['ADMIN', 'CASHIER']);
  const rows = validateCartItems(body.items);
  const details = [];
  const name = String(body.customerName || '').trim() || 'Khách mang về';
  if (name.length > 100) details.push({ field: 'customerName', message: 'Tối đa 100 ký tự.' });
  if (body.phone && !isPhone(body.phone)) details.push({ field: 'phone', message: 'Số điện thoại không hợp lệ.' });
  if (details.length) invalid(details);
  const d = db();
  const phone = body.phone ? String(body.phone).replace(/\s/g, '').replace(/^\+84/, '0') : '';
  let cust = phone ? d.customers.find((c) => c.phone === phone) : null;
  if (phone && !cust) {
    cust = { id: nextId('customers'), fullName: name, phone, createdAt: now(), visitCount: 0, totalSpent: 0, lastVisitAt: null };
    d.customers.push(cust);
  }
  // mã nhận món đánh số lại mỗi ngày: MV001, MV002...
  const today = dayKey(now());
  const countToday = d.sessions.filter((x) => isTakeaway(x) && dayKey(x.openedAt) === today).length;
  const s = { id: nextId('sessions'), type: 'TAKEAWAY', pickupCode: `MV${String(countToday + 1).padStart(3, '0')}`, tableId: null, mergedTableIds: [], customerId: cust?.id ?? null, customerName: name, phone, guestCount: 1, status: 'PAYMENT_REQUESTED', token: rand(32), openedAt: now(), closedAt: null, openedBy: me.id };
  d.sessions.push(s);
  if (body.promoCode) {
    const sub = rows.reduce((a, r) => a + r.m.price * r.qty, 0);
    const pr = promoDiscount(body.promoCode, sub);
    if (pr.error) fail(422, 'PROMO_INVALID', pr.error, [{ field: 'promoCode', message: pr.error }]);
    s.promoCode = pr.promotion.code;
  }
  const o = createOrder(s, rows, { createdBy: me.id, status: 'PENDING', note: body.note });
  o.status = 'AWAITING_PAYMENT';
  log(me, 'CREATE', 'order', o.id, `Tạo đơn mang về ${s.pickupCode} (${o.code})`);
  save();
  emit('session.updated', sessionSummary(s), { staff: true });
  return { ...takeawayView(s), bill: computeBill(s) };
});

route('GET', '/takeaway-orders', ({ ctx, params }) => {
  requireUser(ctx, ['ADMIN', 'CASHIER', 'WAITER']);
  const day = params.date || dayKey(now());
  return db()
    .sessions.filter((x) => isTakeaway(x) && (dayKey(x.openedAt) === day || x.status !== 'CLOSED'))
    .map(takeawayView)
    .reverse();
});

route('POST', '/takeaway-orders/:id/deliver', ({ ctx, p }) => {
  const me = requireUser(ctx, ['ADMIN', 'CASHIER', 'WAITER']);
  const s = sessionById(p.id);
  if (!s || !isTakeaway(s)) notFound('Đơn mang về');
  const v = takeawayView(s);
  if (v.stage !== 'READY') fail(409, 'NOT_READY', v.stage === 'AWAITING_PAYMENT' ? 'Đơn chưa thanh toán.' : v.stage === 'PREPARING' ? `Bếp mới xong ${v.readyCount}/${v.itemCount} món.` : 'Đơn đã giao hoặc đã hủy.');
  ordersOf(s.id).forEach((o) => {
    o.items.forEach((i) => {
      if (i.status === 'READY') {
        i.status = 'SERVED';
        i.servedAt = now();
        i.updatedAt = now();
      }
    });
    refreshOrderStatus(o);
  });
  s.status = 'CLOSED';
  s.closedAt = now();
  const d = db();
  if (s.promoCode) {
    const pr = d.promotions.find((x) => x.code === s.promoCode);
    if (pr) pr.usedCount += 1;
  }
  const cust = d.customers.find((c) => c.id === s.customerId);
  if (cust) {
    cust.visitCount += 1;
    cust.totalSpent += v.total;
    cust.lastVisitAt = now();
  }
  log(me, 'UPDATE', 'session', s.id, `Giao đơn mang về ${s.pickupCode} cho khách`);
  save();
  emit('session.updated', sessionSummary(s), { staff: true });
  return takeawayView(s);
});

route('POST', '/takeaway-orders/:id/cancel', ({ ctx, p, body }) => {
  const me = requireUser(ctx, ['ADMIN', 'CASHIER']);
  const s = sessionById(p.id);
  if (!s || !isTakeaway(s)) notFound('Đơn mang về');
  if (s.status === 'CLOSED') fail(409, 'SESSION_CLOSED', 'Đơn đã giao hoặc đã hủy.');
  if (computeBill(s).paid > 0) fail(409, 'PAID_ORDER', 'Đơn đã thu tiền: hãy hoàn tiền hóa đơn để hủy.');
  cancelTakeaway(s, String(body.reason || 'Khách không lấy nữa').slice(0, 200));
  log(me, 'UPDATE', 'session', s.id, `Hủy đơn mang về ${s.pickupCode}`);
  save();
  return takeawayView(s);
});

function cancelTakeaway(s, reason) {
  ordersOf(s.id).forEach((o) => {
    o.status = 'CANCELLED';
    o.items.forEach((i) => {
      if (i.status !== 'SERVED') {
        i.status = 'CANCELLED';
        i.cancelReason = reason;
        i.updatedAt = now();
      }
    });
    pushOrderEvent('order.updated', o);
  });
  db().payments.filter((x) => x.sessionId === s.id && x.status === 'PENDING').forEach((x) => (x.status = 'VOID'));
  s.status = 'CLOSED';
  s.cancelled = true;
  s.cancelReason = reason;
  s.closedAt = now();
  emit('session.updated', sessionSummary(s), { staff: true });
}

/* ---------- HOÀN TIỀN / HỦY HÓA ĐƠN ---------- */
route('POST', '/payments/:id/refund', ({ ctx, p, body }) => {
  const me = requireUser(ctx, ['ADMIN', 'CASHIER']);
  const pay = db().payments.find((x) => x.id === Number(p.id)) || notFound('Hóa đơn');
  if (pay.status !== 'PAID') fail(409, 'INVALID_STATE', pay.status === 'REFUNDED' ? 'Hóa đơn đã được hoàn tiền.' : 'Chỉ hoàn tiền hóa đơn đã thanh toán.');
  const reason = String(body.reason || '').trim();
  if (reason.length < 3) invalid([{ field: 'reason', message: 'Nhập lý do hủy / hoàn tiền (tối thiểu 3 ký tự).' }]);
  if (!['CASH', 'VIETQR'].includes(body.refundMethod || pay.method)) invalid([{ field: 'refundMethod', message: 'Phương thức hoàn không hợp lệ.' }]);
  pay.status = 'REFUNDED';
  pay.refundedAt = now();
  pay.refundReason = reason.slice(0, 200);
  pay.refundMethod = body.refundMethod || pay.method;
  pay.refundedBy = me.id;
  const s = sessionById(pay.sessionId);
  if (isTakeaway(s) && s.status !== 'CLOSED') cancelTakeaway(s, `Hoàn tiền: ${reason}`);
  else if (s?.status === 'CLOSED') {
    // phiên đã kết thúc: trừ lại chi tiêu của khách
    const cust = db().customers.find((c) => c.id === s.customerId);
    if (cust) cust.totalSpent = Math.max(0, cust.totalSpent - pay.amount);
  }
  log(me, 'PAYMENT', 'payment', pay.id, `Hoàn ${pay.amount.toLocaleString('vi-VN')}đ hóa đơn ${pay.code}: ${reason}`);
  save();
  emit('payment.completed', { paymentId: pay.id, sessionId: pay.sessionId, refunded: true }, { staff: true });
  return pay;
});

/* ---------- CÀI ĐẶT (tài khoản nhận tiền, thông tin nhà hàng) ---------- */
export const BANKS = [
  ['970436', 'Vietcombank'], ['970415', 'VietinBank'], ['970418', 'BIDV'], ['970405', 'Agribank'], ['970407', 'Techcombank'],
  ['970422', 'MB Bank'], ['970416', 'ACB'], ['970432', 'VPBank'], ['970423', 'TPBank'], ['970403', 'Sacombank'],
  ['970441', 'VIB'], ['970443', 'SHB'], ['970437', 'HDBank'], ['970448', 'OCB'], ['970426', 'MSB'],
  ['970440', 'SeABank'], ['970431', 'Eximbank'], ['970449', 'LPBank'], ['970428', 'Nam A Bank'], ['970409', 'Bac A Bank'],
];
route('GET', '/settings', ({ ctx }) => {
  requireUser(ctx);
  return settings();
});
route('PUT', '/settings', ({ ctx, body }) => {
  const me = requireUser(ctx, ['ADMIN']);
  const details = [];
  const bank = BANKS.find(([bin]) => bin === String(body.bankId));
  if (!bank) details.push({ field: 'bankId', message: 'Chọn ngân hàng.' });
  if (!/^\d{6,19}$/.test(String(body.accountNo || ''))) details.push({ field: 'accountNo', message: 'Số tài khoản gồm 6–19 chữ số.' });
  const accName = strip(String(body.accountName || '')).toUpperCase().replace(/\s+/g, ' ').trim();
  if (!/^[A-Z ]{3,50}$/.test(accName)) details.push({ field: 'accountName', message: 'Tên chủ tài khoản 3–50 ký tự, chữ không dấu.' });
  if (!String(body.restaurantName || '').trim()) details.push({ field: 'restaurantName', message: 'Nhập tên nhà hàng.' });
  if (body.phone && !/^[0-9 .+]{8,15}$/.test(body.phone)) details.push({ field: 'phone', message: 'Số điện thoại không hợp lệ.' });
  if (details.length) invalid(details);
  const d = db();
  d.settings = { bankId: bank[0], bankName: bank[1], accountNo: String(body.accountNo), accountName: accName, restaurantName: body.restaurantName.trim(), address: String(body.address || '').trim(), phone: String(body.phone || '').trim(), updatedAt: now(), updatedBy: me.username };
  log(me, 'UPDATE', 'settings', null, `Cập nhật tài khoản nhận tiền: ${bank[1]} ${body.accountNo}`);
  save();
  return d.settings;
});

/* ---------- REPORTS ---------- */
function paidIn(from, to) {
  return db().payments.filter((x) => x.status === 'PAID' && inRange(x.paidAt, from, to));
}
function revenueByDay(from, to) {
  const d = db();
  const map = {};
  for (let t = new Date(`${from}T00:00:00`); dayKey(t.toISOString()) <= to; t.setDate(t.getDate() + 1)) {
    map[dayKey(t.toISOString())] = { date: dayKey(t.toISOString()), revenue: 0, orders: 0, guests: 0 };
  }
  paidIn(from, to).forEach((p) => {
    const k = dayKey(p.paidAt);
    if (map[k]) map[k].revenue += p.amount;
  });
  d.sessions.forEach((s) => {
    if (!s.closedAt || !inRange(s.closedAt, from, to) || s.mergedInto || s.cancelled) return;
    const k = dayKey(s.closedAt);
    if (map[k]) {
      map[k].orders += 1;
      map[k].guests += s.guestCount;
    }
  });
  return Object.values(map);
}
route('GET', '/reports/summary', ({ ctx, params }) => {
  requireUser(ctx, ['ADMIN']);
  const { from, to } = params;
  const days = Math.round((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / 864e5) + 1;
  const pf = new Date(`${from}T00:00:00`);
  pf.setDate(pf.getDate() - days);
  const pt = new Date(`${from}T00:00:00`);
  pt.setDate(pt.getDate() - 1);
  const sum = (rows) => rows.reduce((a, r) => ({ revenue: a.revenue + r.revenue, orders: a.orders + r.orders, guests: a.guests + r.guests }), { revenue: 0, orders: 0, guests: 0 });
  const cur = sum(revenueByDay(from, to));
  const prev = sum(revenueByDay(dayKey(pf.toISOString()), dayKey(pt.toISOString())));
  const pct = (a, b) => (b ? Math.round(((a - b) / b) * 1000) / 10 : null);
  const reviews = db().reviews.filter((r) => inRange(r.createdAt, from, to));
  return {
    revenue: cur.revenue,
    bills: cur.orders,
    guests: cur.guests,
    avgBill: cur.orders ? Math.round(cur.revenue / cur.orders) : 0,
    avgRating: reviews.length ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10 : null,
    change: { revenue: pct(cur.revenue, prev.revenue), bills: pct(cur.orders, prev.orders), guests: pct(cur.guests, prev.guests) },
    activeTables: db().sessions.filter((s) => s.status !== 'CLOSED').length,
  };
});
route('GET', '/reports/revenue', ({ ctx, params }) => {
  requireUser(ctx, ['ADMIN']);
  return revenueByDay(params.from, params.to);
});
route('GET', '/reports/top-items', ({ ctx, params }) => {
  requireUser(ctx, ['ADMIN']);
  const map = {};
  db().orders.forEach((o) => {
    if (['REJECTED', 'CANCELLED', 'PENDING'].includes(o.status) || !inRange(o.createdAt, params.from, params.to)) return;
    o.items.forEach((i) => {
      if (i.status === 'CANCELLED') return;
      map[i.menuItemId] = map[i.menuItemId] || { menuItemId: i.menuItemId, name: i.name, quantity: 0, revenue: 0 };
      map[i.menuItemId].quantity += i.quantity;
      map[i.menuItemId].revenue += i.quantity * i.price;
    });
  });
  return Object.values(map)
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, Number(params.limit) || 10);
});
route('GET', '/reports/peak-hours', ({ ctx, params }) => {
  requireUser(ctx, ['ADMIN']);
  const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, sessions: 0, guests: 0 }));
  const heat = Array.from({ length: 7 }, (_, dow) => ({ dow, hours: Array(24).fill(0) }));
  db().sessions.forEach((s) => {
    if (s.mergedInto || !inRange(s.openedAt, params.from, params.to)) return;
    const d = new Date(s.openedAt);
    hours[d.getHours()].sessions += 1;
    hours[d.getHours()].guests += s.guestCount;
    heat[d.getDay()].hours[d.getHours()] += 1;
  });
  return { hours: hours.filter((h) => h.hour >= 9 && h.hour <= 23), heatmap: heat };
});
route('GET', '/reports/forecast', ({ ctx, params }) => {
  requireUser(ctx, ['ADMIN']);
  const days = Math.min(30, Number(params.days) || 7);
  const to = new Date();
  to.setDate(to.getDate() - 1);
  const from = new Date(to);
  from.setDate(from.getDate() - 41);
  const history = revenueByDay(dayKey(from.toISOString()), dayKey(to.toISOString()));
  return {
    method: 'Hồi quy tuyến tính + hệ số mùa vụ theo thứ (khoảng tin cậy 80%)',
    history,
    revenue: forecastSeries(history, days, 'revenue'),
    guests: forecastSeries(history, days, 'guests'),
  };
});
route('GET', '/customers', ({ ctx, params }) => {
  requireUser(ctx, ['ADMIN']);
  let list = db().customers.filter((c) => c.visitCount > 0 || c.lastVisitAt);
  if (params.q) list = list.filter((c) => strip(`${c.fullName} ${c.phone}`).includes(strip(params.q)));
  const sort = params.sort || 'lastVisitAt';
  list = [...list].sort((a, b) => (sort === 'totalSpent' ? b.totalSpent - a.totalSpent : sort === 'visitCount' ? b.visitCount - a.visitCount : String(b.lastVisitAt).localeCompare(String(a.lastVisitAt))));
  return paginate(list, params);
});
route('GET', '/customers/:id/orders', ({ ctx, p }) => {
  requireUser(ctx, ['ADMIN']);
  const c = db().customers.find((x) => x.id === Number(p.id)) || notFound('Khách hàng');
  const sessions = db().sessions.filter((s) => s.customerId === c.id).reverse().slice(0, 50);
  return {
    customer: c,
    sessions: sessions.map((s) => ({ ...sessionSummary(s), items: ordersOf(s.id).flatMap((o) => o.items.filter((i) => i.status !== 'CANCELLED')) })),
  };
});
route('GET', '/reviews', ({ ctx, params }) => {
  requireUser(ctx, ['ADMIN']);
  let list = [...db().reviews].reverse();
  if (params.rating) list = list.filter((r) => r.rating === Number(params.rating));
  if (params.q) list = list.filter((r) => strip(`${r.comment} ${r.customerName}`).includes(strip(params.q)));
  return paginate(list, params);
});
route('GET', '/reviews/stats', ({ ctx }) => {
  requireUser(ctx, ['ADMIN']);
  const list = db().reviews;
  const avg = (k) => (list.length ? Math.round((list.reduce((a, r) => a + r[k], 0) / list.length) * 10) / 10 : 0);
  const distribution = [5, 4, 3, 2, 1].map((star) => ({ star, count: list.filter((r) => r.rating === star).length }));
  const byWeek = {};
  list.forEach((r) => {
    const d = new Date(r.createdAt);
    d.setDate(d.getDate() - d.getDay());
    const k = dayKey(d.toISOString());
    byWeek[k] = byWeek[k] || { week: k, sum: 0, count: 0 };
    byWeek[k].sum += r.rating;
    byWeek[k].count += 1;
  });
  return {
    total: list.length,
    avgRating: avg('rating'),
    avgFood: avg('foodRating'),
    avgService: avg('serviceRating'),
    distribution,
    trend: Object.values(byWeek).sort((a, b) => a.week.localeCompare(b.week)).map((w) => ({ week: w.week, avg: Math.round((w.sum / w.count) * 10) / 10, count: w.count })),
  };
});
route('GET', '/activity-logs', ({ ctx, params }) => {
  requireUser(ctx, ['ADMIN']);
  let list = db().logs;
  if (params.action) list = list.filter((l) => l.action === params.action);
  if (params.q) list = list.filter((l) => strip(`${l.username} ${l.detail} ${l.entity}`).includes(strip(params.q)));
  if (params.from || params.to) list = list.filter((l) => inRange(l.createdAt, params.from, params.to));
  return paginate(list, params);
});

/* ================= dispatcher ================= */
export async function handle({ method, url, params, body, rawBody, headers }) {
  const path = url.split('?')[0].replace(/\/+$/, '');
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = path.match(r.re);
    if (!m) continue;
    const p = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    try {
      rateLimit(`global:${headers.Authorization || headers['X-Session-Token'] || 'anon'}`, 300, 60);
      const out = await r.handler({ ctx: { headers }, params: params || {}, body: body || {}, rawBody, p });
      const payload = out && out.meta && out.data ? out : { data: out };
      return { status: method === 'POST' && !path.includes('/login') ? 201 : 200, data: payload };
    } catch (e) {
      if (e instanceof HttpErr) {
        return { status: e.status, headers: e.headers, data: { error: { code: e.code, message: e.message, details: e.details || [] } } };
      }
      console.error('[mock] lỗi server', e);
      return { status: 500, data: { error: { code: 'INTERNAL_ERROR', message: 'Máy chủ gặp sự cố.' } } };
    }
  }
  return { status: 404, data: { error: { code: 'ROUTE_NOT_FOUND', message: `Không có API ${method} ${path}` } } };
}
