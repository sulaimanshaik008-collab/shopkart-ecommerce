# ShopKart – MySQL 8 Data Dictionary

**Database**: `shopkart_db` | **Engine**: `InnoDB` | **Character Set**: `utf8mb4` | **Collation**: `utf8mb4_unicode_ci`

---

## 1. Frontend-to-Database Compatibility Mappings

### Payment Method Mapping (Preserves Phase 1 Frontend Demo Values)
Phase 1 frontend (`frontend/src/types/order.ts`) defines `PaymentMethod = 'CARD_DEMO' | 'UPI_DEMO' | 'COD_DEMO'`. In Phase 3, the Spring Boot API maps between frontend DTOs and `payments.payment_method`:

| Frontend `PaymentMethod` | DB `payments.payment_method` | DB `payments.provider` (Demo Mode) |
| --- | --- | --- |
| `CARD_DEMO` | `CARD` | `DEMO_GATEWAY` |
| `UPI_DEMO` | `UPI` | `DEMO_GATEWAY` |
| `COD_DEMO` | `COD` | `OFFLINE_COD` |
| *(Future)* | `NET_BANKING` | Configured gateway provider |

### Historical Data Protection Policy
All historical commerce and audit tables use `ON DELETE RESTRICT` so records cannot be accidentally wiped:
- `orders.user_id` → `users.id` (`ON DELETE RESTRICT`)
- `order_items.order_id` → `orders.id` (`ON DELETE RESTRICT`)
- `order_items.product_id` → `products.id` (`ON DELETE RESTRICT`)
- `payments.order_id` → `orders.id` (`ON DELETE RESTRICT`)
- `stock_movements.product_id` → `products.id` (`ON DELETE RESTRICT`)
- `products.category_id` → `categories.id` (`ON DELETE RESTRICT`)
- `reviews.user_id` → `users.id` (`ON DELETE RESTRICT`)

Deactivate users (`status = 'INACTIVE'`), categories (`is_active = FALSE`), or products (`is_active = FALSE`) instead of issuing destructive `DELETE` statements.

---

## 2. Transactional Order & Stock Lifecycle (Phase 3 Design)

1. **Order Placement** (single ACID transaction):
   - Recompute `unit_price`, `subtotal`, `shipping_fee`, `tax_amount`, and `total_amount` strictly from `products.price` on the backend (never trust client-submitted prices).
   - Acquire a pessimistic row lock on `inventory` (`SELECT * FROM inventory WHERE product_id = ? FOR UPDATE`) in deterministic `product_id` order to avoid deadlocks.
   - Verify `quantity_on_hand >= requested_qty`; fail and roll back if insufficient (prevents overselling).
   - Decrement `inventory.quantity_on_hand`, increment `inventory.version`, insert `orders`, `order_items` (snapshotting `product_name`, `sku`, `product_image_url`, `unit_price`, `quantity`, `line_total`), `payments`, and an `ORDER_PLACED` entry in `stock_movements`.
2. **Order Cancellation / Refund**:
   - Lock `inventory` row (`FOR UPDATE`), restore `quantity_on_hand += item.quantity`, increment `version`, update `orders.status` (`CANCELLED` / `REFUNDED`) and `payments.status` (`REFUNDED` if captured), and append an `ORDER_CANCELLED` or `ORDER_REFUNDED` row in `stock_movements`.

---

## 3. Table Definitions

### Module A: User Management

#### `roles`
Defines RBAC roles for customer and admin authorization.

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate role ID |
| `name` | `VARCHAR(50)` | NO | — | `UNIQUE (uk_roles_name)` | Role code (`ROLE_CUSTOMER`, `ROLE_ADMIN`) |
| `description` | `VARCHAR(255)` | YES | `NULL` | — | Human-readable role summary |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Creation timestamp |

