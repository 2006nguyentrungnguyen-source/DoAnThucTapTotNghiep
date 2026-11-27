# SmartMenu – Frontend hệ thống menu điện tử & gọi món thông minh

React 18 + Vite. Chạy ngay **không cần backend** nhờ backend giả lập trong trình duyệt (mock API + WebSocket giả lập qua BroadcastChannel), đồng thời là **hợp đồng chuẩn** để nhóm backend cài đặt (OpenAPI, ERD MySQL, đặc tả WebSocket trong `docs/`).

## Chạy thử

```bash
npm install
cp .env.example .env        # mặc định VITE_USE_MOCK=true
npm run dev                 # http://localhost:5173
```

Mở nhiều tab để thấy thời gian thực:

| Tab | Đường dẫn | Tài khoản |
|---|---|---|
| Khách (nên bật chế độ điện thoại F12) | `/scan` → chọn bàn | nhập tên + SĐT |
| Phục vụ | `/login` | `phucvu1` / `Phucvu@123` |
| Bếp | `/login` (cửa sổ ẩn danh khác) | `bep1` / `Bep@1234` |
| Thu ngân | `/login` | `thungan1` / `Thungan@123` |
| Quản lý | `/login` | `admin` / `Admin@123` |

> Tài khoản nhân viên lưu ở localStorage nên các tab cùng trình duyệt dùng chung một người đăng nhập. Để mở đồng thời nhiều vai trò, dùng `admin` (truy cập mọi màn hình) hoặc dùng thêm cửa sổ ẩn danh/trình duyệt khác. Phiên của khách lưu theo từng tab.
> Trang chủ có nút **Khôi phục dữ liệu demo**.

## Chuyển sang backend thật

```env
VITE_USE_MOCK=false
VITE_API_BASE_URL=https://api.your-domain.com/api/v1
VITE_WS_URL=wss://api.your-domain.com/ws
VITE_VIETQR_BANK_ID=970436
VITE_VIETQR_ACCOUNT_NO=0123456789
VITE_VIETQR_ACCOUNT_NAME=NHA HANG SMARTMENU
```
Không cần sửa code giao diện. Xem **[docs/BACKEND_GUIDE.md](docs/BACKEND_GUIDE.md)**.

## Chức năng

| Nhóm | Màn hình / tính năng |
|---|---|
| 1. Xác thực & phân quyền | Đăng nhập JWT, tự refresh token, route guard theo vai trò (`guards/`), trang 403, quản lý nhân viên (thêm/sửa/khóa/đặt lại mật khẩu), đổi mật khẩu |
| 2. Dữ liệu nền | Danh mục, món (ảnh, nhãn, báo hết), bàn + sinh/in/tạo lại mã QR, khuyến mãi; validation 2 lớp (client + lỗi 422 từ server gắn vào ô nhập), xử lý lỗi chung, thông báo 429, dữ liệu demo 45 ngày |
| 3. Khách gọi món | Quét QR → nhập họ tên, SĐT → thực đơn mobile-first, tìm kiếm không dấu, giỏ hàng có ghi chú từng món, gửi đơn, theo dõi trạng thái từng món realtime, hủy món/đơn khi chờ xác nhận, lịch sử đơn trong phiên |
| 4. Tương tác tại bàn | Gọi nhân viên, yêu cầu thanh toán (chọn hình thức), gửi đánh giá 3 tiêu chí |
| 5. Phục vụ | Sơ đồ bàn theo khu vực, đơn mới + yêu cầu realtime, xác nhận/từ chối (lý do), hủy món, gọi món hộ, mở bàn cho khách vãng lai, gộp/chuyển/tách bàn, âm thanh + huy hiệu + tiêu đề tab, tự kết nối lại khi mất mạng |
| 6. Bếp | Kitchen display 3 cột, đổi trạng thái món, cảnh báo món trễ ≥ 15 phút, báo hết món (cập nhật thực đơn khách tức thì), toàn màn hình |
| 7. Thanh toán | Chỉ **tiền mặt** hoặc **chuyển khoản QR**. Tính tiền (phí phục vụ 5%, VAT 8%), áp mã khuyến mãi, tách bill (chia đều / theo món / số tiền tùy chọn), VietQR EMVCo đúng số tiền hiện trên màn hình và **in trên phiếu thanh toán**, tiền thối, xác nhận, kết thúc phiên, in / in lại hóa đơn 80mm, lịch sử hóa đơn, **hủy hóa đơn / hoàn tiền** có lý do |
| 7b. Đơn mang về | Tạo đơn tại quầy, **thu tiền trước** rồi mới chuyển xuống bếp, mã nhận món MV001…, theo dõi bếp làm, **giao món** cho khách, hủy đơn chưa thu |
| 7c. Cài đặt | Quản lý chọn ngân hàng, số tài khoản, tên chủ tài khoản nhận tiền (xem trước mã QR) và thông tin in trên hóa đơn |
| 8. Gợi ý thông minh | Mục "Bán chạy" (top 30 ngày), "Thường được gọi cùng" trong chi tiết món và giỏ hàng (luật kết hợp, % khách gọi kèm) |
| 9. Báo cáo & dự báo | Dashboard doanh thu theo ngày, món bán chạy, giờ cao điểm + heatmap thứ × giờ, so sánh kỳ trước; dự báo doanh thu & lượt khách 7/14/30 ngày có khoảng tin cậy; khách hàng + lịch sử đặt món; thống kê đánh giá; nhật ký hoạt động; xuất CSV/Excel |
| 10. Phân tích & thiết kế | `docs/`: Use Case, ERD MySQL, Swagger, WebSocket, wireframe 4 giao diện, triển khai, tối ưu truy vấn, dàn ý báo cáo |

