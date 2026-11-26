-- Nâng cấp CSDL đã tạo trước 25/11/2026: thành phần món, đơn mang về, hoàn tiền, cài đặt, bỏ thanh toán thẻ
USE smartmenu;
ALTER TABLE menu_items ADD COLUMN ingredients JSON NULL AFTER tags;
ALTER TABLE table_sessions
  ADD COLUMN type ENUM('DINE_IN','TAKEAWAY') NOT NULL DEFAULT 'DINE_IN' AFTER id,
  ADD COLUMN pickup_code VARCHAR(10) NULL AFTER type,
  MODIFY table_id INT UNSIGNED NULL,
  ADD COLUMN cancelled TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN cancel_reason VARCHAR(200) NULL,
  ADD KEY idx_sessions_type_opened (type, opened_at);
ALTER TABLE orders
  MODIFY status ENUM('AWAITING_PAYMENT','PENDING','CONFIRMED','REJECTED','CANCELLED','COMPLETED') NOT NULL DEFAULT 'PENDING',
  MODIFY table_id INT UNSIGNED NULL;
UPDATE payments SET method = 'CASH' WHERE method = 'CARD';
ALTER TABLE payments
  MODIFY method ENUM('CASH','VIETQR') NOT NULL,
  MODIFY status ENUM('PENDING','PAID','VOID','REFUNDED') NOT NULL DEFAULT 'PENDING',
  ADD COLUMN refund_reason VARCHAR(200) NULL,
  ADD COLUMN refund_method ENUM('CASH','VIETQR') NULL,
  ADD COLUMN refunded_by BIGINT UNSIGNED NULL,
  ADD COLUMN refunded_at DATETIME NULL;
UPDATE service_requests SET payment_method = NULL WHERE payment_method = 'CARD';
ALTER TABLE service_requests MODIFY payment_method ENUM('CASH','VIETQR') NULL;
-- bảng settings: xem schema.sql, rồi INSERT dòng id = 1 như seed.sql