#### `users`
Stores customer and administrator accounts.

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate user ID |
| `role_id` | `BIGINT UNSIGNED` | NO | — | `FK -> roles(id) ON DELETE RESTRICT`, `idx_users_role_id` | Assigned user role |
| `full_name` | `VARCHAR(120)` | NO | — | — | User's display/full name |
| `email` | `VARCHAR(191)` | NO | — | `UNIQUE (uk_users_email)` | Login email identifier |
| `password_hash` | `VARCHAR(100)` | NO | — | — | BCrypt password hash (never plaintext) |
| `phone` | `VARCHAR(30)` | YES | `NULL` | — | Contact phone number |
| `avatar_url` | `VARCHAR(500)` | YES | `NULL` | — | Optional profile avatar URL |
| `status` | `ENUM('ACTIVE','INACTIVE','SUSPENDED')` | NO | `'ACTIVE'` | `idx_users_status` | Account lifecycle status |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Registration timestamp |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` | Last profile update |

#### `addresses`
Stores multiple saved delivery addresses per user.

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate address ID |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `FK -> users(id) ON DELETE CASCADE`, `idx_addresses_user_id` | Owning user |
| `recipient_name` | `VARCHAR(120)` | NO | — | — | Delivery recipient name |
| `phone` | `VARCHAR(30)` | NO | — | — | Delivery contact phone |
| `street` | `VARCHAR(255)` | NO | — | — | Street and apartment line |
| `city` | `VARCHAR(100)` | NO | — | — | City |
| `state` | `VARCHAR(100)` | NO | — | — | State / province |
| `postal_code` | `VARCHAR(20)` | NO | — | — | ZIP / postal code |
| `country` | `VARCHAR(100)` | NO | — | — | Country name |
| `is_default` | `BOOLEAN` | NO | `FALSE` | `idx_addresses_user_default (user_id, is_default)` | Marks default address |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Creation timestamp |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` | Update timestamp |

---

### Module B: Product Management

#### `categories`
Product departments shown on storefront and admin catalog.

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate category ID |
| `name` | `VARCHAR(100)` | NO | — | `UNIQUE (uk_categories_name)` | Category display name |
| `slug` | `VARCHAR(120)` | NO | — | `UNIQUE (uk_categories_slug)` | URL-friendly slug |
| `description` | `TEXT` | YES | `NULL` | — | Department summary |
| `image_url` | `VARCHAR(500)` | YES | `NULL` | — | Category cover image |
| `is_active` | `BOOLEAN` | NO | `TRUE` | `idx_categories_is_active` | Storefront visibility flag |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Creation timestamp |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` | Update timestamp |

#### `products`
Core product catalog metadata and pricing.

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate product ID |
| `category_id` | `BIGINT UNSIGNED` | NO | — | `FK -> categories(id) ON DELETE RESTRICT`, `idx_products_category_active` | Assigned category |
| `sku` | `VARCHAR(64)` | NO | — | `UNIQUE (uk_products_sku)` | Stock Keeping Unit code |
| `name` | `VARCHAR(200)` | NO | — | — | Product title |
| `slug` | `VARCHAR(220)` | NO | — | `UNIQUE (uk_products_slug)` | URL-friendly slug |
| `brand` | `VARCHAR(100)` | NO | — | — | Brand / manufacturer |
| `short_description` | `VARCHAR(500)` | NO | — | — | Summary for product cards |
| `description` | `TEXT` | NO | — | — | Full PDP description |
| `price` | `DECIMAL(12, 2)` | NO | — | `CHECK (price > 0)`, `idx_products_price` | Current selling price |
| `original_price` | `DECIMAL(12, 2)` | YES | `NULL` | `CHECK (original_price IS NULL OR original_price >= price)` | Pre-discount list price |
| `specifications` | `JSON` | YES | `NULL` | — | Array of `{label, value}` specs |
| `is_featured` | `BOOLEAN` | NO | `FALSE` | `idx_products_featured (is_featured, is_active)` | Homepage featured flag |
| `is_trending` | `BOOLEAN` | NO | `FALSE` | `idx_products_trending (is_trending, is_active)` | Homepage trending flag |
| `is_active` | `BOOLEAN` | NO | `TRUE` | — | Soft-delete / visibility toggle |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Creation timestamp |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` | Update timestamp |

