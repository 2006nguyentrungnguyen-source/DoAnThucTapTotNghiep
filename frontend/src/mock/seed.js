// Dữ liệu demo. Backend nên có script seed tương đương (xem docs/database/seed.sql).

import { dishImage } from '../utils/placeholder';

export { dishImage };

const rnd = (seed) => {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
};

const token = (r, len = 10) =>
  Array.from({ length: len }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(r() * 31)]).join('');

export const INGREDIENTS = {
  'Gỏi cuốn tôm thịt': ['Tôm sú', 'Thịt ba chỉ', 'Bánh tráng', 'Bún tươi', 'Rau sống', 'Tương đậu phộng'],
  'Chả giò hải sản': ['Tôm', 'Mực', 'Bánh tráng rế', 'Khoai môn', 'Nấm mèo', 'Nước mắm chua ngọt'],
  'Nộm ngó sen tôm': ['Ngó sen', 'Tôm', 'Thịt heo', 'Cà rốt', 'Rau thơm', 'Đậu phộng rang'],
  'Súp cua': ['Thịt cua', 'Trứng cút', 'Nấm tuyết', 'Bắp non', 'Trứng gà'],
  'Phở bò tái lăn': ['Bánh phở', 'Bò thăn', 'Nước dùng xương bò', 'Gừng', 'Tỏi', 'Hành lá', 'Quế, hồi'],
  'Bún chả Hà Nội': ['Bún tươi', 'Thịt ba chỉ nướng', 'Chả viên', 'Đu đủ xanh', 'Rau sống', 'Nước chấm chua ngọt'],
  'Cơm tấm sườn bì chả': ['Cơm tấm', 'Sườn heo', 'Bì heo', 'Chả trứng', 'Mỡ hành', 'Đồ chua'],
  'Bò lúc lắc': ['Bò Úc', 'Ớt chuông', 'Hành tây', 'Khoai tây chiên', 'Bơ', 'Tiêu đen'],
  'Cá kho tộ': ['Cá basa', 'Nước màu dừa', 'Tiêu xanh', 'Hành tím', 'Ớt'],
  'Gà nướng mật ong': ['Gà ta', 'Mật ong', 'Sả', 'Tỏi', 'Muối ớt xanh'],
  'Cơm chiên hải sản': ['Cơm', 'Tôm', 'Mực', 'Trứng gà', 'Đậu Hà Lan', 'Cà rốt'],
  'Lẩu Thái hải sản': ['Tôm', 'Mực', 'Nghêu', 'Cá', 'Nấm', 'Sả, lá chanh, riềng', 'Rau ăn kèm', 'Bún'],
  'Lẩu gà lá é': ['Gà ta', 'Lá é Đà Lạt', 'Măng chua', 'Nấm', 'Bún tươi'],
  'Lẩu bò nhúng giấm': ['Bò thăn', 'Nước giấm dừa', 'Bánh tráng', 'Rau rừng', 'Mắm nêm'],
  'Trà đá': ['Trà xanh', 'Đá'],
  'Trà tắc': ['Trà xanh', 'Tắc', 'Mật ong', 'Đá'],
  'Cà phê sữa đá': ['Cà phê Robusta', 'Sữa đặc', 'Đá'],
  'Nước ép cam': ['Cam sành', 'Đá'],
  'Bia Sài Gòn': ['Bia chai 330ml'],
  'Coca-Cola': ['Lon 330ml'],
  'Chè khúc bạch': ['Khúc bạch phô mai', 'Nhãn', 'Hạnh nhân lát', 'Nước đường phèn'],
  'Bánh flan caramel': ['Trứng gà', 'Sữa tươi', 'Caramel'],
  'Kem dừa': ['Kem dừa', 'Trái dừa', 'Đậu phộng rang', 'Thạch dừa'],
};