## Cấu trúc thư mục

```
src/
├─ api/            client.js (axios, JWT, refresh, chuẩn hóa lỗi) · index.js (toàn bộ endpoint) · storage.js
├─ mock/           seed.js (dữ liệu demo) · db.js (localStorage + kênh WS) · server.js (backend tham chiếu) · adapter.js
├─ realtime/       socket.js (WebSocket + heartbeat + reconnect backoff)
├─ store/          AuthContext · GuestContext (phiên + giỏ) · StaffNotifyContext (chuông, huy hiệu) · Toast · Theme
├─ guards/         RequireAuth (vai trò) · RequireGuest
├─ hooks/          useAsync · useForm · useRealtime · useInterval
├─ layouts/        StaffLayout (sidebar theo vai trò) · CustomerLayout (mobile, bottom nav)
├─ components/     ui/ (Button, Input, Modal, Badge, Stars, …) · Invoice · ConnectionBanner
├─ pages/
│  ├─ auth/        Login · Forbidden · NotFound · Profile
│  ├─ customer/    ScanHelp · ScanEntry · MenuPage · DishModal · CartPage · MyOrders · ReviewPage
│  ├─ waiter/      WaiterBoard · TableDetail · OrderCard · WaiterOrders · WaiterRequests · PlaceOrder
│  ├─ kitchen/     KitchenBoard · Availability
│  ├─ cashier/     CashierHome · Checkout · InvoiceHistory · TakeawayList · TakeawayNew
│  └─ admin/       Dashboard · Forecast · Categories · MenuItems · Tables · Promotions · Staff · Customers · Reviews · ActivityLogs · Settings
├─ utils/          format · validators · vietqr (EMVCo) · exporter (CSV/XLSX) · forecast · sound · placeholder
└─ styles/         tokens.css (design tokens sáng/tối) · global.css · layout.css
docs/
├─ BACKEND_GUIDE.md · DEPLOYMENT.md
├─ api/            openapi.yaml · websocket.md
├─ database/       schema.sql · seed.sql · erd.md
└─ analysis/       use-cases.md · wireframes.md
```

## Bản đồ route

| Route | Vai trò |
|---|---|
| `/`, `/login`, `/403` | công khai |
| `/scan`, `/t/:qrToken` | khách |
| `/menu`, `/cart`, `/orders`, `/review` | khách đã mở phiên |
| `/waiter`, `/waiter/orders`, `/waiter/requests`, `/waiter/order-for/:sessionId` | WAITER, ADMIN |
| `/kitchen`, `/kitchen/availability` | KITCHEN, ADMIN |
| `/cashier`, `/cashier/:sessionId`, `/cashier/history`, `/cashier/takeaway`, `/cashier/takeaway/new`, `/cashier/takeaway/:id` | CASHIER, ADMIN |
| `/admin/*` | ADMIN |

## Build & deploy

`npm run build` → `dist/`. Đã kèm `vercel.json` và `public/_redirects` (Netlify) cho SPA. Chi tiết Nginx/Docker: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