#### `product_images`
Ordered gallery images per product (`1:N`).

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate image ID |
| `product_id` | `BIGINT UNSIGNED` | NO | — | `FK -> products(id) ON DELETE CASCADE`, `idx_product_images_product_sort` | Parent product |
| `image_url` | `VARCHAR(500)` | NO | — | — | Image URL |
| `alt_text` | `VARCHAR(200)` | YES | `NULL` | — | Accessible alt text |
| `sort_order` | `INT UNSIGNED` | NO | `0` | — | Gallery display order |
| `is_primary` | `BOOLEAN` | NO | `FALSE` | — | Primary card thumbnail flag |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Creation timestamp |

---

### Module F: Inventory Management

#### `inventory`
Current stock state per product (`1:1`), designed for locked transactional updates.

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate inventory ID |
| `product_id` | `BIGINT UNSIGNED` | NO | — | `UNIQUE (uk_inventory_product_id)`, `FK -> products(id) ON DELETE CASCADE` | Associated product |
| `quantity_on_hand` | `INT` | NO | `0` | `CHECK (>= 0)`, `idx_inventory_low_stock` | Available sellable units |
| `reserved_quantity` | `INT` | NO | `0` | `CHECK (>= 0)` | Units held during pending checkout |
| `low_stock_threshold` | `INT` | NO | `10` | `CHECK (>= 0)` | Admin low-stock alert threshold |
| `version` | `BIGINT UNSIGNED` | NO | `0` | — | Optimistic locking counter (`@Version`) |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` | Last stock change |

#### `stock_movements`
Immutable audit ledger of every inventory quantity change (`ON DELETE RESTRICT`).

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate movement ID |
| `product_id` | `BIGINT UNSIGNED` | NO | — | `FK -> products(id) ON DELETE RESTRICT`, `idx_stock_movements_product_created` | Target product |
| `movement_type` | `ENUM('RESTOCK','ORDER_PLACED','ORDER_CANCELLED','ORDER_REFUNDED','MANUAL_ADJUSTMENT')` | NO | — | — | Reason for stock change |
| `quantity_delta` | `INT` | NO | — | `CHECK (quantity_delta <> 0)` | Signed stock delta (`+` or `-`) |
| `balance_after` | `INT` | NO | — | `CHECK (balance_after >= 0)` | Resulting `quantity_on_hand` |
| `reference_type` | `VARCHAR(50)` | YES | `NULL` | `idx_stock_movements_reference` | Origin type (`ORDER`, `ADMIN_ADJUSTMENT`) |
| `reference_id` | `BIGINT UNSIGNED` | YES | `NULL` | — | Related order/adjustment ID |
| `note` | `VARCHAR(255)` | YES | `NULL` | — | Human-readable audit note |
| `created_by` | `BIGINT UNSIGNED` | YES | `NULL` | `FK -> users(id) ON DELETE SET NULL`, `idx_stock_movements_created_by` | Acting user/admin |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Audit timestamp |

---

### Module C: Shopping Management

#### `carts`
Persistent shopping cart container (`1:1` per user).

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate cart ID |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `UNIQUE (uk_carts_user_id)`, `FK -> users(id) ON DELETE CASCADE` | Cart owner |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Creation timestamp |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` | Last modification |

#### `cart_items`
Products and quantities inside a user's cart.

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate cart item ID |
| `cart_id` | `BIGINT UNSIGNED` | NO | — | `FK -> carts(id) ON DELETE CASCADE`, `UNIQUE (cart_id, product_id)` | Parent cart |
| `product_id` | `BIGINT UNSIGNED` | NO | — | `FK -> products(id) ON DELETE CASCADE`, `idx_cart_items_product_id` | Selected product |
| `quantity` | `INT UNSIGNED` | NO | `1` | `CHECK (quantity >= 1)` | Requested quantity |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Added timestamp |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` | Quantity update timestamp |

#### `wishlists`
Saved-items container (`1:1` per user).

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate wishlist ID |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `UNIQUE (uk_wishlists_user_id)`, `FK -> users(id) ON DELETE CASCADE` | Wishlist owner |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Creation timestamp |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` | Last modification |

