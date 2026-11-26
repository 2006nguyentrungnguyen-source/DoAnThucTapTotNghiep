# Phân tích Use Case

## Tác nhân

| Tác nhân | Mô tả | Xác thực |
|---|---|---|
| Khách hàng | Ngồi tại bàn, dùng điện thoại quét QR | `X-Session-Token` (phiên ăn) |
| Phục vụ (WAITER) | Nhận đơn, xử lý yêu cầu, điều phối bàn | JWT |
| Bếp (KITCHEN) | Chế biến, cập nhật trạng thái món, báo hết | JWT |
| Thu ngân (CASHIER) | Tính tiền, khuyến mãi, tách bill, in hóa đơn | JWT |
| Quản lý (ADMIN) | Toàn quyền + dữ liệu nền, báo cáo, nhân viên | JWT |
| Hệ thống ngân hàng | (Tùy chọn) webhook xác nhận chuyển khoản VietQR | API key |

## Sơ đồ tổng quát

```mermaid
flowchart LR
  K((Khách hàng))
  W((Phục vụ))
  B((Bếp))
  C((Thu ngân))
  A((Quản lý))
  subgraph SmartMenu
    UC1[Quét QR, mở phiên]
    UC2[Xem thực đơn, gợi ý món]
    UC3[Giỏ hàng, ghi chú, gửi đơn]
    UC4[Theo dõi trạng thái món]
    UC5[Hủy món/đơn khi chờ xác nhận]
    UC6[Gọi nhân viên / yêu cầu thanh toán]
    UC7[Gửi đánh giá]
    UC8[Đăng nhập JWT]
    UC9[Xác nhận/từ chối đơn, hủy món]
    UC10[Sơ đồ bàn, gộp/tách bàn]
    UC11[Gọi món hộ]
    UC12[Màn hình bếp, đổi trạng thái]
    UC13[Báo hết món]
    UC14[Tính tiền, khuyến mãi, tách bill]
    UC15[VietQR, xác nhận, in hóa đơn]
    UC16[Quản lý danh mục, món, bàn & QR, khuyến mãi]
    UC17[Quản lý nhân viên]
    UC18[Dashboard, dự báo, xuất báo cáo]
    UC19[Khách hàng, đánh giá, nhật ký]
  end
  K --> UC1 & UC2 & UC3 & UC4 & UC5 & UC6 & UC7
  W --> UC8 & UC9 & UC10 & UC11
  B --> UC8 & UC12 & UC13
  C --> UC8 & UC14 & UC15
  A --> UC8 & UC16 & UC17 & UC18 & UC19
  A -.kế thừa.-> W & B & C
```

## Đặc tả use case chính

### UC1 – Quét QR mở phiên ăn
- **Tác nhân**: Khách. **Tiền điều kiện**: bàn có mã QR hợp lệ.
- **Luồng chính**: (1) Khách quét QR → mở `/t/{qrToken}` (2) Hệ thống hiển thị tên bàn (`GET /public/tables/{qrToken}`) (3) Khách nhập họ tên, SĐT, số khách (4) Hệ thống kiểm tra, tạo/tìm khách theo SĐT, tạo phiên (`POST /public/sessions`), bàn → OCCUPIED, phát `session.updated` (5) Chuyển tới thực đơn.
- **Luồng phụ**: 3a. Bàn đã có phiên → khách tham gia phiên đó. 4a. Dữ liệu sai → 422, hiển thị lỗi tại ô nhập. 4b. Mã QR cũ → 404.
- **Hậu điều kiện**: khách giữ `sessionToken` (sessionStorage).

### UC3 – Gửi đơn
- **Luồng chính**: (1) Khách thêm món, chỉnh số lượng, ghi chú từng món (2) Bấm "Gửi đơn" (3) Hệ thống kiểm tra món còn bán, số lượng 1–50 (4) Tạo đơn PENDING, phát `order.created` cho phục vụ (âm thanh + huy hiệu) (5) Khách thấy đơn ở "Đơn của tôi".
- **Ngoại lệ**: món vừa hết → 409 `ITEM_UNAVAILABLE`, giỏ hàng đánh dấu món lỗi. Gửi quá 6 đơn/phút → 429.

### UC9 – Xác nhận / từ chối đơn
- **Luồng chính**: Phục vụ nhận thông báo → xem đơn → "Xác nhận" → đơn CONFIRMED, món QUEUED → bếp nhận món; khách thấy "Đã xác nhận".
- **Luồng phụ**: "Từ chối" bắt buộc lý do → đơn REJECTED, khách thấy lý do. Hủy 1 món khi món còn PENDING/QUEUED.

### UC12 – Bếp chế biến
- Món QUEUED → "Bắt đầu nấu" (COOKING) → "Xong" (READY) → phục vụ "Đã mang" (SERVED). Món chờ ≥ 15 phút tô đỏ. "Báo hết" chuyển `available=false`, thực đơn khách cập nhật tức thì.

### UC10 – Gộp / tách bàn
- **Gộp**: chọn bàn nguồn có khách → bàn đích có khách: chuyển toàn bộ đơn & yêu cầu sang phiên đích, phiên nguồn CLOSED (`merged_into_id`); bàn đích trống: chuyển bàn.
- **Tách**: chọn món trong phiên → chọn bàn trống → tạo phiên mới chứa đơn CONFIRMED với các món đó.

### UC14/15 – Thanh toán
- **Luồng chính**: (1) Thu ngân mở bàn (ưu tiên bàn yêu cầu thanh toán) (2) Hệ thống tính hóa đơn: tạm tính − giảm giá + phí phục vụ 5% + VAT 8% (3) Nhập mã khuyến mãi (kiểm tra hạn, lượt, hóa đơn tối thiểu) (4) Chọn chia: một lần / chia đều N người / theo món / số tiền tùy chọn (5) Chọn phương thức; VietQR hiển thị mã EMVCo theo đúng số tiền và nội dung `SMARTMENU HDxxxxxx` (6) Xác nhận đã nhận tiền → in hóa đơn (7) Khi còn lại = 0 → kết thúc phiên, bàn trống, khách thấy màn hình cảm ơn + mời đánh giá.
- **Ngoại lệ**: còn đơn PENDING → 409 `PENDING_ORDERS`.

### UC18 – Báo cáo & dự báo
- Lọc theo khoảng ngày; doanh thu theo ngày, món bán chạy, giờ cao điểm (biểu đồ cột + heatmap thứ × giờ); dự báo 7/14/30 ngày kèm khoảng tin cậy; xuất CSV/Excel.

## Ma trận phân quyền (route guard + API)

| Chức năng | ADMIN | WAITER | KITCHEN | CASHIER |
|---|:-:|:-:|:-:|:-:|
| `/admin/*` dữ liệu nền, báo cáo, nhân viên | ✔ | | | |
| `/waiter/*` sơ đồ bàn, đơn, yêu cầu, gọi hộ, gộp/tách | ✔ | ✔ | | |
| `/kitchen/*` màn hình bếp, báo hết | ✔ | | ✔ | |
| `/cashier/*` thanh toán, hóa đơn | ✔ | | | ✔ |
| Đánh dấu món SERVED | ✔ | ✔ | | |
| Xem khuyến mãi | ✔ | | | ✔ |
