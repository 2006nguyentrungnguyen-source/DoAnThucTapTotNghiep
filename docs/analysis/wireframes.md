# Wireframe 4 giao diện chính

Giao diện thật đã được dựng trong `src/pages/`; wireframe dưới đây mô tả bố cục và luồng.

## 1. Khách – Thực đơn (mobile 390px) · `/menu`

```
┌───────────────────────────────┐
│ Bàn B03 · Tầng 1  [Gọi phục vụ]│  ← header dính
│ Xin chào, Nguyễn Test          │
├───────────────────────────────┤
│ [🔍 Tìm món: phở, lẩu, trà...] │
│ (Bán chạy)(Khai vị)(Món chính)→│  ← chip cuộn ngang, nhảy tới mục
├───────────────────────────────┤
│ BÁN CHẠY                       │
│ ┌────┐ ┌────┐ ┌────┐  →        │  ← top 8 món 30 ngày
│ │#1  │ │#2  │ │#3  │           │
│ └────┘ └────┘ └────┘           │
│ KHAI VỊ                        │
│ ┌──┐ Gỏi cuốn tôm thịt         │
│ │ảnh│ mô tả 2 dòng...  [Healthy]│
│ └──┘ 55.000đ              [+]  │
│ ┌──┐ Lẩu bò nhúng giấm [Hết]   │  ← mờ, không thêm được
├───────────────────────────────┤
│ [🛍 3 món      Xem giỏ · 155k] │  ← thanh giỏ nổi
├───────────────────────────────┤
│ Thực đơn | Giỏ | Đơn của tôi | Tiện ích │
└───────────────────────────────┘
Chi tiết món (bottom sheet): ảnh · mô tả · ghi chú cho bếp · "Thường được gọi cùng" · [- 1 +] [Thêm · 75.000đ]
```

## 2. Phục vụ – Sơ đồ bàn · `/waiter`

```
┌────────┬──────────────────────────────────────────────────────────┐
│SIDEBAR │ Sơ đồ bàn                          ● Trực tuyến  🔊  ☾   │
│Sơ đồ bàn├──────────────────────────────────────────────────────────┤
│Đơn hàng③│ [Bàn có khách 4/12][Đơn chờ 2][Yêu cầu 1][Món chờ mang 3]│
│Yêu cầu ①├───────────────────────────────────┬──────────────────────┤
│        │ (Tất cả)(Tầng 1)(Tầng 2)(Sân vườn) │ YÊU CẦU CỦA KHÁCH    │
│        │ ┌────┐┌────┐┌────┐┌────┐           │ B03 · Thanh toán [Xong]│
│        │ │B01 ││B02 ││B03②││B04 │           ├──────────────────────┤
│        │ │Trống││Anh A││Chị B││Trống│        │ MÓN ĐÃ XONG – MANG RA│
│        │ │    ││4k·25′││..  ││    │          │ B02 · 1×Phở  [Đã mang]│
│        │ └────┘└────┘└────┘└────┘           ├──────────────────────┤
│        │ màu viền: trống / có khách /       │ ĐƠN CHỜ XÁC NHẬN     │
│        │ chờ thanh toán / đặt trước         │ B03 · DH000920       │
│        │                                    │ 1×Phở ↳ít hành  [⊘]  │
│        │                                    │ [Từ chối] [Xác nhận] │
└────────┴───────────────────────────────────┴──────────────────────┘
Bấm bàn → modal: thông tin phiên · [Gọi món hộ] [Gộp/chuyển bàn] [Tách bàn] [Thanh toán] · danh sách đơn
```

## 3. Bếp – Kitchen Display · `/kitchen`

```
┌──────────────────┬──────────────────┬──────────────────┐
│ CHỜ LÀM      (5) │ ĐANG NẤU     (3) │ CHỜ MANG RA  (2) │
├──────────────────┼──────────────────┼──────────────────┤
│ Bàn B03  ⏱ 4′    │ Bàn B07  ⏱ 17′ ⚠ │ Bàn B02  ⏱ 9′    │
│ 2 × Phở bò       │ 1 × Lẩu Thái     │ 1 × Bún chả      │
│ [Ghi chú: ít hành]│ (viền đỏ: trễ)  │                  │
│ [⊘ hết] [Bắt đầu]│ [↶] [✔ Xong]     │ [↶] chờ phục vụ  │
└──────────────────┴──────────────────┴──────────────────┘
Nút Toàn màn hình cho TV bếp; âm thanh khi có món mới.
```

## 4. Thu ngân – Thanh toán · `/cashier/:sessionId`

```
┌─────────────────────────────────┬──────────────────────────────┐
│ CHI TIẾT HÓA ĐƠN                │ HÌNH THỨC CHIA HÓA ĐƠN       │
│ Món        SL  Đơn giá  T.tiền  │ (Trả 1 lần)(Chia đều)(Theo món)(Tùy chọn)│
│ Phở bò      2   75.000 150.000  │ Số người [3]                 │
│ Trà đá      2    5.000  10.000  │ ▶ Người 1/3        57.000đ   │
│ Mã KM [GIAM50K    ][Áp dụng]    │   Người 2/3        57.000đ   │
│ Tạm tính              160.000   │ PHƯƠNG THỨC                  │
│ Giảm giá               -0       │ [Chuyển khoản QR] [Tiền mặt] │
│ Phí phục vụ 5%          8.000   │ ┌──────────┐                 │
│ VAT 8%                 13.440   │ │  ▓▓ QR ▓▓ │ 57.000đ         │
│ TỔNG CỘNG             181.440   │ └──────────┘ SMARTMENU HD0921│
│ Đã thu / Còn lại                │ [Hủy] [Xác nhận đã nhận tiền]│
└─────────────────────────────────┴──────────────────────────────┘
Sau mỗi lần thu: modal hóa đơn 80mm [In]. Thu đủ → [Kết thúc phiên & giải phóng bàn].
```

## (Bổ sung) Quản lý – Dashboard · `/admin`
4 thẻ chỉ số (doanh thu, hóa đơn, lượt khách, TB/hóa đơn, % so kỳ trước) · biểu đồ vùng doanh thu theo ngày · cột ngang món bán chạy · cột giờ cao điểm + heatmap thứ × giờ · bộ lọc ngày · nút CSV / Excel.