#### `wishlist_items`
Products saved to a user's wishlist.

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate wishlist item ID |
| `wishlist_id` | `BIGINT UNSIGNED` | NO | — | `FK -> wishlists(id) ON DELETE CASCADE`, `UNIQUE (wishlist_id, product_id)` | Parent wishlist |
| `product_id` | `BIGINT UNSIGNED` | NO | — | `FK -> products(id) ON DELETE CASCADE`, `idx_wishlist_items_product_id` | Saved product |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Saved timestamp |

---

### Module D: Order Management

#### `orders`
Immutable financial header and shipping snapshot for customer orders (`ON DELETE RESTRICT` on `user_id`).

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate order ID |
| `order_number` | `VARCHAR(40)` | NO | — | `UNIQUE (uk_orders_order_number)` | Public order code (e.g. `SK-2026-8412`) |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `FK -> users(id) ON DELETE RESTRICT`, `idx_orders_user_created` | Purchasing customer |
| `shipping_address_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK -> addresses(id) ON DELETE SET NULL`, `idx_orders_shipping_address_id` | Optional link to saved address |
| `shipping_recipient_name` | `VARCHAR(120)` | NO | — | — | Address snapshot: recipient |
| `shipping_phone` | `VARCHAR(30)` | NO | — | — | Address snapshot: phone |
| `shipping_street` | `VARCHAR(255)` | NO | — | — | Address snapshot: street |
| `shipping_city` | `VARCHAR(100)` | NO | — | — | Address snapshot: city |
| `shipping_state` | `VARCHAR(100)` | NO | — | — | Address snapshot: state |
| `shipping_postal_code` | `VARCHAR(20)` | NO | — | — | Address snapshot: postal code |
| `shipping_country` | `VARCHAR(100)` | NO | — | — | Address snapshot: country |
| `subtotal` | `DECIMAL(12, 2)` | NO | — | `CHECK (>= 0)` | Sum of item line totals |
| `shipping_fee` | `DECIMAL(12, 2)` | NO | `0.00` | `CHECK (>= 0)` | Shipping charge |
| `tax_amount` | `DECIMAL(12, 2)` | NO | `0.00` | `CHECK (>= 0)` | Calculated tax |
| `total_amount` | `DECIMAL(12, 2)` | NO | — | `CHECK (>= 0)` | Grand total |
| `status` | `ENUM('PENDING','PROCESSING','SHIPPED','DELIVERED','CANCELLED','REFUNDED')` | NO | `'PENDING'` | `idx_orders_status_created` | Fulfillment status |
| `estimated_delivery` | `VARCHAR(100)` | YES | `NULL` | — | Human-readable ETA label |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Order placed timestamp |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` | Last status update |

#### `order_items`
Line items preserving product name, SKU, image, and unit price at purchase time (`ON DELETE RESTRICT`).

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate line item ID |
| `order_id` | `BIGINT UNSIGNED` | NO | — | `FK -> orders(id) ON DELETE RESTRICT`, `idx_order_items_order_id` | Parent order |
| `product_id` | `BIGINT UNSIGNED` | NO | — | `FK -> products(id) ON DELETE RESTRICT`, `idx_order_items_product_id` | Product reference |
| `product_name` | `VARCHAR(200)` | NO | — | — | Product name snapshot |
| `sku` | `VARCHAR(64)` | NO | — | — | SKU snapshot |
| `product_image_url` | `VARCHAR(500)` | YES | `NULL` | — | Primary image snapshot |
| `unit_price` | `DECIMAL(12, 2)` | NO | — | `CHECK (unit_price >= 0)` | Unit price at purchase |
| `quantity` | `INT UNSIGNED` | NO | — | `CHECK (quantity >= 1)` | Purchased units |
| `line_total` | `DECIMAL(12, 2)` | NO | — | `CHECK (line_total >= 0)` | `unit_price * quantity` |

---

### Module E: Payment Management

#### `payments`
Tracks payment attempts, captures, and refunds without storing raw card numbers or CVV (`ON DELETE RESTRICT`).

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate payment ID |
| `order_id` | `BIGINT UNSIGNED` | NO | — | `FK -> orders(id) ON DELETE RESTRICT`, `idx_payments_order_id` | Associated order |
| `payment_method` | `ENUM('CARD','UPI','COD','NET_BANKING')` | NO | — | — | Normalized payment method |
| `provider` | `VARCHAR(60)` | NO | — | — | Gateway/channel identifier |
| `provider_reference` | `VARCHAR(120)` | YES | `NULL` | `idx_payments_provider_reference` | External gateway token/reference |
| `amount` | `DECIMAL(12, 2)` | NO | — | `CHECK (amount > 0)` | Transaction amount |
| `currency` | `CHAR(3)` | NO | `'USD'` | — | ISO-4217 currency code |
| `status` | `ENUM('PENDING','AUTHORIZED','CAPTURED','FAILED','REFUNDED')` | NO | `'PENDING'` | `idx_payments_status` | Payment lifecycle state |
| `paid_at` | `TIMESTAMP` | YES | `NULL` | — | Timestamp when captured/settled |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Attempt creation time |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` | Last status update |

