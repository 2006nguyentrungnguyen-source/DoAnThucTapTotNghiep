# Hướng dẫn cho nhóm Backend

Frontend đã hoàn chỉnh và chạy được với **backend giả lập** (`VITE_USE_MOCK=true`). Nhiệm vụ của backend: cài đặt lại đúng hợp đồng API, sau đó đặt `VITE_USE_MOCK=false` là frontend chạy với server thật, **không cần sửa code giao diện**.

## 1. Tài liệu hợp đồng

| Tài liệu | Nội dung |
|---|---|
| `docs/api/openapi.yaml` | Đặc tả REST (mở bằng https://editor.swagger.io hoặc springdoc/swagger-ui) |
| `docs/api/websocket.md` | Sự kiện thời gian thực |
| `docs/database/schema.sql` | DDL MySQL 8 + index + truy vấn báo cáo mẫu |
| `docs/database/erd.md` | ERD, vòng đời trạng thái |
| `src/mock/server.js` | **Bản cài đặt tham chiếu**: mọi rule validation, mã lỗi, chuyển trạng thái, công thức tính tiền, gợi ý, dự báo |
| `src/api/index.js` | Danh sách hàm frontend gọi → endpoint |

## 2. Quy ước bắt buộc

1. **Prefix**: `/api/v1`. JSON camelCase. Thời gian ISO-8601. Tiền là số nguyên VNĐ.
2. **Envelope**: thành công `{"data": ...}`; phân trang `{"data": [...], "meta": {"page","pageSize","total","totalPages"}}`.
3. **Lỗi**: `{"error": {"code","message","details":[{"field","message"}]}}`.
   - `message` bằng tiếng Việt – frontend hiển thị nguyên văn trong toast.
   - `details[].field` trùng tên field của form → frontend tự gắn lỗi dưới ô nhập (xem `hooks/useForm.js`).
   - Mã HTTP: 400, 401 (token hết hạn → frontend tự gọi `/auth/refresh` một lần), 403, 404, 409 (xung đột nghiệp vụ), 410 (phiên đã đóng), 422 (validation), 429 (+ `Retry-After`), 500.
4. **JWT**: access 15 phút, payload `{sub, username, role, name, iat, exp}`; refresh token lưu hash trong `refresh_tokens`, thu hồi khi logout/khóa tài khoản.
5. **Khách**: không có tài khoản. Header `X-Session-Token` (64 ký tự ngẫu nhiên) trên mọi `/public/*` trừ `GET /public/tables/{qrToken}`, `POST /public/sessions`, `GET /public/menu`, `GET /public/recommendations/*`.
6. **Phân quyền** theo ma trận ở `docs/analysis/use-cases.md`. Frontend đã chặn route, backend **vẫn phải kiểm tra** quyền.
7. **CORS**: cho phép origin của frontend, header `Authorization, X-Session-Token, Content-Type`, expose `Retry-After`.
8. **Nhật ký**: ghi `activity_logs` cho LOGIN/LOGOUT/CREATE/UPDATE/DELETE/PAYMENT như mock.

## 3. Rate limit đề xuất

| Khóa | Giới hạn |
|---|---|
| `POST /auth/login` theo username + IP | 5 / phút |
| `POST /public/sessions` theo qrToken | 10 / phút |
| `POST /public/orders` theo phiên | 6 / phút |
| `POST /public/requests` theo phiên | 5 / phút |
| Toàn cục theo token/IP | 300 / phút |

Spring: Bucket4j; Node: `express-rate-limit` + Redis store.

## 4. Công thức tiền (phải khớp frontend)

```
subtotal   = Σ price × quantity  (món không CANCELLED, thuộc đơn CONFIRMED/COMPLETED)
discount   = PERCENT: min(subtotal × value%, maxDiscount) | FIXED: value ; ≤ subtotal
serviceFee = round((subtotal − discount) × 5%)
vat        = round((subtotal − discount + serviceFee) × 8%)
total      = subtotal − discount + serviceFee + vat
remaining  = total − Σ payments.amount (PAID)
```
Điều kiện mã: `active`, trong `[startAt, endAt]`, `usedCount < usageLimit`, `subtotal ≥ minOrder`. `usedCount` tăng khi **đóng phiên**.

## 5. VietQR

`POST /payments` trả `vietqr {bankId, accountNo, accountName, amount, addInfo}`; frontend tự sinh chuỗi EMVCo (`src/utils/vietqr.js`). Nếu backend muốn tự sinh, trả thêm `vietqr.payload`. Tự động xác nhận: nhận webhook ngân hàng (Casso/SePay/PayOS…) → so khớp `addInfo` chứa mã `HDxxxxxx` và số tiền → gọi logic `confirm` → phát `payment.completed`.

## 5b. Bổ sung 25/11

- Thanh toán chỉ `CASH` hoặc `VIETQR` (không nhận thẻ); phiếu thanh toán in kèm mã QR đúng số tiền.
- Đơn mang về: `/takeaway-orders` (tạo → thu tiền trước → bếp làm → giao), đơn ở trạng thái `AWAITING_PAYMENT` cho tới khi thu đủ.
- Hủy hóa đơn / hoàn tiền: `POST /payments/{id}/refund`, trạng thái `REFUNDED`, không tính vào doanh thu.
- Cài đặt tài khoản nhận tiền: `GET/PUT /settings`; mã QR và đầu hóa đơn lấy từ đây.
- DB cũ: chạy `docs/database/migration_2026-11-25.sql`.

## 6. Thứ tự triển khai gợi ý (theo sprint)

1. Auth + Users + route guard (đăng nhập 4 vai trò).
2. Categories, Menu items, Upload ảnh, Tables + QR, Promotions (CRUD + validation).
3. Public: mở phiên, menu, gửi đơn, lịch sử, hủy; WebSocket `order.*`.
4. Phục vụ & bếp: confirm/reject, cancel item, item status, kitchen items, requests, gộp/tách bàn.
5. Thanh toán: bill, payments, confirm, close session, invoices.
6. Gợi ý (best-sellers, frequently-together + job `item_associations`), báo cáo, dự báo, khách hàng, đánh giá, nhật ký.

## 7. Kiểm thử tích hợp nhanh

1. `VITE_USE_MOCK=false`, `VITE_API_BASE_URL=http://localhost:8080/api/v1`, `VITE_WS_URL=ws://localhost:8080/ws`.
2. Chạy kịch bản: tab A khách quét QR → gửi đơn; tab B đăng nhập `phucvu1` → nghe chuông, xác nhận; tab C `bep1` → nấu xong; tab D `thungan1` → thu tiền, đóng phiên; tab A thấy màn hình cảm ơn.
3. Mọi lỗi 422 phải hiện dưới đúng ô nhập; 429 hiện thông báo chờ.
