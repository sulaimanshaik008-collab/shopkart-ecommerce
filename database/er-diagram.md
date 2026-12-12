# ShopKart – Entity-Relationship Diagram (MySQL 8)

This ER diagram covers all **16 normalized tables** across the 7 ShopKart database modules (`InnoDB`, `utf8mb4`).

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigned to"
    USERS ||--o{ ADDRESSES : "has saved"
    USERS ||--o| CARTS : "owns"
    USERS ||--o| WISHLISTS : "owns"
    USERS ||--o{ ORDERS : "places"
    USERS ||--o{ REVIEWS : "writes"
    USERS ||--o{ STOCK_MOVEMENTS : "performs (optional)"

    CATEGORIES ||--o{ PRODUCTS : "contains"
    PRODUCTS ||--o{ PRODUCT_IMAGES : "has gallery"
    PRODUCTS ||--|| INVENTORY : "tracks stock"
    PRODUCTS ||--o{ STOCK_MOVEMENTS : "records audit"
    PRODUCTS ||--o{ CART_ITEMS : "added to"
    PRODUCTS ||--o{ WISHLIST_ITEMS : "saved in"
    PRODUCTS ||--o{ ORDER_ITEMS : "ordered as snapshot"
    PRODUCTS ||--o{ REVIEWS : "receives"

    CARTS ||--o{ CART_ITEMS : "contains"
    WISHLISTS ||--o{ WISHLIST_ITEMS : "contains"
    ADDRESSES ||--o{ ORDERS : "referenced by (nullable)"
    ORDERS ||--o{ ORDER_ITEMS : "contains"
    ORDERS ||--o{ PAYMENTS : "paid via"

    ROLES {
        bigint id PK
        varchar name UK
        varchar description
        timestamp created_at
    }

    USERS {
        bigint id PK
        bigint role_id FK
        varchar full_name
        varchar email UK
        varchar password_hash
        varchar phone
        varchar avatar_url
        enum status
        timestamp created_at
        timestamp updated_at
    }

    ADDRESSES {
        bigint id PK
        bigint user_id FK
        varchar recipient_name
        varchar phone
        varchar street
        varchar city
        varchar state
        varchar postal_code
        varchar country
        boolean is_default
        timestamp created_at
        timestamp updated_at
    }

    CATEGORIES {
        bigint id PK
        varchar name UK
        varchar slug UK
        text description
        varchar image_url
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    PRODUCTS {
        bigint id PK
        bigint category_id FK
        varchar sku UK
        varchar name
        varchar slug UK
        varchar brand
        varchar short_description
        text description
        decimal price
        decimal original_price
        json specifications
        boolean is_featured
        boolean is_trending
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    PRODUCT_IMAGES {
        bigint id PK
        bigint product_id FK
        varchar image_url
        varchar alt_text
        int sort_order
        boolean is_primary
        timestamp created_at
    }

    INVENTORY {
        bigint id PK
        bigint product_id FK
        int quantity_on_hand
        int reserved_quantity
        int low_stock_threshold
        bigint version
        timestamp updated_at
    }

    STOCK_MOVEMENTS {
        bigint id PK
        bigint product_id FK
        enum movement_type
        int quantity_delta
        int balance_after
        varchar reference_type
        bigint reference_id
        varchar note
        bigint created_by FK
        timestamp created_at
    }

    CARTS {
        bigint id PK
        bigint user_id FK
        timestamp created_at
        timestamp updated_at
    }

    CART_ITEMS {
        bigint id PK
        bigint cart_id FK
        bigint product_id FK
        int quantity
        timestamp created_at
        timestamp updated_at
    }

    WISHLISTS {
        bigint id PK
        bigint user_id FK
        timestamp created_at
        timestamp updated_at
    }

    WISHLIST_ITEMS {
        bigint id PK
        bigint wishlist_id FK
        bigint product_id FK
        timestamp created_at
    }

    ORDERS {
        bigint id PK
        varchar order_number UK
        bigint user_id FK
        bigint shipping_address_id FK
        varchar shipping_recipient_name
        varchar shipping_phone
        varchar shipping_street
        varchar shipping_city
        varchar shipping_state
        varchar shipping_postal_code
        varchar shipping_country
        decimal subtotal
        decimal shipping_fee
        decimal tax_amount
        decimal total_amount
        enum status
        varchar estimated_delivery
        timestamp created_at
        timestamp updated_at
    }

    ORDER_ITEMS {
        bigint id PK
        bigint order_id FK
        bigint product_id FK
        varchar product_name
        varchar sku
        varchar product_image_url
        decimal unit_price
        int quantity
        decimal line_total
    }

    PAYMENTS {
        bigint id PK
        bigint order_id FK
        enum payment_method
        varchar provider
        varchar provider_reference
        decimal amount
        char currency
        enum status
        timestamp paid_at
        timestamp created_at
        timestamp updated_at
    }

    REVIEWS {
        bigint id PK
        bigint product_id FK
        bigint user_id FK
        tinyint rating
        varchar title
        text comment
        boolean is_verified_purchase
        timestamp created_at
        timestamp updated_at
    }
```

## Cardinality Decisions Summary

| Relationship | Cardinality | Rationale |
| --- | --- | --- |
| `roles` → `users` | `1:N` | Each user has one primary role (`ROLE_CUSTOMER` or `ROLE_ADMIN`), matching `AuthUser.role`. |
| `users` → `addresses` | `1:N` | A customer can maintain multiple shipping addresses with one marked `is_default`. |
| `categories` → `products` | `1:N` | Each product belongs to a single primary department category. |
| `products` → `product_images` | `1:N` | Supports multi-image product detail galleries with `sort_order` and `is_primary`. |
| `products` ↔ `inventory` | `1:1` | Enforced via `UNIQUE (product_id)`; isolates high-contention stock row locks from catalog reads. |
| `products` → `stock_movements` | `1:N` | Immutable ledger of every restock, order deduction, cancellation restore, refund restore, or manual adjustment. |
| `users` ↔ `carts` | `1:1` | Enforced via `UNIQUE (user_id)`; each user owns one active persistent cart. |
| `carts` → `cart_items` | `1:N` | Each cart contains zero or more distinct products (`UNIQUE (cart_id, product_id)`). |
| `users` ↔ `wishlists` | `1:1` | Enforced via `UNIQUE (user_id)`; separates wishlist container from saved `wishlist_items`. |
| `wishlists` → `wishlist_items` | `1:N` | Prevents duplicate saved products per wishlist (`UNIQUE (wishlist_id, product_id)`). |
| `users` → `orders` | `1:N` | A customer places many orders over time (`ON DELETE RESTRICT` preserves order history). |
| `orders` → `order_items` | `1:N` | Captures immutable line-item snapshots (`product_name`, `sku`, `unit_price`, `line_total`). |
| `orders` → `payments` | `1:N` | Supports payment retries, authorizations, captures, and refunds over an order's lifecycle. |
| `users` / `products` → `reviews` | `1:N` | Each user may write one review per product (`UNIQUE (user_id, product_id)`). |

## Phase 7 Additive Tables (`database/migrations/V007_1`–`V007_6`)

- `payment_transactions` (`N:1` → `payments`, `orders`): Immutable gateway attempt, HMAC verification, webhook deduplication (`UNIQUE (webhook_event_id)`), and refund audit log.
- `cancellation_requests` (`N:1` → `orders`, `users`): Customer cancellation request and admin decision tracking.
- `refunds` (`N:1` → `orders`, `payments`, nullable `cancellation_requests`): Gateway or clearly marked simulated refund execution records (`UNIQUE (refund_reference)`).
- `shipments` (`1:1` → `orders`) & `shipment_status_history` (`N:1` → `shipments`): Manual admin carrier tracking (`tracking_mode = 'MANUAL_ADMIN'`) and chronological status events.
- `email_notifications` (`N:1` → `users` nullable): Deduplicated transactional email audit log (`UNIQUE (event_key)`) across 9 lifecycle events.
- Additive column updates on `payments` (gateway IDs/session/failure reason), `addresses` (`address_line2`, `address_type`), and `reviews` (`status`, `moderation_reason`, `moderated_by`, `moderated_at`).
