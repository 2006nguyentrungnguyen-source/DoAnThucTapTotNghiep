# Tối ưu truy vấn & triển khai

## 1. Tối ưu truy vấn MySQL

| Truy vấn nóng | Index (đã có trong schema.sql) |
|---|---|
| Sơ đồ bàn: phiên đang mở theo bàn | `table_sessions(table_id, status)` |
| Màn hình bếp: món theo trạng thái | `order_items(status, updated_at)` |
| Đơn chờ xác nhận | `orders(status, created_at)` |
| Doanh thu theo ngày | `payments(status, paid_at)` – dùng khoảng `paid_at >= ? AND paid_at < ?` thay vì `DATE(paid_at)` để dùng được index |
| Món bán chạy / gợi ý | `order_items(menu_item_id)`, bảng tính sẵn `item_associations` |
| Khách hàng sắp xếp | `customers(last_visit_at)`, `customers(total_spent)`, `uk_customers_phone` |
| Nhật ký | `activity_logs(created_at)`, `(action, created_at)` |

Nguyên tắc:
- Kiểm tra bằng `EXPLAIN ANALYZE`, tránh `SELECT *`, tránh N+1 (JPA: `@EntityGraph`/fetch join cho `orders → items`).
- Phân trang bằng `LIMIT/OFFSET` cho danh sách nhỏ; nhật ký lớn dùng keyset (`WHERE id < :lastId`).
- Cache Redis 60s cho `/public/menu`, `/public/recommendations/best-sellers` – xóa cache khi `menu_item.updated`.
- Bảng tổng hợp `daily_stats` (job 00:05 hằng ngày) nếu dữ liệu > vài trăm nghìn đơn.
- Giao dịch (transaction) + `SELECT ... FOR UPDATE` khi xác nhận thanh toán và đóng phiên để tránh thu trùng.

## 2. Triển khai backend + MySQL (VPS Ubuntu 22.04, Docker)

```yaml
# docker-compose.yml (gợi ý)
services:
  mysql:
    image: mysql:8.0
    environment: { MYSQL_ROOT_PASSWORD: change-me, MYSQL_DATABASE: smartmenu, TZ: Asia/Ho_Chi_Minh }
    command: --default-time-zone=+07:00 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci
    volumes: [ "mysql_data:/var/lib/mysql", "./docs/database/schema.sql:/docker-entrypoint-initdb.d/01-schema.sql" ]
  api:
    build: ./backend
    environment: { DB_URL: "jdbc:mysql://mysql:3306/smartmenu", JWT_SECRET: "...", CORS_ORIGIN: "https://smartmenu.example.com" }
    depends_on: [mysql]
  nginx:
    image: nginx:alpine
    ports: ["80:80", "443:443"]
    volumes: [ "./frontend-dist:/usr/share/nginx/html", "./nginx.conf:/etc/nginx/conf.d/default.conf" ]
volumes: { mysql_data: {} }
```

```nginx
# nginx.conf – SPA + API + WebSocket cùng domain
server {
  listen 80;
  server_name smartmenu.example.com;
  root /usr/share/nginx/html;
  location / { try_files $uri /index.html; }
  location /api/ { proxy_pass http://api:8080; proxy_set_header X-Forwarded-For $remote_addr; }
  location /ws { proxy_pass http://api:8080; proxy_http_version 1.1; proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade"; proxy_read_timeout 120s; }
  location ~* \.(js|css|svg|woff2)$ { expires 30d; add_header Cache-Control "public, immutable"; }
}
```
- HTTPS bằng Certbot (bắt buộc để camera/QR, âm thanh và PWA hoạt động ổn định trên điện thoại).
- Sao lưu: `mysqldump` hằng ngày + giữ 7 bản.

## 3. Deploy frontend

```bash
cp .env.example .env.production   # đặt VITE_USE_MOCK=false và URL thật
npm ci && npm run build           # xuất ra dist/
```
- **Vercel**: import repo, framework Vite, đã có `vercel.json` rewrite SPA.
- **Netlify**: build `npm run build`, publish `dist`, đã có `public/_redirects`.
- **Nginx**: chép `dist/` vào `/usr/share/nginx/html` (cấu hình ở trên).
- Bản demo không cần backend: build với `VITE_USE_MOCK=true` rồi deploy như trên.

## 4. Dàn ý báo cáo đồ án

1. Mở đầu: lý do chọn đề tài, mục tiêu, phạm vi, phương pháp.
2. Cơ sở lý thuyết: SPA/React, REST, JWT, WebSocket, MySQL, VietQR (EMVCo), luật kết hợp (gợi ý), hồi quy + mùa vụ (dự báo).
3. Khảo sát & phân tích: tác nhân, use case (`docs/analysis/use-cases.md`), yêu cầu phi chức năng (thời gian thực < 1s, mobile-first, bảo mật).
4. Thiết kế: kiến trúc tổng thể, ERD (`docs/database/erd.md`), đặc tả API (Swagger), sơ đồ trạng thái, wireframe (`docs/analysis/wireframes.md`).
5. Cài đặt: cấu trúc frontend, backend, các module chính, ảnh chụp màn hình.
6. Kiểm thử: kịch bản E2E 4 vai trò, kiểm thử validation, rate limit, mất mạng & tự kết nối lại.
7. Triển khai: docker-compose, Nginx, HTTPS, tối ưu truy vấn.
8. Kết luận & hướng phát triển: thanh toán tự động qua webhook, PWA offline, đa chi nhánh, gợi ý cá nhân hóa theo lịch sử SĐT.
