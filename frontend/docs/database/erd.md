# ERD – SmartMenu (MySQL)

File DDL đầy đủ: [`schema.sql`](schema.sql). Xem sơ đồ bằng bất kỳ trình xem Mermaid nào (GitHub, VS Code, mermaid.live).

```mermaid
erDiagram
  USERS ||--o{ REFRESH_TOKENS : has
  USERS ||--o{ ACTIVITY_LOGS : writes
  USERS ||--o{ ORDERS : "creates/confirms"
  USERS ||--o{ PAYMENTS : collects
  CATEGORIES ||--o{ MENU_ITEMS : contains
  DINING_TABLES ||--o{ TABLE_SESSIONS : hosts
  DINING_TABLES ||--o{ SESSION_TABLES : "merged into"
  TABLE_SESSIONS ||--o{ SESSION_TABLES : groups
  CUSTOMERS ||--o{ TABLE_SESSIONS : visits
  TABLE_SESSIONS ||--o{ ORDERS : has
  ORDERS ||--|{ ORDER_ITEMS : contains
  MENU_ITEMS ||--o{ ORDER_ITEMS : "ordered as"
  TABLE_SESSIONS ||--o{ SERVICE_REQUESTS : raises
  TABLE_SESSIONS ||--o{ PAYMENTS : "paid by"
  TABLE_SESSIONS ||--o| REVIEWS : receives
  PROMOTIONS ||..o{ TABLE_SESSIONS : "applied (promo_code)"
  MENU_ITEMS ||--o{ ITEM_ASSOCIATIONS : "A→B"

  USERS { bigint id PK; varchar username UK; varchar password_hash; enum role; bool active }
  CATEGORIES { int id PK; varchar name UK; int sort_order; bool active }
  MENU_ITEMS { int id PK; int category_id FK; varchar name; decimal price; bool available; bool active }
  DINING_TABLES { int id PK; varchar name UK; varchar area; tinyint seats; varchar qr_token UK; enum status }
  CUSTOMERS { bigint id PK; varchar phone UK; varchar full_name; int visit_count; decimal total_spent }
  TABLE_SESSIONS { bigint id PK; int table_id FK; bigint customer_id FK; char session_token UK; enum status; bigint merged_into_id FK }
  SESSION_TABLES { bigint session_id PK; int table_id PK }
  ORDERS { bigint id PK; varchar code UK; bigint session_id FK; enum status; bigint created_by FK }
  ORDER_ITEMS { bigint id PK; bigint order_id FK; int menu_item_id FK; decimal price; smallint quantity; varchar note; enum status }
  SERVICE_REQUESTS { bigint id PK; bigint session_id FK; enum type; enum status }
  PROMOTIONS { int id PK; varchar code UK; enum type; decimal value; datetime start_at; datetime end_at }
  PAYMENTS { bigint id PK; varchar code UK; bigint session_id FK; decimal amount; enum method; enum status }
  REVIEWS { bigint id PK; bigint session_id FK; tinyint rating }
  ACTIVITY_LOGS { bigint id PK; bigint user_id; enum action; varchar entity; datetime created_at }
  REFRESH_TOKENS { bigint id PK; bigint user_id FK; char token_hash UK; datetime expires_at }
  ITEM_ASSOCIATIONS { int item_a PK; int item_b PK; decimal confidence }
```

## Vòng đời trạng thái

```mermaid
stateDiagram-v2
  direction LR
  state "Đơn hàng (orders.status)" as O {
    [*] --> PENDING: khách gửi
    [*] --> CONFIRMED: nhân viên gọi hộ
    PENDING --> CONFIRMED: phục vụ xác nhận
    PENDING --> REJECTED: phục vụ từ chối
    PENDING --> CANCELLED: khách hủy
    CONFIRMED --> COMPLETED: mọi món SERVED/CANCELLED
  }
```

```mermaid
stateDiagram-v2
  direction LR
  [*] --> PENDING
  PENDING --> QUEUED: xác nhận đơn
  PENDING --> CANCELLED: khách/nhân viên hủy
  QUEUED --> COOKING: bếp bắt đầu
  QUEUED --> CANCELLED: nhân viên hủy
  COOKING --> READY: bếp xong
  COOKING --> QUEUED: lùi
  READY --> SERVED: phục vụ mang ra
  READY --> COOKING: lùi
```

## Quyết định thiết kế

- **Snapshot giá & tên món** trong `order_items`/`payments.items_snapshot`: sửa giá món không làm sai hóa đơn cũ.
- **Xóa mềm** `menu_items.active`, `users.deleted_at`: giữ toàn vẹn khóa ngoại cho lịch sử.
- **Phi chuẩn hóa có kiểm soát**: `customers.visit_count/total_spent` cập nhật khi đóng phiên để danh sách khách sắp xếp nhanh.
- **`session_token` 64 ký tự ngẫu nhiên** tách khỏi `qr_token`: lộ mã QR không cho phép đọc đơn của phiên cũ; đổi QR bằng `regenerate-qr`.
- **`item_associations`** do job đêm tính sẵn → API gợi ý O(1).
