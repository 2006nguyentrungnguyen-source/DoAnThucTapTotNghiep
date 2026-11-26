# Đặc tả WebSocket (thời gian thực)

Client: `src/realtime/socket.js`. Ở chế độ mock, sự kiện đi qua `BroadcastChannel('sm_mock_ws')` giữa các tab.

## Kết nối

| Đối tượng | URL |
|---|---|
| Nhân viên | `ws://<host>/ws?token=<accessToken JWT>` |
| Khách | `ws://<host>/ws?sessionToken=<sessionToken>` |

- Token sai/hết hạn: server đóng kết nối với **close code `4401`** (client dừng tự kết nối lại).
- Heartbeat: client gửi `{"event":"ping"}` mỗi 25 giây, server trả `{"event":"pong"}`. Server nên đóng kết nối không có ping sau 60 giây.
- Tự kết nối lại: backoff 1s, 2s, 4s, … tối đa 30s; kết nối lại ngay khi trình duyệt có mạng (`online`). Sau khi kết nối lại, client tự gọi lại REST để đồng bộ (không cần server phát lại sự kiện bị lỡ).

## Định dạng message (server → client)

```json
{ "event": "order.created", "data": { ... }, "ts": "2026-11-24T06:30:00.000Z" }
```

## Định tuyến

| Phòng (room) | Ai tham gia | Ghi chú |
|---|---|---|
| `staff` | Mọi nhân viên đăng nhập | Có thể tách `staff:kitchen`, `staff:waiter` nếu muốn giảm tải |
| `session:{id}` | Khách của phiên `id` | Khi gộp bàn, khách phiên nguồn nên được chuyển sang room phiên đích |
| `all` | Tất cả | Dùng cho `menu_item.updated` |

## Danh sách sự kiện

| Event | Room | `data` | Phát khi |
|---|---|---|---|
| `order.created` | staff, session | `Order` (kèm `tableName`, `customerName`, `total`) | Khách gửi đơn / nhân viên gọi hộ |
| `order.updated` | staff, session | `Order` | Xác nhận, từ chối, hủy đơn, hủy món |
| `order_item.updated` | staff, session | `OrderItem` + `orderId, orderCode, tableName, sessionId` | Bếp/phục vụ đổi trạng thái món |
| `request.created` | staff, session | `ServiceRequest` | Gọi nhân viên / yêu cầu thanh toán |
| `request.resolved` | staff, session | `ServiceRequest` | Nhân viên xử lý xong |
| `table.updated` | staff | `{ id, status }` | Bàn đổi trạng thái |
| `session.updated` | staff, session | `Session` | Mở phiên, gộp/tách/chuyển bàn, đóng phiên |
| `menu_item.updated` | all | `MenuItem` | Sửa món, báo hết / mở bán |
| `payment.completed` | staff, session | `{ paymentId, sessionId, remaining }` | Xác nhận thu tiền |

## Phản ứng của frontend

- **Phục vụ**: phát âm thanh + toast + huy hiệu khi `order.created` (PENDING), `request.created`, `order_item.updated` (READY).
- **Bếp**: âm thanh khi đơn được xác nhận (`order.updated` CONFIRMED hoặc `order.created` CONFIRMED).
- **Thu ngân**: âm thanh khi `request.created` loại `PAYMENT`.
- **Khách**: cập nhật trạng thái từng món, toast khi đơn được xác nhận/từ chối, món xong; màn hình cảm ơn khi `session.updated` status `CLOSED`.

## Gợi ý triển khai

- Spring Boot: `spring-boot-starter-websocket` (raw WebSocket handler) hoặc STOMP – nếu dùng STOMP cần sửa `socket.js` để subscribe `/topic/staff`, `/topic/session.{id}`.
- Node.js: thư viện `ws`; nhiều instance thì dùng Redis Pub/Sub để phát sự kiện giữa các node.
- Reverse proxy Nginx cần `proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade";`.