export function buildSeed() {
  const r = rnd(20261124);
  const now = new Date();

  const users = [
    { id: 1, username: 'admin', password: 'Admin@123', fullName: 'Nguyễn Minh Quân', phone: '0901000001', email: 'admin@smartmenu.vn', role: 'ADMIN', active: true },
    { id: 2, username: 'phucvu1', password: 'Phucvu@123', fullName: 'Trần Thu Hà', phone: '0901000002', email: 'ha.tran@smartmenu.vn', role: 'WAITER', active: true },
    { id: 3, username: 'phucvu2', password: 'Phucvu@123', fullName: 'Lê Văn Phúc', phone: '0901000003', email: 'phuc.le@smartmenu.vn', role: 'WAITER', active: true },
    { id: 4, username: 'bep1', password: 'Bep@1234', fullName: 'Phạm Đức Thắng', phone: '0901000004', email: 'thang.pham@smartmenu.vn', role: 'KITCHEN', active: true },
    { id: 5, username: 'thungan1', password: 'Thungan@123', fullName: 'Võ Ngọc Lan', phone: '0901000005', email: 'lan.vo@smartmenu.vn', role: 'CASHIER', active: true },
    { id: 6, username: 'phucvu3', password: 'Phucvu@123', fullName: 'Đặng Hoài Nam', phone: '0901000006', email: 'nam.dang@smartmenu.vn', role: 'WAITER', active: false },
  ].map((u) => ({ ...u, createdAt: new Date(now.getTime() - 90 * 864e5).toISOString(), lastLoginAt: null }));

  const categories = [
    { id: 1, name: 'Khai vị', description: 'Món nhẹ mở đầu bữa ăn', sortOrder: 1, active: true },
    { id: 2, name: 'Món chính', description: 'Cơm, phở, bún, món nướng', sortOrder: 2, active: true },
    { id: 3, name: 'Lẩu', description: 'Lẩu cho 2–4 người', sortOrder: 3, active: true },
    { id: 4, name: 'Đồ uống', description: 'Nước, trà, bia', sortOrder: 4, active: true },
    { id: 5, name: 'Tráng miệng', description: 'Chè, kem, bánh', sortOrder: 5, active: true },
  ];

  const raw = [
    [1, 'Gỏi cuốn tôm thịt', 55000, 'Bánh tráng cuốn tôm, thịt luộc, bún, rau sống, chấm tương đậu phộng.', ['healthy']],
    [1, 'Chả giò hải sản', 69000, 'Chả giò giòn nhân tôm mực, ăn kèm rau và nước mắm chua ngọt.', []],
    [1, 'Nộm ngó sen tôm', 79000, 'Ngó sen giòn trộn tôm, thịt, rau thơm và đậu phộng.', ['healthy']],
    [1, 'Súp cua', 45000, 'Súp cua trứng cút, nấm tuyết.', []],
    [2, 'Phở bò tái lăn', 75000, 'Nước dùng hầm xương 12 tiếng, bò tái lăn gừng tỏi.', ['signature']],
    [2, 'Bún chả Hà Nội', 70000, 'Chả viên, chả miếng nướng than hoa, nước chấm chua ngọt.', ['signature']],
    [2, 'Cơm tấm sườn bì chả', 65000, 'Sườn nướng mật ong, bì, chả trứng, mỡ hành.', []],
    [2, 'Bò lúc lắc', 145000, 'Bò Úc xào lửa lớn với ớt chuông, hành tây, ăn kèm khoai tây.', []],
    [2, 'Cá kho tộ', 120000, 'Cá basa kho tộ đất, nước màu dừa, tiêu xanh.', []],
    [2, 'Gà nướng mật ong', 155000, 'Nửa con gà ta nướng mật ong, muối ớt xanh.', ['spicy']],
    [2, 'Cơm chiên hải sản', 85000, 'Cơm chiên trứng, tôm, mực, đậu Hà Lan.', []],
    [3, 'Lẩu Thái hải sản', 329000, 'Lẩu chua cay kiểu Thái: tôm, mực, nghêu, cá, nấm, rau.', ['spicy', 'signature']],
    [3, 'Lẩu gà lá é', 299000, 'Gà ta, lá é Đà Lạt, măng, bún tươi.', []],
    [3, 'Lẩu bò nhúng giấm', 349000, 'Bò thăn nhúng giấm, cuốn bánh tráng, rau rừng.', []],
    [4, 'Trà đá', 5000, 'Trà xanh đá.', []],
    [4, 'Trà tắc', 25000, 'Trà xanh tắc mật ong.', []],
    [4, 'Cà phê sữa đá', 35000, 'Robusta Đắk Lắk pha phin.', []],
    [4, 'Nước ép cam', 45000, 'Cam sành vắt tươi.', ['healthy']],
    [4, 'Bia Sài Gòn', 25000, 'Chai 330ml.', []],
    [4, 'Coca-Cola', 20000, 'Lon 330ml.', []],
    [5, 'Chè khúc bạch', 39000, 'Khúc bạch phô mai, nhãn, hạnh nhân.', []],
    [5, 'Bánh flan caramel', 29000, 'Flan trứng gà, caramel đắng nhẹ.', []],
    [5, 'Kem dừa', 45000, 'Kem dừa trong trái dừa, đậu phộng rang.', []],
  ];
  const menuItems = raw.map(([categoryId, name, price, description, tags], i) => ({
    id: i + 1,
    categoryId,
    name,
    price,
    description,
    tags,
    ingredients: INGREDIENTS[name] || [],
    imageUrl: dishImage(name, i),
    available: !(name === 'Lẩu bò nhúng giấm'),
    active: true,
    prepMinutes: categoryId === 4 ? 3 : categoryId === 3 ? 15 : 10 + (i % 3) * 3,
    createdAt: new Date(now.getTime() - 80 * 864e5).toISOString(),
  }));

  const areas = ['Tầng 1', 'Tầng 1', 'Tầng 1', 'Tầng 1', 'Tầng 1', 'Tầng 1', 'Tầng 2', 'Tầng 2', 'Tầng 2', 'Tầng 2', 'Sân vườn', 'Sân vườn'];
  const tables = areas.map((area, i) => ({
    id: i + 1,
    name: `B${String(i + 1).padStart(2, '0')}`,
    area,
    seats: [2, 4, 4, 6, 4, 2, 4, 8, 4, 6, 4, 4][i],
    qrToken: token(r),
    status: 'AVAILABLE',
    active: true,
  }));

  const promotions = [
    { id: 1, code: 'CHAOMUNG10', name: 'Chào mừng khách mới', type: 'PERCENT', value: 10, maxDiscount: 50000, minOrder: 200000, startAt: new Date(now.getTime() - 30 * 864e5).toISOString(), endAt: new Date(now.getTime() + 60 * 864e5).toISOString(), usageLimit: 500, usedCount: 87, active: true },
    { id: 2, code: 'GIAM50K', name: 'Giảm 50.000đ cho hóa đơn từ 500.000đ', type: 'FIXED', value: 50000, maxDiscount: null, minOrder: 500000, startAt: new Date(now.getTime() - 10 * 864e5).toISOString(), endAt: new Date(now.getTime() + 20 * 864e5).toISOString(), usageLimit: 200, usedCount: 34, active: true },
    { id: 3, code: 'TET2026', name: 'Khuyến mãi Tết', type: 'PERCENT', value: 15, maxDiscount: 100000, minOrder: 300000, startAt: '2026-01-20T00:00:00.000Z', endAt: '2026-02-15T23:59:59.000Z', usageLimit: 1000, usedCount: 612, active: false },
  ];

  /* ---- Lịch sử 45 ngày để báo cáo, gợi ý, dự báo có dữ liệu ---- */
  const firstNames = ['An', 'Bình', 'Chi', 'Dũng', 'Giang', 'Hải', 'Hương', 'Khoa', 'Linh', 'Mai', 'Nam', 'Ngọc', 'Phong', 'Quỳnh', 'Sơn', 'Tâm', 'Thảo', 'Trang', 'Tuấn', 'Vy'];
  const lastNames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Võ', 'Đặng', 'Bùi', 'Đỗ'];
  const customers = Array.from({ length: 80 }, (_, i) => ({
    id: i + 1,
    fullName: `${lastNames[Math.floor(r() * 10)]} ${['Văn', 'Thị', 'Minh', 'Ngọc', 'Hoàng'][Math.floor(r() * 5)]} ${firstNames[Math.floor(r() * 20)]}`,
    phone: `09${String(10000000 + Math.floor(r() * 89999999))}`,
    createdAt: null,
    visitCount: 0,
    totalSpent: 0,
    lastVisitAt: null,
  }));

  // cặp món hay gọi cùng nhau => dữ liệu cho gợi ý
  const combos = [
    [12, 19, 19, 1],
    [5, 15, 4],
    [6, 2, 15],
    [7, 16],
    [13, 19, 3],
    [8, 11, 18],
    [10, 19, 22],
    [9, 7, 15],
  ];

  const sessions = [];
  const orders = [];
  const payments = [];
  const reviews = [];
  let sid = 1;
  let oid = 1;
  let iid = 1;
  let pid = 1;
  let rid = 1;
  const hourWeights = [11, 11, 12, 12, 12, 13, 13, 17, 18, 18, 19, 19, 19, 20, 20, 21];

  for (let d = 45; d >= 1; d--) {
    const day = new Date(now);
    day.setDate(day.getDate() - d);
    const dow = day.getDay();
    const base = 14 + Math.floor((45 - d) / 6);
    const count = Math.round(base * (dow === 0 || dow === 6 ? 1.45 : dow === 5 ? 1.2 : 1) * (0.85 + r() * 0.3));
    for (let k = 0; k < count; k++) {
      const hour = hourWeights[Math.floor(r() * hourWeights.length)];
      const opened = new Date(day);
      opened.setHours(hour, Math.floor(r() * 60), 0, 0);
      const closed = new Date(opened.getTime() + (45 + r() * 60) * 60000);
      const table = tables[Math.floor(r() * tables.length)];
      const cust = customers[Math.floor(r() * customers.length)];
      const guestCount = 1 + Math.floor(r() * Math.min(6, table.seats));
      const combo = combos[Math.floor(r() * combos.length)];
      const ids = [...combo];
      const extra = Math.floor(r() * 3);
      for (let e = 0; e < extra; e++) ids.push(1 + Math.floor(r() * menuItems.length));
      const counts = {};
      ids.forEach((id) => (counts[id] = (counts[id] || 0) + 1));
      const items = Object.entries(counts).map(([id, qty]) => {
        const m = menuItems[Number(id) - 1];
        return { id: iid++, menuItemId: m.id, name: m.name, price: m.price, quantity: qty * (m.categoryId === 4 ? Math.max(1, Math.floor(guestCount / 2)) : 1), note: '', status: 'SERVED', updatedAt: closed.toISOString() };
      });
      const subtotal = items.reduce((s, it) => s + it.price * it.quantity, 0);
      const serviceFee = Math.round(subtotal * 0.05);
      const vat = Math.round((subtotal + serviceFee) * 0.08);
      const total = subtotal + serviceFee + vat;
      const s = { id: sid, tableId: table.id, mergedTableIds: [], customerId: cust.id, customerName: cust.fullName, phone: cust.phone, guestCount, status: 'CLOSED', token: `hist${sid}`, openedAt: opened.toISOString(), closedAt: closed.toISOString(), openedBy: null };
      sessions.push(s);
      orders.push({ id: oid, code: `DH${String(oid).padStart(6, '0')}`, sessionId: sid, tableId: table.id, createdBy: null, status: 'COMPLETED', note: '', createdAt: new Date(opened.getTime() + 5 * 60000).toISOString(), items });
      payments.push({ id: pid, code: `HD${String(pid).padStart(6, '0')}`, sessionId: sid, tableName: table.name, customerName: cust.fullName, items: items.map(({ name, price, quantity }) => ({ name, price, quantity })), subtotal, discount: 0, promoCode: null, serviceFee, vat, total, amount: total, method: r() > 0.45 ? 'VIETQR' : 'CASH', status: 'PAID', splitLabel: null, cashierId: 5, createdAt: closed.toISOString(), paidAt: closed.toISOString() });
      cust.visitCount += 1;
      cust.totalSpent += total;
      cust.createdAt = cust.createdAt || opened.toISOString();
      cust.lastVisitAt = closed.toISOString();
      if (r() < 0.28) {
        const rating = r() < 0.7 ? 5 : r() < 0.6 ? 4 : r() < 0.6 ? 3 : 2;
        const comments = {
          5: ['Món ngon, phục vụ nhanh!', 'Lẩu Thái tuyệt vời, sẽ quay lại.', 'Không gian đẹp, nhân viên thân thiện.', 'Gọi món bằng QR tiện thật.'],
          4: ['Đồ ăn ngon, hơi đông vào giờ trưa.', 'Ổn, giá hợp lý.', 'Phở ngon, nước dùng đậm.'],
          3: ['Món ra hơi chậm.', 'Bình thường, cần cải thiện tốc độ.'],
          2: ['Chờ món lâu quá, gần 30 phút.', 'Món hơi mặn.'],
        }[rating];
        reviews.push({ id: rid++, sessionId: sid, customerName: cust.fullName, tableName: table.name, rating, foodRating: Math.min(5, rating + (r() > 0.6 ? 0 : 0)), serviceRating: Math.max(1, rating - (r() > 0.7 ? 1 : 0)), comment: comments[Math.floor(r() * comments.length)], createdAt: closed.toISOString() });
      }
      sid++;
      oid++;
      pid++;
    }
  }

  const logs = [
    { id: 1, userId: 1, username: 'admin', action: 'LOGIN', entity: 'auth', entityId: null, detail: 'Đăng nhập hệ thống', ip: '192.168.1.10', createdAt: new Date(now.getTime() - 3 * 3600e3).toISOString() },
    { id: 2, userId: 1, username: 'admin', action: 'UPDATE', entity: 'menu_item', entityId: 14, detail: 'Đánh dấu hết món: Lẩu bò nhúng giấm', ip: '192.168.1.10', createdAt: new Date(now.getTime() - 2.5 * 3600e3).toISOString() },
    { id: 3, userId: 1, username: 'admin', action: 'CREATE', entity: 'promotion', entityId: 2, detail: 'Tạo mã GIAM50K', ip: '192.168.1.10', createdAt: new Date(now.getTime() - 2 * 3600e3).toISOString() },
  ];

  return {
    version: 3,
    settings: { bankId: '970436', bankName: 'Vietcombank', accountNo: '0123456789', accountName: 'NHA HANG SMARTMENU', restaurantName: 'Nhà hàng SmartMenu', address: '123 Lê Lợi, Quận 1, TP.HCM', phone: '028 3822 0000', updatedAt: null, updatedBy: null },
    users,
    categories,
    menuItems,
    tables,
    promotions,
    customers,
    sessions,
    orders,
    requests: [],
    reviews,
    payments,
    logs,
    refreshTokens: [],
    seq: { users: 7, categories: 6, menuItems: menuItems.length + 1, tables: 13, promotions: 4, customers: 81, sessions: sid, orders: oid, items: iid, requests: 1, reviews: rid, payments: pid, logs: 4 },
  };
}
