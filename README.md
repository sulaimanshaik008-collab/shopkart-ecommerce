# ShopKart
### Full-Stack E-Commerce Platform

[![Java 21](https://img.shields.io/badge/Java-21-007396?style=flat-square&logo=openjdk&logoColor=white)](https://openjdk.org/)
[![Spring Boot 3.4.5](https://img.shields.io/badge/Spring%20Boot-3.4.5-6DB33F?style=flat-square&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![React 19](https://img.shields.io/badge/React-19.1-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript 5.8](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![MySQL 8](https://img.shields.io/badge/MySQL-8.0-4479A1?style=flat-square&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind%20CSS-v4.1-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

ShopKart is a full-stack e-commerce platform engineered with a strict **React SPA -> Spring Boot REST API -> MySQL 8** architecture. It supports two primary personas: **shoppers** browsing products, managing carts/wishlists, checking out in INR, tracking deliveries, and reviewing purchases, and **administrators** managing the catalogue, stock levels, order fulfilment, cancellation/refund approvals, and review moderation.

From a systems perspective, ShopKart enforces **backend pricing authority** (INR subtotal, ₹99 shipping below ₹999, 18% GST), **pessimistic row-level stock locking** (`PESSIMISTIC_WRITE`) with immutable inventory ledgers, **HMAC-SHA256 payment/webhook signature verification with replay protection**, **stateless JWT RBAC** paired with per-IP sliding-window auth rate limiting, and **strict schema validation** (`ddl-auto=validate`) across 22 normalized MySQL tables.

---

## Project Preview

No static screenshot binaries are currently committed in this repository. To display repository previews on GitHub, capture screenshots under a directory such as `docs/screenshots/` and link them here using relative paths:

| Category | Suggested Coverage | Expected Relative Path Pattern |
| --- | --- | --- |
| **Customer Experience** | Homepage automatic promotional carousel, benefits strip, featured & trending grids | `docs/screenshots/customer-home.png` |
| **Product Browsing** | Catalogue filters (category, price range, in-stock), sorting, pagination, and product details gallery | `docs/screenshots/catalog-and-detail.png` |
| **Authentication** | Customer login & registration forms with validation feedback and token restoration | `docs/screenshots/auth-login-register.png` |
| **Shopping Cart & Checkout** | Guest `localStorage` / synced REST cart, INR tax/shipping breakdown, address selector, sandbox payment modal | `docs/screenshots/cart-checkout.png` |
| **Customer Account** | Profile management, address book CRUD, order history, cancellation requests, and manual shipment timeline | `docs/screenshots/account-tracking.png` |
| **Admin Dashboard** | KPI overview, product/category forms, inventory stock movements ledger, order/refund/shipment/review consoles | `docs/screenshots/admin-console.png` |

---

## Core Features

### Customer Storefront
- **Account Registration & Authentication**: Customer signup (`/register`), login (`/login`), session restoration via `/auth/me`, token cleanup on `401`, and route guards (`ProtectedRoute`, `AdminRoute`).
- **Product Discovery & Search**: Homepage automatic promotional carousel (hover pause, mobile swipe, keyboard navigation, reduced-motion support), debounced keyword search, URL-synced category/price/in-stock filters, sorting (`featured`, `price-asc`, `price-desc`, `newest`), and pagination.
- **Categories & Product Details**: Active department browsing, multi-image detail view, stock indicators, specifications JSON rendering, and approved customer reviews.
- **Shopping Cart & Wishlist**: Dual-mode persistence supporting logged-out guest `localStorage` (`shopkart_cart_v1`, `shopkart_wishlist_v1`) and automatic synchronization to MySQL upon login with stock-ceiling validation.
- **Checkout & Order Placement**: Transactional cart-to-order creation with immutable order line snapshots (`unit_price`, `line_total`, shipping snapshot) and server-side INR calculation (`PricingCalculator`).
- **Payment Integration Architecture**: Razorpay-compatible gateway session creation, HMAC-SHA256 signature verification, payment retry flow, and simulated/sandbox mode when live gateway keys are unset.
- **Address Management**: Full customer address book CRUD (`HOME`, `WORK`, `OTHER`), default shipping address toggling, and active-order deletion protection.
- **Order History & Shipment Tracking**: Order detail breakdown with backend-returned totals, payment transaction audit view, customer cancellation submissions (blocked post-dispatch), and manual tracking timelines.
- **Product Reviews & Moderation**: Verified-purchase-flagged review submission (`POST /api/v1/products/{productId}/reviews`) defaulting to `PENDING`, plus editing/deleting personal reviews (`/account`).

### Admin Management Console (`/admin/*`, `ROLE_ADMIN`)
- **Dashboard Analytics**: Live aggregate KPIs (customers, active products, categories, order totals, non-cancelled revenue) and low-stock/out-of-stock alert feeds.
- **Product & Category Management**: Create, update, and soft-deactivate (`is_active = false`) products and categories with duplicate SKU/slug conflict detection (`409`).
- **Inventory & Stock Movement Tracking**: Stock adjustment updates (`PUT /api/v1/inventory/product/{productId}`) and immutable `stock_movements` ledger viewing.
- **Order Management**: Paginated admin order listing and validated order status transitions (`PATCH /api/v1/orders/{id}/status`).
- **Cancellation & Refund Management**: Approve cancellations (triggering single idempotent stock restoration and order cancellation), reject with required reason, and initiate gateway/sandbox refunds.
- **Shipment Management**: Create shipments with carrier & tracking number (`tracking_mode = MANUAL_ADMIN`) and push milestone status transitions (`PROCESSING` -> `PACKED` -> `SHIPPED` -> `IN_TRANSIT` -> `OUT_FOR_DELIVERY` -> `DELIVERED` / `DELIVERY_FAILED` / `RETURNED`).
- **Customer Directory**: Read-only customer listing excluding password hashes (`GET /api/v1/users`) with search, status filtering, and detail inspection modal.
- **Review Moderation**: Approve or reject (`moderation_reason`) pending customer reviews or delete reviews (`/api/v1/admin/reviews/**`).

### Communication & External Integrations
- **Email Notification System**: Database-backed event templates across 9 lifecycle events (registration, order confirmation, payment success/failure, cancellation, refund, shipment milestones) with `UNIQUE(event_key)` deduplication and SMTP abstraction (`SKIPPED_UNCONFIGURED` when `SMTP_HOST` is omitted).
- **Payment Gateway Abstraction**: Pluggable `PaymentGatewayProvider` (`RazorpayPaymentGatewayProvider`) supporting `SANDBOX` simulation cleanly separated from strict fail-closed `LIVE` production checks.
- **Webhook Signature Verification**: Public Razorpay webhook endpoint (`/api/v1/payments/webhook/razorpay`) verifying `X-Razorpay-Signature` via constant-time HMAC-SHA256 and deduplicating events via `UNIQUE(webhook_event_id)`.
- **Manual Shipment Tracking**: Courier abstraction (`CourierProvider`) defaulting to `ManualAdminCourierProvider` without fabricating automated carrier API responses.

---

## Technology Stack

| Layer | Technologies Verified in Workspace |
| --- | --- |
| **Frontend** | React `19.1`, TypeScript `5.8`, Vite `7.3`, Tailwind CSS `v4.1`, React Router `7.4`, Axios `1.8`, Lucide React `0.487` |
| **Backend** | Java `21`, Spring Boot `3.4.5`, Spring Data JPA, Hibernate (`ddl-auto=validate`), Spring Security (stateless JWT via `jjwt 0.12.6`), Bean Validation, Maven |
| **Database** | MySQL `8.0` (`InnoDB`, `utf8mb4_unicode_ci`) across 22 tables |
| **Testing & Docs** | JUnit 5, Spring Boot Test (`MockMvc`), H2 (`MODE=MySQL`), Vitest `5.1`, React Testing Library `16.3`, SpringDoc OpenAPI `2.8.6` (Swagger UI) |
| **Containers & CI** | Multi-stage Dockerfiles (`backend/Dockerfile`, `frontend/Dockerfile` with Nginx), `docker-compose.yml`, GitHub Actions (`.github/workflows/ci.yml`) |

---

## System Architecture

The React frontend communicates exclusively with the Spring Boot REST API over HTTP/HTTPS (`JSON` + `Authorization: Bearer <token>`). Frontend code never connects directly to MySQL and never holds database, JWT signing, payment, or SMTP secrets.

```mermaid
flowchart LR
    Customer["Customer Browser<br/>(React 19 SPA)"] -->|HTTP / JSON + JWT| API
    Admin["Admin Browser<br/>(React 19 Console)"] -->|HTTP / JSON + JWT| API
    RazorpayWH["Payment Gateway Webhook<br/>(HMAC-SHA256 Header)"] -->|POST /webhook/razorpay| API

    subgraph Backend["Spring Boot 3.4.5 Backend (/api/v1)"]
        API["REST Controllers & Security Filters<br/>(AuthRateLimitFilter, JwtAuthFilter, RBAC)"]
        Services["Service Layer<br/>(Transactional Pricing, Inventory Locks, Workflows)"]
        Repos["Spring Data JPA Repositories<br/>(Hibernate Validate)"]
        Gateway["PaymentGatewayProvider<br/>(SANDBOX / LIVE Mode)"]
        Email["EmailNotificationService<br/>(SMTP / SKIPPED_UNCONFIGURED)"]
        Courier["CourierProvider<br/>(MANUAL_ADMIN Tracking)"]

        API --> Services
        Services --> Repos
        Services --> Gateway
        Services --> Email
        Services --> Courier
    end

    Repos -->|JDBC| DB[("MySQL 8 Database<br/>(22 InnoDB Tables)")]
```

Detailed architectural notes live in [docs/architecture.md](./docs/architecture.md).

---

## Database Design & ER Diagram

The database uses **22 normalized InnoDB tables** (`utf8mb4`): **16 baseline tables** defined in [database/schema.sql](./database/schema.sql) and **6 additive tables plus column extensions** added in [database/migrations/V007_1](./database/migrations/V007_1__payment_gateway_columns_and_transactions.sql)–[V007_6](./database/migrations/V007_6__review_moderation_fields.sql). Historical financial and stock ledger tables are protected by `ON DELETE RESTRICT`.

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigned to"
    USERS ||--o{ ADDRESSES : "saves"
    USERS ||--o| CARTS : "owns"
    USERS ||--o| WISHLISTS : "owns"
    USERS ||--o{ ORDERS : "places"
    USERS ||--o{ REVIEWS : "writes"
    USERS ||--o{ REVIEWS : "moderates"
    USERS ||--o{ STOCK_MOVEMENTS : "logs"
    USERS ||--o{ CANCELLATION_REQUESTS : "submits"
    USERS ||--o{ CANCELLATION_REQUESTS : "reviews"
    USERS ||--o{ REFUNDS : "initiates"
    USERS ||--o{ SHIPMENT_STATUS_HISTORY : "updates"
    USERS ||--o{ EMAIL_NOTIFICATIONS : "receives"

    CATEGORIES ||--o{ PRODUCTS : "contains"
    PRODUCTS ||--o{ PRODUCT_IMAGES : "has"
    PRODUCTS ||--|| INVENTORY : "tracks"
    PRODUCTS ||--o{ STOCK_MOVEMENTS : "audits"
    PRODUCTS ||--o{ CART_ITEMS : "in cart"
    PRODUCTS ||--o{ WISHLIST_ITEMS : "saved in"
    PRODUCTS ||--o{ ORDER_ITEMS : "ordered in"
    PRODUCTS ||--o{ REVIEWS : "receives"

    CARTS ||--o{ CART_ITEMS : "contains"
    WISHLISTS ||--o{ WISHLIST_ITEMS : "contains"
    ADDRESSES ||--o{ ORDERS : "shipped to"

    ORDERS ||--o{ ORDER_ITEMS : "contains"
    ORDERS ||--o{ PAYMENTS : "paid by"
    ORDERS ||--o{ PAYMENT_TRANSACTIONS : "audits"
    ORDERS ||--o{ CANCELLATION_REQUESTS : "cancelled via"
    ORDERS ||--o{ REFUNDS : "refunded via"
    ORDERS ||--o| SHIPMENTS : "tracked by"

    PAYMENTS ||--o{ PAYMENT_TRANSACTIONS : "records"
    PAYMENTS ||--o{ REFUNDS : "reversed by"
    CANCELLATION_REQUESTS ||--o{ REFUNDS : "triggers"
    SHIPMENTS ||--o{ SHIPMENT_STATUS_HISTORY : "logs milestones"

    ROLES {
        bigint id PK
        varchar name UK
    }
    USERS {
        bigint id PK
        bigint role_id FK
        varchar full_name
        varchar email UK
        varchar password_hash
        enum status
    }
    ADDRESSES {
        bigint id PK
        bigint user_id FK
        varchar street
        varchar address_line2
        enum address_type
        boolean is_default
    }
    CATEGORIES {
        bigint id PK
        varchar name UK
        varchar slug UK
        boolean is_active
    }
    PRODUCTS {
        bigint id PK
        bigint category_id FK
        varchar sku UK
        varchar slug UK
        decimal price
        json specifications
        boolean is_active
    }
    PRODUCT_IMAGES {
        bigint id PK
        bigint product_id FK
        varchar image_url
        int sort_order
        boolean is_primary
    }
    INVENTORY {
        bigint id PK
        bigint product_id FK
        int quantity_on_hand
        int reserved_quantity
        bigint version
    }
    STOCK_MOVEMENTS {
        bigint id PK
        bigint product_id FK
        enum movement_type
        int quantity_delta
        bigint created_by FK
    }
    CARTS {
        bigint id PK
        bigint user_id FK
    }
    CART_ITEMS {
        bigint id PK
        bigint cart_id FK
        bigint product_id FK
        int quantity
    }
    WISHLISTS {
        bigint id PK
        bigint user_id FK
    }
    WISHLIST_ITEMS {
        bigint id PK
        bigint wishlist_id FK
        bigint product_id FK
    }
    ORDERS {
        bigint id PK
        varchar order_number UK
        bigint user_id FK
        bigint shipping_address_id FK
        decimal total_amount
        enum status
    }
    ORDER_ITEMS {
        bigint id PK
        bigint order_id FK
        bigint product_id FK
        decimal unit_price
        int quantity
    }
    PAYMENTS {
        bigint id PK
        bigint order_id FK
        enum payment_method
        varchar gateway_order_id
        varchar gateway_payment_id
        enum status
    }
    PAYMENT_TRANSACTIONS {
        bigint id PK
        bigint payment_id FK
        bigint order_id FK
        enum transaction_type
        varchar webhook_event_id UK
        boolean signature_verified
    }
    CANCELLATION_REQUESTS {
        bigint id PK
        bigint order_id FK
        bigint user_id FK
        enum status
        bigint reviewed_by FK
    }
    REFUNDS {
        bigint id PK
        bigint order_id FK
        bigint payment_id FK
        bigint cancellation_request_id FK
        varchar refund_reference UK
        bigint initiated_by FK
        enum status
    }
    SHIPMENTS {
        bigint id PK
        bigint order_id FK
        varchar tracking_number
        enum tracking_mode
        enum status
    }
    SHIPMENT_STATUS_HISTORY {
        bigint id PK
        bigint shipment_id FK
        enum status
        bigint updated_by FK
    }
    REVIEWS {
        bigint id PK
        bigint product_id FK
        bigint user_id FK
        tinyint rating
        enum status
        bigint moderated_by FK
    }
    EMAIL_NOTIFICATIONS {
        bigint id PK
        bigint user_id FK
        enum event_type
        varchar event_key UK
        enum delivery_status
    }
```

### Database Domains
- **Identity & Access Management (`roles`, `users`, `addresses`)**: Role lookup (`ROLE_CUSTOMER`, `ROLE_ADMIN`), BCrypt credential storage, account lifecycle statuses, and multi-address shipping books.
- **Product Catalogue (`categories`, `products`, `product_images`)**: Department hierarchy, unique SKU/slug constraints, INR pricing (`DECIMAL(12,2)`), and native MySQL `JSON` specifications.
- **Inventory (`inventory`, `stock_movements`)**: Dedicated 1:1 stock counters for isolated `PESSIMISTIC_WRITE` locks and immutable stock movement audit logs (`ORDER_PLACED`, `ORDER_CANCELLED`, `ORDER_REFUNDED`, manual restocks/adjustments).
- **Shopping Cart & Wishlist (`carts`, `cart_items`, `wishlists`, `wishlist_items`)**: Per-user persistent containers synchronized with frontend session state.
- **Orders & Payments (`orders`, `order_items`, `payments`, `payment_transactions`)**: Order snapshots protecting historical pricing/addresses, gateway attempts, HMAC audit records, and webhook deduplication.
- **Cancellations & Refunds (`cancellation_requests`, `refunds`)**: Customer request submissions, admin approval/rejection decisions, and idempotent stock/refund execution.
- **Shipment Tracking (`shipments`, `shipment_status_history`)**: One-to-one order shipment records (`MANUAL_ADMIN`) and chronological status checkpoints.
- **Customer Reviews (`reviews`)**: One review per user/product with moderation states (`PENDING`, `APPROVED`, `REJECTED`).
- **Notifications (`email_notifications`)**: Idempotent email render & dispatch log (`SKIPPED_UNCONFIGURED`, `SENT`, `SIMULATED`, `FAILED`).

Standalone schema details and column dictionaries: [database/er-diagram.md](./database/er-diagram.md) and [database/data-dictionary.md](./database/data-dictionary.md).

---

## Project Directory Structure

```text
ShopKart/
├── .github/workflows/ci.yml        # GitHub Actions pipeline (Maven H2 suite + Frontend checks)
├── docker-compose.yml              # Isolated containerized MySQL (3307), backend (8080), Nginx frontend (3000)
├── docker/init-mysql.sh            # Schema + Phase 7 migration bootstrapper for shopkart_docker_dev
├── backend/
│   ├── pom.xml                     # Spring Boot 3.4.5, Java 21, Security, JPA, JJWT, SpringDoc dependencies
│   ├── .env.example                # Backend environment variable template
│   ├── Dockerfile                  # Multi-stage Maven + Temurin JRE non-root container image
│   └── src/
│       ├── main/java/com/shopkart/
│       │   ├── config/             # CORS, pricing, rate-limit, OpenAPI, gateway, email, courier config
│       │   ├── controller/         # 19 REST controllers under /api/v1/** and /api/health/**
│       │   ├── dto/                # Java record request/response DTOs & ApiResponse envelope
│       │   ├── entity/             # 22 JPA entities & MySQL ENUM mappings
│       │   ├── exception/          # Global exception handler & domain exceptions
│       │   ├── repository/         # Spring Data JPA repositories & pessimistic lock queries
│       │   ├── security/           # SecurityConfig, JwtService, JwtAuthenticationFilter, AuthRateLimitFilter
│       │   └── service/            # Transactional services, gateway/email/courier providers
│       ├── main/resources/         # application.yml & application-prod.yml
│       └── test/java/com/shopkart/ # JUnit 5 + MockMvc H2 integration & unit test suites
├── database/
│   ├── schema.sql                  # Baseline 16-table MySQL 8 DDL
│   ├── seed.sql                    # Sample local development dataset
│   ├── migrations/                 # Sequential additive scripts V007_1 through V007_6
│   ├── er-diagram.md               # Standalone 22-table ER diagram & cardinality notes
│   └── data-dictionary.md          # Table & column reference
├── docs/                           # Architecture, migrations, security, testing, Docker & deployment runbooks
└── frontend/
    ├── package.json                # React 19, Vite 7, Tailwind v4, Vitest dependencies
    ├── .env.example                # Frontend environment variable template
    ├── Dockerfile & nginx.conf     # Multi-stage Vite build + Nginx SPA serving
    ├── vercel.json                 # Vercel SPA rewrite configuration
    └── src/
        ├── components/             # common/, customer/ (HeroBanner carousel, ProductCard, etc.), admin/
        ├── contexts/               # AuthContext, CartContext, WishlistContext, StoreDataContext
        ├── data/                   # Promotional carousel slide config & local mock datasets
        ├── hooks/                  # Context consumer hooks
        ├── layouts/                # CustomerLayout & AdminLayout
        ├── pages/                  # customer/ and admin/ route views
        ├── services/               # apiClient (JWT interceptor), DTO mappers & REST service modules
        ├── test/                   # Vitest + React Testing Library test suites
        ├── types/                  # Domain TypeScript interfaces
        └── utils/                  # INR currency/date formatters & form validators
```

---

## API Documentation

When running locally (`default` profile), interactive API documentation is available via SpringDoc OpenAPI:
- **Swagger UI**: `http://localhost:8080/swagger-ui.html`
- **OpenAPI JSON**: `http://localhost:8080/v3/api-docs`

*(Both endpoints are disabled by default in `application-prod.yml` via `SPRINGDOC_API_DOCS_ENABLED=false` and `SPRINGDOC_SWAGGER_UI_ENABLED=false`.)*

### Endpoint Summary (`/api/v1/**` & `/api/health`)

| Group | Method & Path | Access | Description |
| --- | --- | --- | --- |
| **Health** | `GET /api/health`, `GET /api/health/database` | Public | Application & live MySQL connectivity probes |
| **Authentication** | `POST /api/v1/auth/register`, `POST /api/v1/auth/login` | Public (Rate-limited) | Customer signup & JWT issuance |
| | `GET /api/v1/auth/me` | Authenticated | Current authenticated user & addresses |
| **Users** | `GET /api/v1/users/{id}`, `PUT /api/v1/users/{id}/profile`, `GET /api/v1/users/{id}/addresses` | Owner / `ROLE_ADMIN` | User profile & address retrieval / profile update |
| | `GET /api/v1/users` | `ROLE_ADMIN` | Admin customer directory |
| **Addresses** | `GET/POST /api/v1/addresses`, `GET/PUT/DELETE /api/v1/addresses/{id}`, `PATCH /api/v1/addresses/{id}/default` | Authenticated (Owner) | Customer address book CRUD |
| **Categories** | `GET /api/v1/categories`, `GET /api/v1/categories/{id}` | Public | Browse active categories |
| | `POST /api/v1/categories`, `PUT /api/v1/categories/{id}`, `PATCH /api/v1/categories/{id}/deactivate` | `ROLE_ADMIN` | Create, update, deactivate categories |
| **Products** | `GET /api/v1/products`, `/featured`, `/trending`, `GET /api/v1/products/{id}` | Public | Search, filter (`categoryId`, `minPrice`, `maxPrice`, `inStockOnly`), sort, paginate |
| | `POST /api/v1/products`, `PUT /api/v1/products/{id}`, `PATCH /api/v1/products/{id}/deactivate` | `ROLE_ADMIN` | Create, update, soft-deactivate products |
| **Cart** | `GET /api/v1/cart`, `POST /api/v1/cart/items`, `PUT/DELETE /api/v1/cart/items/{productId}` | Authenticated | Persistent shopping cart & INR totals |
| **Wishlist** | `GET /api/v1/wishlist`, `POST/DELETE /api/v1/wishlist/items/{productId}` | Authenticated | Saved product wishlist |
| **Orders** | `POST /api/v1/orders`, `GET /api/v1/orders/my`, `GET /api/v1/orders/{id}` | Authenticated (Owner/Admin) | Transactional order placement & order history |
| | `GET /api/v1/orders`, `GET /api/v1/orders/user/{userId}`, `PATCH /api/v1/orders/{id}/status` | `ROLE_ADMIN` | Admin order listing & status updates |
| **Cancellations** | `POST /api/v1/orders/{orderId}/cancellations`, `GET /api/v1/orders/{orderId}/cancellations`, `/refunds`, `GET /api/v1/cancellations/my` | Authenticated (Owner) | Customer cancellation request & refund status |
| **Payments** | `POST /api/v1/payments`, `/gateway/order`, `/gateway/retry`, `/gateway/verify`, `/gateway/sandbox-complete`, `/gateway/fail` | Authenticated (Owner) | Payment creation, gateway session, HMAC verification, sandbox testing |
| | `POST /api/v1/payments/webhook/razorpay` | Public (HMAC header) | Payment webhook handler with replay check |
| | `GET /api/v1/payments/{id}`, `GET /api/v1/payments/order/{orderId}`, `/order/{orderId}/transactions` | Authenticated (Owner/Admin) | Payment & immutable transaction logs |
| **Shipments** | `GET /api/v1/orders/{orderId}/shipment` | Authenticated (Owner/Admin) | Customer tracking timeline (`MANUAL_ADMIN`) |
| **Reviews** | `GET /api/v1/products/{productId}/reviews` | Public | List `APPROVED` reviews for product |
| | `POST /api/v1/products/{productId}/reviews`, `GET /api/v1/reviews/my`, `PUT/DELETE /api/v1/reviews/{reviewId}` | Authenticated (Owner) | Submit (enters `PENDING`) & manage own reviews |
| **Notifications** | `GET /api/v1/notifications/my`, `GET /api/v1/notifications/order/{orderId}` | Authenticated (Owner/Admin) | Email delivery log visibility |
| **Admin Ops** | `GET/PUT /api/v1/inventory/product/{productId}`, `GET /low-stock`, `/movements` | `ROLE_ADMIN` | Stock adjustments & stock movement audit |
| | `GET /api/v1/admin/cancellations`, `POST /cancellations/{id}/approve`, `/reject`, `POST /orders/{orderId}/refund` | `ROLE_ADMIN` | Cancellation moderation & refund execution |
| | `GET/POST /api/v1/admin/shipments`, `PATCH /api/v1/admin/shipments/{id}/status` | `ROLE_ADMIN` | Manual shipment creation & milestone updates |
| | `GET /api/v1/admin/reviews`, `PATCH /{id}/approve`, `/{id}/reject`, `DELETE /{id}` | `ROLE_ADMIN` | Review moderation queue |

---

## Application Setup (Windows / Local Development)

### Prerequisites
- **Java 21** (OpenJDK / Temurin 21)
- **Maven 3.9+**
- **Node.js 20+ / 22** and **npm**
- **MySQL 8.0** running locally on port `3306`

### Setup Steps

1. **Clone the repository**
   ```powershell
   git clone https://github.com/sulaimanshaik008-collab/shopkart-ecommerce.git
   cd ShopKart
   ```

2. **Create and initialize a fresh MySQL database**
   Create `shopkart_db` in MySQL 8 and execute the schema + migrations (only on a fresh database; never overwrite existing live data):
   ```sql
   CREATE DATABASE IF NOT EXISTS shopkart_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
   ```powershell
   mysql -u root -p shopkart_db < database\schema.sql
   mysql -u root -p shopkart_db < database\migrations\V007_1__payment_gateway_columns_and_transactions.sql
   mysql -u root -p shopkart_db < database\migrations\V007_2__cancellation_requests_and_refunds.sql
   mysql -u root -p shopkart_db < database\migrations\V007_3__shipments_and_status_history.sql
   mysql -u root -p shopkart_db < database\migrations\V007_4__email_notification_logs.sql
   mysql -u root -p shopkart_db < database\migrations\V007_5__address_crud_fields.sql
   mysql -u root -p shopkart_db < database\migrations\V007_6__review_moderation_fields.sql
   # Optional local sample data (fresh local dev database only):
   mysql -u root -p shopkart_db < database\seed.sql
   ```

3. **Configure backend environment variables**
   Copy `backend/.env.example` to `backend/.env` and fill in your local MySQL credentials and a 32+ character `JWT_SECRET` (do not commit `.env`):
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```

4. **Start the Spring Boot backend**
   `application.yml` automatically imports optional `backend/.env` on startup:
   ```powershell
   cd backend
   mvn spring-boot:run
   ```
   Wait for Tomcat on `http://localhost:8080` and verify `GET http://localhost:8080/api/health/database`.

5. **Configure frontend environment variables**
   Copy `frontend/.env.example` to `frontend/.env`:
   ```powershell
   cd ..\frontend
   Copy-Item .env.example .env
   ```

6. **Install dependencies and start the Vite dev server**
   ```powershell
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

---

## Environment Variables

### Backend (`backend/.env` / Host Environment)

| Category | Variable(s) | Notes |
| --- | --- | --- |
| **Database** | `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `DB_USE_SSL`, `DB_REQUIRE_SSL`, `DB_POOL_SIZE` | Never commit real database credentials. Production requires SSL flags enabled (`application-prod.yml`). |
| **Server & CORS** | `SERVER_PORT`, `CORS_ALLOWED_ORIGINS`, `SPRING_PROFILES_ACTIVE` | `CORS_ALLOWED_ORIGINS` must match the exact frontend origin (e.g. `http://localhost:5173`). |
| **JWT & Auth Limit** | `JWT_SECRET`, `JWT_EXPIRATION_MS`, `AUTH_RATE_LIMIT_ENABLED`, `AUTH_RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_WINDOW_SECONDS` | `JWT_SECRET` must be at least 32 bytes (256 bits) for HS256 signing. |
| **Payment Gateway** | `PAYMENT_GATEWAY_PROVIDER`, `PAYMENT_GATEWAY_MODE`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SANDBOX_GATEWAY_SIGNING_KEY` | `SANDBOX` for local testing; `LIVE` fails closed if Razorpay keys are absent. |
| **SMTP Email** | `EMAIL_ENABLED`, `EMAIL_REQUIRE_SMTP`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_STARTTLS` | Leave `SMTP_HOST` empty in local development to safely log `SKIPPED_UNCONFIGURED` without sending real mail. |
| **Courier & Docs** | `COURIER_PROVIDER`, `COURIER_API_BASE_URL`, `COURIER_API_KEY`, `COURIER_API_SECRET`, `COURIER_WEBHOOK_SECRET`, `SPRINGDOC_API_DOCS_ENABLED`, `SPRINGDOC_SWAGGER_UI_ENABLED` | Defaults to `MANUAL_ADMIN` tracking and Swagger disabled in `prod`. |

### Frontend (`frontend/.env`)

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Spring Boot API base URL (e.g., `http://localhost:8080/api/v1` locally; falls back to `/api/v1` in production builds). |
| `VITE_USE_MOCK_DATA` | Set to `false` for live API integration (`true` enables local static demo fallback). |

---

## Testing

### Backend (Isolated H2 MySQL-Mode Suite)
```powershell
cd backend
mvn -B test
mvn -B clean package
```
- **Observed Result**: **41/41 tests passing** (`0` failures, `0` skipped) across JUnit 5 unit tests and `MockMvc` integration suites (`AuthControllerIntegrationTest`, `CatalogAndSecurityIntegrationTest`, `AdminManagementIntegrationTest`, `CartWishlistReviewIntegrationTest`, `OrderTransactionIntegrationTest`, `Phase7WorkflowsIntegrationTest`, `HealthControllerIntegrationTest`, `AuthRateLimitFilterTest`, `JwtServiceTest`, `PricingCalculatorTest`, `GatewayReadinessTest`, `EmailTemplateAndReadinessTest`, `CourierProviderTest`, `ShipmentServiceTest`, `CancellationAndRefundServiceTest`).

### Frontend (TypeScript, Vitest & Vite Build)
```powershell
cd frontend
npm run typecheck
npm test
npm run build
```
- **Observed Result**: `tsc --noEmit` **0 errors**, Vitest **12/12 test files / 35/35 tests passing**, `vite build` clean production bundle.

Testing details and environment isolation notes are documented in [docs/TESTING.md](./docs/TESTING.md).

---

## Security & Engineering Decisions

- **Stateless JWT Authentication & RBAC**: `JwtService` issues HMAC-SHA256 tokens carrying user email, ID, and role; `SecurityConfig` configures stateless sessions and method/URL RBAC (`ROLE_CUSTOMER`, `ROLE_ADMIN`), returning uniform JSON `401`/`403` errors via `RestAuthenticationEntryPoint` and `RestAccessDeniedHandler`.
- **BCrypt Password Hashing & Rate Limiting**: Passwords use `BCryptPasswordEncoder`; `AuthRateLimitFilter` limits `POST /api/v1/auth/login` and `/register` bursts per IP (`HTTP 429` + `Retry-After`) while exempting catalog read requests.
- **Service-Layer Ownership Checks**: Cart, wishlist, address book, order detail, cancellation, payment, shipment, notification, and review endpoints verify authenticated caller ownership against entity user IDs (`403 AccessDeniedException` on cross-user access).
- **DTO Boundaries & Validation**: Entities are never serialized directly by controllers; Bean Validation (`@Valid`) and `GlobalExceptionHandler` return sanitized field errors without exposing stack traces in `prod`.
- **Hibernate `ddl-auto=validate`**: Hibernate never mutates schema automatically on startup; additive SQL migrations (`V007_1`–`V007_6`) preserve historical columns and data.
- **Isolated H2 Test Profile**: Maven tests run under `@ActiveProfiles("test")` (`jdbc:h2:mem:shopkart_testdb;MODE=MySQL`), ensuring automated test runs never touch real MySQL databases.
- **Payment Integrity & Webhook Replay Protection**: Checkout totals are computed exclusively server-side (`PricingCalculator`); payment verification checks HMAC-SHA256 signatures before marking orders `PROCESSING`/`CAPTURED`; webhooks deduplicate using `UNIQUE(webhook_event_id)`.

---

## Current Integration Status

| Capability | Current Mode & Limitation |
| --- | --- |
| **Payment Gateway (Razorpay Abstraction)** | Local runs default to `PAYMENT_GATEWAY_MODE=SANDBOX` (creating simulated `SANDBOX_RAZORPAY` sessions/signatures without real money movement). Live settlement requires configuring `PAYMENT_GATEWAY_MODE=LIVE` and valid `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` environment variables (fails closed if missing). |
| **Email Dispatch (SMTP)** | When `SMTP_HOST` is omitted, transactional emails are rendered into HTML/text and logged safely in `email_notifications` with `delivery_status = SKIPPED_UNCONFIGURED`. Live delivery requires configuring host SMTP credentials via env vars. |
| **Shipment & Courier Tracking** | Operates via `MANUAL_ADMIN` (`ManualAdminCourierProvider`), where administrators enter carrier names, tracking numbers, and chronological milestones manually. Automated external courier API synchronization is stubbed behind configuration guards. |
| **Admin Seed Credentials & Containers** | In `database/seed.sql`, the seeded admin account carries a placeholder hash (not usable without explicit provisioning). Dockerfiles and `docker-compose.yml` are prepared and documented in [docs/DOCKER_GUIDE.md](./docs/DOCKER_GUIDE.md), though local container execution was not run because Docker Engine is not installed on this workstation. |
