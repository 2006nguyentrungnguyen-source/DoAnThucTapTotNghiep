-- =====================================================================
-- SmartMenu – Lược đồ CSDL MySQL 8.0 (InnoDB, utf8mb4)
-- Khớp 1-1 với dữ liệu frontend sử dụng (xem src/mock/server.js & docs/api/openapi.yaml)
-- =====================================================================
CREATE DATABASE IF NOT EXISTS smartmenu CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smartmenu;

-- ---------- Nhân viên & xác thực ----------
CREATE TABLE users (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username        VARCHAR(30)  NOT NULL,
  password_hash   VARCHAR(100) NOT NULL,                -- BCrypt
  full_name       VARCHAR(100) NOT NULL,
  phone           VARCHAR(15)  NULL,
  email           VARCHAR(120) NULL,
  role            ENUM('ADMIN','WAITER','KITCHEN','CASHIER') NOT NULL,
  active          TINYINT(1)   NOT NULL DEFAULT 1,
  last_login_at   DATETIME     NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at      DATETIME     NULL,
  UNIQUE KEY uk_users_username (username),
  KEY idx_users_role (role, active)
) ENGINE=InnoDB;

CREATE TABLE refresh_tokens (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     BIGINT UNSIGNED NOT NULL,
  token_hash  CHAR(64)  NOT NULL,                       -- SHA-256 của refresh token
  expires_at  DATETIME  NOT NULL,
  revoked_at  DATETIME  NULL,
  created_at  DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_rt_hash (token_hash),
  KEY idx_rt_user (user_id),
  CONSTRAINT fk_rt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------- Thực đơn ----------
CREATE TABLE categories (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(100) NOT NULL,
  description  VARCHAR(255) NULL,
  sort_order   INT          NOT NULL DEFAULT 0,
  active       TINYINT(1)   NOT NULL DEFAULT 1,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_categories_name (name),
  KEY idx_categories_sort (active, sort_order)
) ENGINE=InnoDB;

CREATE TABLE menu_items (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id   INT UNSIGNED NOT NULL,
  name          VARCHAR(150) NOT NULL,
  description   VARCHAR(500) NULL,
  price         DECIMAL(12,0) NOT NULL,                 -- VNĐ, bội số 500
  image_url     VARCHAR(500) NULL,
  tags          JSON         NULL,                      -- ["signature","spicy","healthy"]
  ingredients   JSON         NULL,                      -- thành phần chính: ["Tôm sú","Bánh tráng",...] (tối đa 20, mỗi mục ≤ 50 ký tự)
  prep_minutes  SMALLINT     NOT NULL DEFAULT 10,
  available     TINYINT(1)   NOT NULL DEFAULT 1,        -- báo hết món
  active        TINYINT(1)   NOT NULL DEFAULT 1,        -- xóa mềm
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_menu_cat (category_id, active, available),
  FULLTEXT KEY ft_menu_name (name),
  CONSTRAINT fk_menu_cat FOREIGN KEY (category_id) REFERENCES categories(id),
  CONSTRAINT chk_menu_price CHECK (price >= 1000)
) ENGINE=InnoDB;

-- ---------- Bàn ----------
CREATE TABLE dining_tables (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(20)  NOT NULL,
  area       VARCHAR(50)  NOT NULL,
  seats      TINYINT UNSIGNED NOT NULL,
  qr_token   VARCHAR(32)  NOT NULL,                     -- in vào URL /t/{qr_token}
  status     ENUM('AVAILABLE','OCCUPIED','PAYMENT_REQUESTED','RESERVED') NOT NULL DEFAULT 'AVAILABLE',
  active     TINYINT(1)   NOT NULL DEFAULT 1,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_tables_qr (qr_token),
  UNIQUE KEY uk_tables_name (name),
  KEY idx_tables_area (area, active)
) ENGINE=InnoDB;

-- ---------- Khách hàng ----------
CREATE TABLE customers (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name      VARCHAR(100) NOT NULL,
  phone          VARCHAR(15)  NOT NULL,
  visit_count    INT UNSIGNED NOT NULL DEFAULT 0,       -- cập nhật khi đóng phiên (phi chuẩn hóa để truy vấn nhanh)
  total_spent    DECIMAL(14,0) NOT NULL DEFAULT 0,
  last_visit_at  DATETIME     NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_customers_phone (phone),
  KEY idx_customers_last (last_visit_at),
  KEY idx_customers_spent (total_spent)
) ENGINE=InnoDB;

-- ---------- Khuyến mãi ----------
CREATE TABLE promotions (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code          VARCHAR(30)  NOT NULL,
  name          VARCHAR(150) NOT NULL,
  type          ENUM('PERCENT','FIXED') NOT NULL,
  value         DECIMAL(12,0) NOT NULL,
  max_discount  DECIMAL(12,0) NULL,
  min_order     DECIMAL(12,0) NOT NULL DEFAULT 0,
  start_at      DATETIME     NOT NULL,
  end_at        DATETIME     NOT NULL,
  usage_limit   INT UNSIGNED NULL,
  used_count    INT UNSIGNED NOT NULL DEFAULT 0,
  active        TINYINT(1)   NOT NULL DEFAULT 1,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_promo_code (code),
  KEY idx_promo_active (active, start_at, end_at),
  CONSTRAINT chk_promo_dates CHECK (end_at > start_at)
) ENGINE=InnoDB;

-- ---------- Phiên ăn tại bàn ----------
CREATE TABLE table_sessions (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  type            ENUM('DINE_IN','TAKEAWAY') NOT NULL DEFAULT 'DINE_IN',
  pickup_code     VARCHAR(10)  NULL,                    -- mã nhận món mang về, đánh số lại mỗi ngày: MV001, MV002...
  table_id        INT UNSIGNED NULL,                    -- NULL với đơn mang về
  customer_id     BIGINT UNSIGNED NULL,
  customer_name   VARCHAR(100) NOT NULL,
  phone           VARCHAR(15)  NULL,
  guest_count     TINYINT UNSIGNED NOT NULL DEFAULT 1,
  session_token   CHAR(64)     NOT NULL,                -- header X-Session-Token
  status          ENUM('ACTIVE','PAYMENT_REQUESTED','CLOSED') NOT NULL DEFAULT 'ACTIVE',
  promo_code      VARCHAR(30)  NULL,
  merged_into_id  BIGINT UNSIGNED NULL,                 -- phiên bị gộp vào phiên khác
  cancelled       TINYINT(1)   NOT NULL DEFAULT 0,      -- đơn mang về bị hủy
  cancel_reason   VARCHAR(200) NULL,
  opened_by       BIGINT UNSIGNED NULL,                 -- NULL = khách tự mở bằng QR
  opened_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at       DATETIME     NULL,
  UNIQUE KEY uk_sessions_token (session_token),
  KEY idx_sessions_table_status (table_id, status),
  KEY idx_sessions_closed (closed_at),
  KEY idx_sessions_opened (opened_at),
  KEY idx_sessions_customer (customer_id),
  KEY idx_sessions_type_opened (type, opened_at),
  CONSTRAINT fk_sess_table FOREIGN KEY (table_id) REFERENCES dining_tables(id),
  CONSTRAINT fk_sess_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_sess_merged FOREIGN KEY (merged_into_id) REFERENCES table_sessions(id),
  CONSTRAINT fk_sess_user FOREIGN KEY (opened_by) REFERENCES users(id)
) ENGINE=InnoDB;

-- Các bàn phụ được gộp vào 1 phiên (bàn chính = table_sessions.table_id)
CREATE TABLE session_tables (
  session_id  BIGINT UNSIGNED NOT NULL,
  table_id    INT UNSIGNED NOT NULL,
  PRIMARY KEY (session_id, table_id),
  CONSTRAINT fk_st_session FOREIGN KEY (session_id) REFERENCES table_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_st_table FOREIGN KEY (table_id) REFERENCES dining_tables(id)
) ENGINE=InnoDB;

-- ---------- Đơn hàng ----------
CREATE TABLE orders (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code           VARCHAR(20)  NOT NULL,                 -- DH000123
  session_id     BIGINT UNSIGNED NOT NULL,
  table_id       INT UNSIGNED NULL,                     -- NULL với đơn mang về
  created_by     BIGINT UNSIGNED NULL,                  -- NULL = khách tự gọi; có giá trị = nhân viên gọi hộ
  status         ENUM('AWAITING_PAYMENT','PENDING','CONFIRMED','REJECTED','CANCELLED','COMPLETED') NOT NULL DEFAULT 'PENDING',
                 -- AWAITING_PAYMENT: đơn mang về chưa thu tiền, chưa chuyển xuống bếp
  note           VARCHAR(300) NULL,
  reject_reason  VARCHAR(200) NULL,
  confirmed_by   BIGINT UNSIGNED NULL,
  confirmed_at   DATETIME     NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_orders_code (code),
  KEY idx_orders_session (session_id),
  KEY idx_orders_status_created (status, created_at),
  CONSTRAINT fk_orders_session FOREIGN KEY (session_id) REFERENCES table_sessions(id),
  CONSTRAINT fk_orders_table FOREIGN KEY (table_id) REFERENCES dining_tables(id),
  CONSTRAINT fk_orders_creator FOREIGN KEY (created_by) REFERENCES users(id),
  CONSTRAINT fk_orders_confirm FOREIGN KEY (confirmed_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE order_items (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id       BIGINT UNSIGNED NOT NULL,
  menu_item_id   INT UNSIGNED NOT NULL,
  name           VARCHAR(150) NOT NULL,                 -- snapshot tên tại thời điểm gọi
  price          DECIMAL(12,0) NOT NULL,                -- snapshot giá
  quantity       SMALLINT UNSIGNED NOT NULL,
  note           VARCHAR(200) NULL,
  status         ENUM('PENDING','QUEUED','COOKING','READY','SERVED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  cancel_reason  VARCHAR(200) NULL,
  started_at     DATETIME NULL,
  ready_at       DATETIME NULL,
  served_at      DATETIME NULL,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_oi_order (order_id),
  KEY idx_oi_status (status, updated_at),               -- màn hình bếp
  KEY idx_oi_menu (menu_item_id),                       -- bán chạy / gợi ý
  CONSTRAINT fk_oi_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_oi_menu FOREIGN KEY (menu_item_id) REFERENCES menu_items(id),
  CONSTRAINT chk_oi_qty CHECK (quantity BETWEEN 1 AND 50)
) ENGINE=InnoDB;

-- ---------- Yêu cầu tại bàn ----------
CREATE TABLE service_requests (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id      BIGINT UNSIGNED NOT NULL,
  table_id        INT UNSIGNED NOT NULL,
  type            ENUM('CALL_STAFF','PAYMENT') NOT NULL,
  note            VARCHAR(200) NULL,
  payment_method  ENUM('CASH','VIETQR') NULL,
  status          ENUM('PENDING','DONE') NOT NULL DEFAULT 'PENDING',
  resolved_by     BIGINT UNSIGNED NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at     DATETIME NULL,
  KEY idx_req_status (status, created_at),
  KEY idx_req_session (session_id),
  CONSTRAINT fk_req_session FOREIGN KEY (session_id) REFERENCES table_sessions(id),
  CONSTRAINT fk_req_table FOREIGN KEY (table_id) REFERENCES dining_tables(id),
  CONSTRAINT fk_req_user FOREIGN KEY (resolved_by) REFERENCES users(id)
) ENGINE=InnoDB;

-- ---------- Thanh toán / hóa đơn ----------
CREATE TABLE payments (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code          VARCHAR(20)  NOT NULL,                  -- HD000123, dùng làm nội dung chuyển khoản
  session_id    BIGINT UNSIGNED NOT NULL,
  subtotal      DECIMAL(14,0) NOT NULL,
  discount      DECIMAL(14,0) NOT NULL DEFAULT 0,
  promo_code    VARCHAR(30)  NULL,
  service_fee   DECIMAL(14,0) NOT NULL DEFAULT 0,
  vat           DECIMAL(14,0) NOT NULL DEFAULT 0,
  total         DECIMAL(14,0) NOT NULL,                 -- tổng hóa đơn của phiên
  amount        DECIMAL(14,0) NOT NULL,                 -- số tiền thu lần này (tách bill)
  method        ENUM('CASH','VIETQR') NOT NULL,          -- chỉ tiền mặt hoặc chuyển khoản qua mã QR
  status        ENUM('PENDING','PAID','VOID','REFUNDED') NOT NULL DEFAULT 'PENDING',
  split_label   VARCHAR(100) NULL,
  items_snapshot JSON        NOT NULL,                  -- [{name,price,quantity}] để in lại hóa đơn
  bank_ref      VARCHAR(100) NULL,                      -- mã giao dịch ngân hàng (webhook)
  cashier_id    BIGINT UNSIGNED NULL,
  refund_reason VARCHAR(200) NULL,                      -- hủy hóa đơn / hoàn tiền
  refund_method ENUM('CASH','VIETQR') NULL,
  refunded_by   BIGINT UNSIGNED NULL,
  refunded_at   DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at       DATETIME NULL,
  UNIQUE KEY uk_pay_code (code),
  KEY idx_pay_session (session_id),
  KEY idx_pay_paid (status, paid_at),                   -- báo cáo doanh thu
  CONSTRAINT fk_pay_session FOREIGN KEY (session_id) REFERENCES table_sessions(id),
  CONSTRAINT fk_pay_user FOREIGN KEY (cashier_id) REFERENCES users(id)
) ENGINE=InnoDB;

-- ---------- Cài đặt (1 dòng): tài khoản nhận tiền + thông tin in hóa đơn ----------
CREATE TABLE settings (
  id               TINYINT UNSIGNED PRIMARY KEY DEFAULT 1,
  bank_id          VARCHAR(6)   NOT NULL,               -- mã BIN NAPAS, VD 970436 = Vietcombank
  bank_name        VARCHAR(50)  NOT NULL,
  account_no       VARCHAR(19)  NOT NULL,
  account_name     VARCHAR(50)  NOT NULL,               -- in hoa, không dấu
  restaurant_name  VARCHAR(150) NOT NULL,
  address          VARCHAR(255) NULL,
  phone            VARCHAR(15)  NULL,
  updated_by       BIGINT UNSIGNED NULL,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_settings_single CHECK (id = 1)
) ENGINE=InnoDB;

-- ---------- Đánh giá ----------
CREATE TABLE reviews (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id      BIGINT UNSIGNED NOT NULL,
  rating          TINYINT UNSIGNED NOT NULL,
  food_rating     TINYINT UNSIGNED NOT NULL,
  service_rating  TINYINT UNSIGNED NOT NULL,
  comment         VARCHAR(500) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_review_session (session_id),            -- mỗi phiên 1 đánh giá
  KEY idx_review_rating (rating, created_at),
  CONSTRAINT fk_review_session FOREIGN KEY (session_id) REFERENCES table_sessions(id),
  CONSTRAINT chk_review CHECK (rating BETWEEN 1 AND 5 AND food_rating BETWEEN 1 AND 5 AND service_rating BETWEEN 1 AND 5)
) ENGINE=InnoDB;

-- ---------- Nhật ký hoạt động ----------
CREATE TABLE activity_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     BIGINT UNSIGNED NULL,
  username    VARCHAR(30)  NOT NULL DEFAULT 'guest',
  action      ENUM('LOGIN','LOGOUT','CREATE','UPDATE','DELETE','PAYMENT') NOT NULL,
  entity      VARCHAR(50)  NOT NULL,
  entity_id   BIGINT UNSIGNED NULL,
  detail      VARCHAR(500) NULL,
  ip          VARCHAR(45)  NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_log_created (created_at),
  KEY idx_log_user (user_id, created_at),
  KEY idx_log_action (action, created_at)
) ENGINE=InnoDB;

-- =====================================================================
-- VIEW & truy vấn báo cáo mẫu (đã có index hỗ trợ)
-- =====================================================================
CREATE OR REPLACE VIEW v_daily_revenue AS
SELECT DATE(paid_at) AS day, SUM(amount) AS revenue, COUNT(DISTINCT session_id) AS bills
FROM payments WHERE status = 'PAID'
GROUP BY DATE(paid_at);

-- Món bán chạy 30 ngày (dùng idx_orders_status_created + idx_oi_order)
-- SELECT oi.menu_item_id, oi.name, SUM(oi.quantity) qty, SUM(oi.quantity*oi.price) revenue
-- FROM orders o JOIN order_items oi ON oi.order_id = o.id
-- WHERE o.status IN ('CONFIRMED','COMPLETED') AND o.created_at >= NOW() - INTERVAL 30 DAY AND oi.status <> 'CANCELLED'
-- GROUP BY oi.menu_item_id, oi.name ORDER BY qty DESC LIMIT 10;

-- Món hay gọi cùng (luật kết hợp A -> B), :ids là danh sách món trong giỏ
-- SELECT b.menu_item_id, COUNT(DISTINCT oa.session_id) AS co_count
-- FROM order_items a JOIN orders oa ON oa.id = a.order_id
-- JOIN orders ob ON ob.session_id = oa.session_id
-- JOIN order_items b ON b.order_id = ob.id
-- WHERE a.menu_item_id IN (:ids) AND b.menu_item_id NOT IN (:ids)
--   AND oa.status IN ('CONFIRMED','COMPLETED') AND oa.created_at >= NOW() - INTERVAL 90 DAY
-- GROUP BY b.menu_item_id ORDER BY co_count DESC LIMIT 6;
-- => Nên chạy job mỗi đêm ghi vào bảng item_associations(item_a, item_b, support, confidence) để API đọc O(1).

CREATE TABLE item_associations (
  item_a      INT UNSIGNED NOT NULL,
  item_b      INT UNSIGNED NOT NULL,
  co_count    INT UNSIGNED NOT NULL,
  confidence  DECIMAL(5,4) NOT NULL,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (item_a, item_b),
  KEY idx_assoc_conf (item_a, confidence)
) ENGINE=InnoDB;