---

### Module G: Product Reviews

#### `reviews`
Customer product ratings (`1..5`) and written reviews.

| Column | Data Type | Null | Default | Constraints / Indexes | Purpose |
| --- | --- | --- | --- | --- | --- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` | Surrogate review ID |
| `product_id` | `BIGINT UNSIGNED` | NO | — | `FK -> products(id) ON DELETE CASCADE`, `idx_reviews_product_created` | Reviewed product |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `FK -> users(id) ON DELETE RESTRICT`, `UNIQUE (user_id, product_id)` | Authoring customer |
| `rating` | `TINYINT UNSIGNED` | NO | — | `CHECK (rating BETWEEN 1 AND 5)` | 1–5 star rating |
| `title` | `VARCHAR(150)` | YES | `NULL` | — | Review headline |
| `comment` | `TEXT` | YES | `NULL` | — | Review body text |
| `is_verified_purchase` | `BOOLEAN` | NO | `FALSE` | — | Verified buyer indicator |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — | Submission timestamp |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` | Edit timestamp |

---

## 4. Phase 7 Additive Schema Extensions (`database/migrations/V007_1`–`V007_6`)

1. **`payments` & `payment_transactions` (`V007_1`)**: Adds `gateway_order_id`, `gateway_payment_id`, `payment_session_id`, `failure_reason`, `gateway_metadata` on `payments`, plus `payment_transactions` with `UNIQUE (webhook_event_id)` for replay protection.
2. **`cancellation_requests` & `refunds` (`V007_2`)**: Tracks customer cancellation requests (`PENDING`, `APPROVED`, `REJECTED`), admin review notes/actor, and refund execution (`INITIATED`, `PROCESSED`, `FAILED`) with explicit `simulated` flag.
3. **`shipments` & `shipment_status_history` (`V007_3`)**: One tracking header per order (`UNIQUE (order_id)`, `tracking_mode = MANUAL_ADMIN | CARRIER_API`) and append-only status timeline.
4. **`email_notifications` (`V007_4`)**: Deduplicated transactional email dispatch ledger (`UNIQUE (event_key)`) covering `REGISTRATION_WELCOME`, `ORDER_CONFIRMATION`, `PAYMENT_SUCCESS`, `PAYMENT_FAILURE`, `ORDER_CANCELLATION`, `REFUND_UPDATE`, `SHIPMENT_DISPATCHED`, `OUT_FOR_DELIVERY`, `ORDER_DELIVERED`.
5. **`addresses` (`V007_5`)**: Adds optional `address_line2` and `address_type ENUM('HOME','WORK','OTHER')`.
6. **`reviews` (`V007_6`)**: Adds `status ENUM('PENDING','APPROVED','REJECTED') DEFAULT 'APPROVED'`, `moderation_reason`, `moderated_by`, `moderated_at`.
