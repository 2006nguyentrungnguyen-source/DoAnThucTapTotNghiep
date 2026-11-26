-- Dữ liệu demo tối thiểu (khớp tài khoản trong màn hình đăng nhập của frontend).
-- password_hash là BCrypt; nên sinh lại bằng ứng dụng backend:
--   admin/Admin@123 · phucvu1/Phucvu@123 · bep1/Bep@1234 · thungan1/Thungan@123
USE smartmenu;

INSERT INTO settings (id, bank_id, bank_name, account_no, account_name, restaurant_name, address, phone)
VALUES (1, '970436', 'Vietcombank', '0123456789', 'NHA HANG SMARTMENU', 'Nhà hàng SmartMenu', '123 Lê Lợi, Quận 1, TP.HCM', '028 3822 0000');

INSERT INTO users (username, password_hash, full_name, phone, email, role) VALUES
('admin',    '$2a$10$REPLACE_WITH_BCRYPT_OF_Admin@123',    'Nguyễn Minh Quân', '0901000001', 'admin@smartmenu.vn', 'ADMIN'),
('phucvu1',  '$2a$10$REPLACE_WITH_BCRYPT_OF_Phucvu@123',   'Trần Thu Hà',      '0901000002', 'ha.tran@smartmenu.vn', 'WAITER'),
('bep1',     '$2a$10$REPLACE_WITH_BCRYPT_OF_Bep@1234',     'Phạm Đức Thắng',   '0901000004', 'thang.pham@smartmenu.vn', 'KITCHEN'),
('thungan1', '$2a$10$REPLACE_WITH_BCRYPT_OF_Thungan@123',  'Võ Ngọc Lan',      '0901000005', 'lan.vo@smartmenu.vn', 'CASHIER');

INSERT INTO categories (name, description, sort_order) VALUES
('Khai vị','Món nhẹ mở đầu bữa ăn',1),('Món chính','Cơm, phở, bún, món nướng',2),('Lẩu','Lẩu cho 2–4 người',3),('Đồ uống','Nước, trà, bia',4),('Tráng miệng','Chè, kem, bánh',5);

INSERT INTO menu_items (category_id, name, price, description, tags, prep_minutes) VALUES
(1,'Gỏi cuốn tôm thịt',55000,'Bánh tráng cuốn tôm, thịt luộc, bún, rau sống','["healthy"]',10),
(1,'Chả giò hải sản',69000,'Chả giò giòn nhân tôm mực','[]',13),
(2,'Phở bò tái lăn',75000,'Nước dùng hầm xương 12 tiếng','["signature"]',10),
(2,'Bún chả Hà Nội',70000,'Chả nướng than hoa','["signature"]',13),
(2,'Cơm tấm sườn bì chả',65000,'Sườn nướng mật ong','[]',10),
(3,'Lẩu Thái hải sản',329000,'Lẩu chua cay kiểu Thái','["spicy","signature"]',15),
(3,'Lẩu gà lá é',299000,'Gà ta, lá é Đà Lạt','[]',15),
(4,'Trà đá',5000,'Trà xanh đá','[]',3),
(4,'Bia Sài Gòn',25000,'Chai 330ml','[]',3),
(4,'Nước ép cam',45000,'Cam sành vắt tươi','["healthy"]',3),
(5,'Chè khúc bạch',39000,'Khúc bạch phô mai, nhãn','[]',5);

INSERT INTO dining_tables (name, area, seats, qr_token) VALUES
('B01','Tầng 1',2,SUBSTRING(MD5(RAND()),1,10)),('B02','Tầng 1',4,SUBSTRING(MD5(RAND()),1,10)),('B03','Tầng 1',4,SUBSTRING(MD5(RAND()),1,10)),
('B04','Tầng 1',6,SUBSTRING(MD5(RAND()),1,10)),('B05','Tầng 2',4,SUBSTRING(MD5(RAND()),1,10)),('B06','Tầng 2',8,SUBSTRING(MD5(RAND()),1,10)),
('B07','Sân vườn',4,SUBSTRING(MD5(RAND()),1,10)),('B08','Sân vườn',4,SUBSTRING(MD5(RAND()),1,10));

INSERT INTO promotions (code, name, type, value, max_discount, min_order, start_at, end_at, usage_limit) VALUES
('CHAOMUNG10','Chào mừng khách mới','PERCENT',10,50000,200000,NOW() - INTERVAL 1 DAY, NOW() + INTERVAL 60 DAY,500),
('GIAM50K','Giảm 50.000đ cho hóa đơn từ 500.000đ','FIXED',50000,NULL,500000,NOW() - INTERVAL 1 DAY, NOW() + INTERVAL 30 DAY,200);

-- Thành phần chính (đủ danh sách cho 23 món nằm trong src/mock/seed.js, hằng INGREDIENTS)
UPDATE menu_items SET ingredients = '["Tôm sú","Thịt ba chỉ","Bánh tráng","Bún tươi","Rau sống","Tương đậu phộng"]' WHERE name = 'Gỏi cuốn tôm thịt';
UPDATE menu_items SET ingredients = '["Tôm","Mực","Bánh tráng rế","Khoai môn","Nấm mèo","Nước mắm chua ngọt"]' WHERE name = 'Chả giò hải sản';
UPDATE menu_items SET ingredients = '["Bánh phở","Bò thăn","Nước dùng xương bò","Gừng","Tỏi","Hành lá","Quế, hồi"]' WHERE name = 'Phở bò tái lăn';
UPDATE menu_items SET ingredients = '["Bún tươi","Thịt ba chỉ nướng","Chả viên","Đu đủ xanh","Rau sống","Nước chấm chua ngọt"]' WHERE name = 'Bún chả Hà Nội';
UPDATE menu_items SET ingredients = '["Cơm tấm","Sườn heo","Bì heo","Chả trứng","Mỡ hành","Đồ chua"]' WHERE name = 'Cơm tấm sườn bì chả';
UPDATE menu_items SET ingredients = '["Tôm","Mực","Nghêu","Cá","Nấm","Sả, lá chanh, riềng","Rau ăn kèm","Bún"]' WHERE name = 'Lẩu Thái hải sản';
UPDATE menu_items SET ingredients = '["Gà ta","Lá é Đà Lạt","Măng chua","Nấm","Bún tươi"]' WHERE name = 'Lẩu gà lá é';
UPDATE menu_items SET ingredients = '["Trà xanh","Đá"]' WHERE name = 'Trà đá';
UPDATE menu_items SET ingredients = '["Bia chai 330ml"]' WHERE name = 'Bia Sài Gòn';
UPDATE menu_items SET ingredients = '["Cam sành","Đá"]' WHERE name = 'Nước ép cam';
UPDATE menu_items SET ingredients = '["Khúc bạch phô mai","Nhãn","Hạnh nhân lát","Nước đường phèn"]' WHERE name = 'Chè khúc bạch';
