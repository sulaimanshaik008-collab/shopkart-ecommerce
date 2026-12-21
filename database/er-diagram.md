# ShopKart – Entity-Relationship Diagram (MySQL 8)

This ER diagram documents all **22 normalized InnoDB (`utf8mb4`) tables** defined across the core baseline schema ([schema.sql](./schema.sql)) and the additive Phase 7 migrations ([V007_1](./migrations/V007_1__payment_gateway_columns_and_transactions.sql)–[V007_6](./migrations/V007_6__review_moderation_fields.sql)).

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigned to"
    USERS ||--o{ ADDRESSES : "has saved"
    USERS ||--o| CARTS : "owns"
    USERS ||--o| WISHLISTS : "owns"
    USERS ||--o{ ORDERS : "places"
    USERS ||--o{ REVIEWS : "writes"
    USERS ||--o{ REVIEWS : "moderates (optional)"
    USERS ||--o{ STOCK_MOVEMENTS : "performs (optional)"
    USERS ||--o{ CANCELLATION_REQUESTS : "submits"
    USERS ||--o{ CANCELLATION_REQUESTS : "reviews (optional)"
    USERS ||--o{ REFUNDS : "initiates (optional)"
    USERS ||--o{ SHIPMENT_STATUS_HISTORY : "updates (optional)"
    USERS ||--o{ EMAIL_NOTIFICATIONS : "receives (optional)"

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
    ORDERS ||--o{ PAYMENT_TRANSACTIONS : "logs events"
    ORDERS ||--o{ CANCELLATION_REQUESTS : "requested for"
    ORDERS ||--o{ REFUNDS : "refunded for"
    ORDERS ||--o| SHIPMENTS : "fulfilled by"

    PAYMENTS ||--o{ PAYMENT_TRANSACTIONS : "tracks attempts"
    PAYMENTS ||--o{ REFUNDS : "reversed by"
    CANCELLATION_REQUESTS ||--o{ REFUNDS : "triggers (optional)"
    SHIPMENTS ||--o{ SHIPMENT_STATUS_HISTORY : "records timeline"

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
        varchar address_line2
        varchar city
        varchar state
        varchar postal_code
        varchar country
        enum address_type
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
        varchar gateway_order_id
        varchar gateway_payment_id
        varchar payment_session_id
        decimal amount
        char currency
        enum status
        varchar failure_reason
        text gateway_metadata
        timestamp paid_at
        timestamp created_at
        timestamp updated_at
    }

    PAYMENT_TRANSACTIONS {
        bigint id PK
        bigint payment_id FK
        bigint order_id FK
        enum transaction_type
        varchar gateway_provider
        varchar gateway_order_id
        varchar gateway_payment_id
        varchar webhook_event_id UK
        decimal amount
        char currency
        varchar status
        boolean signature_verified
        boolean simulated
        varchar details
        timestamp created_at
    }

    CANCELLATION_REQUESTS {
        bigint id PK
        bigint order_id FK
        bigint user_id FK
        varchar reason
        enum status
        varchar admin_note
        bigint reviewed_by FK
        timestamp reviewed_at
        timestamp created_at
        timestamp updated_at
    }

    REFUNDS {
        bigint id PK
        bigint order_id FK
        bigint payment_id FK
        bigint cancellation_request_id FK
        decimal amount
        char currency
        varchar provider
        varchar gateway_refund_id
        varchar refund_reference UK
        enum status
        boolean simulated
        varchar reason
        bigint initiated_by FK
        timestamp processed_at
        timestamp created_at
        timestamp updated_at
    }

    SHIPMENTS {
        bigint id PK
        bigint order_id FK
        varchar carrier_name
        varchar tracking_number
        enum tracking_mode
        enum status
        timestamp shipped_at
        date estimated_delivery_date
        timestamp delivered_at
        varchar notes
        timestamp created_at
        timestamp updated_at
    }

    SHIPMENT_STATUS_HISTORY {
        bigint id PK
        bigint shipment_id FK
        enum status
        varchar location
        varchar note
        bigint updated_by FK
        timestamp created_at
    }

    REVIEWS {
        bigint id PK
        bigint product_id FK
        bigint user_id FK
        tinyint rating
        varchar title
        text comment
        boolean is_verified_purchase
        enum status
        varchar moderation_reason
        bigint moderated_by FK
        timestamp moderated_at
        timestamp created_at
        timestamp updated_at
    }

    EMAIL_NOTIFICATIONS {
        bigint id PK
        bigint user_id FK
        varchar recipient_email
        enum event_type
        varchar event_key UK
        varchar reference_type
        bigint reference_id
        varchar subject
        text text_body
        text html_body
        varchar provider
        enum delivery_status
        varchar error_message
        timestamp sent_at
        timestamp created_at
    }
```

## Cardinality & Domain Summary

| Domain | Tables | Key Constraints & Rationale |
| --- | --- | --- |
| Identity & Access | `roles`, `users`, `addresses` | `users.role_id` (`N:1`) enforces single-role RBAC (`ROLE_CUSTOMER`, `ROLE_ADMIN`); `addresses` supports customer shipping address book CRUD (`address_line2`, `address_type`, `is_default`). |
| Catalogue & Inventory | `categories`, `products`, `product_images`, `inventory`, `stock_movements` | `inventory` is `1:1` per product (`UNIQUE(product_id)`) to isolate pessimistic row locks; `stock_movements` stores an immutable inventory audit ledger. |
| Cart & Wishlist | `carts`, `cart_items`, `wishlists`, `wishlist_items` | One cart and one wishlist per user (`UNIQUE(user_id)`), with composite uniqueness preventing duplicate product rows inside a container. |
| Orders & Payments | `orders`, `order_items`, `payments`, `payment_transactions` | `order_items` captures immutable SKU/price snapshots; `payments` stores checkout attempts; `payment_transactions` logs HMAC verification and enforces webhook idempotency (`UNIQUE(webhook_event_id)`). |
| Cancellations & Refunds | `cancellation_requests`, `refunds` | Links customer cancellation workflows to optional refunds and single-use stock restoration while preserving auditability (`ON DELETE RESTRICT` on financial records). |
| Shipments | `shipments`, `shipment_status_history` | One shipment per order (`UNIQUE(order_id)`) supporting `MANUAL_ADMIN` tracking and ordered milestone history rows. |
| Reviews & Notifications | `reviews`, `email_notifications` | Enforces one review per user per product (`UNIQUE(user_id, product_id)`) with moderation workflow; `email_notifications` deduplicates lifecycle alerts via `UNIQUE(event_key)`. |
