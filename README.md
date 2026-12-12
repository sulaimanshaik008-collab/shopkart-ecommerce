# ShopKart – Full-Stack E-Commerce Platform

---

## 1. Project Overview

**ShopKart** is a full-stack e-commerce web application consisting of a **Customer Shopping Storefront** and a role-protected **Admin Management Console**, backed by a **Spring Boot REST API** and a normalized **MySQL 8** relational database.

- **Currency**: INR (`₹`, formatted with locale `en-IN`)
- **Pricing Rules**: Free shipping at or above `₹999.00`, standard shipping `₹99.00` below threshold, `18%` GST calculated authoritatively on the backend (`PricingCalculator`)

---

## 2. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript (`strict: true`), Vite 7, Tailwind CSS v4, React Router 7, Axios, Lucide React, Vitest + React Testing Library |
| **Backend** | Java 21, Spring Boot 3.4.5, Spring Security, Stateless JWT (`jjwt` 0.12.6), Spring Data JPA / Hibernate (`ddl-auto=validate`), Bean Validation, SpringDoc OpenAPI, Maven |
| **Database** | MySQL 8.0.46 (`shopkart_db`, 16 InnoDB `utf8mb4` tables); H2 in-memory DB for isolated backend integration tests |

---

## 3. Architecture

```text
React 19 Frontend (Vite SPA)  ──HTTPS / JSON + Bearer JWT──▶  Spring Boot 3.4.5 REST API (/api/v1/**)  ──JDBC / JPA──▶  MySQL 8 Database
```

- **Strict Layer Separation**: The frontend never connects directly to MySQL and never holds database credentials.
- **Authoritative Backend**: Product pricing, INR shipping/GST/totals, pessimistic inventory locking (`PESSIMISTIC_WRITE`), stock movement audit records, and role-based access control (`ROLE_CUSTOMER`, `ROLE_ADMIN`) are enforced server-side.
- Additional details: [docs/architecture.md](docs/architecture.md).

---

## 4. Features

### Customer Storefront
- **Public Catalog**: Homepage (`/`), category navigation, product listing (`/products`) with debounced search, category/price/stock filters, sorting (`featured`, `price-asc`, `price-desc`, `newest`), and pagination.
- **Product Details (`/products/:id`)**: Image gallery, discount/stock badges, specifications, approved customer reviews (`GET /api/v1/products/{id}/reviews`), and signed-in review submission/editing into moderation.
- **Authentication & Guards**: Registration (`/register`), JWT login (`/login`), `/auth/me` startup session restoration, `ProtectedRoute` (`/checkout`, `/account`), and logout.
- **Cart & Wishlist (`/cart`, `/wishlist`)**: Dual-mode guest `localStorage` (`shopkart_cart_v1`, `shopkart_wishlist_v1`) plus authenticated REST cart/wishlist sync on login and stock-ceiling validation.
- **Checkout & Account (`/checkout`, `/account`)**: Address book CRUD (`/api/v1/addresses`), transactional checkout (`POST /api/v1/orders`), server-verified Razorpay-compatible gateway checkout modal + retry + webhooks (`/api/v1/payments/gateway/**`), profile updates (`PUT /api/v1/users/{id}/profile`), order history (`GET /api/v1/orders/my`), manual shipment tracking timeline (`/api/v1/orders/{id}/shipment`), cancellation requests & refund status (`/api/v1/orders/{id}/cancellations`, `/refunds`), notification status logs (`/api/v1/notifications/my`), and customer review management (`/api/v1/reviews/my`).

### Admin Management Console (`/admin/*`, `ROLE_ADMIN`)
- **Dashboard (`/admin`)**: Real backend KPIs (customers, active products, categories, orders, total revenue), live order-status breakdown, and low-stock/out-of-stock alerts.
- **Products & Categories (`/admin/products`, `/admin/categories`)**: Create, edit, and deactivate products/categories with conflict (`409`) and validation (`400`) handling.
- **Inventory (`/admin/inventory`)**: Stock status filtering, stock-level/threshold updates (`PUT /api/v1/inventory/product/{id}`), and `stock_movements` audit history.
- **Orders, Cancellations & Shipments (`/admin/orders`)**: Paginated order listing, backend-enforced status transitions (`PATCH /api/v1/orders/{id}/status`), cancellation request moderation (`/api/v1/admin/cancellations/**`), refund initiation (`/api/v1/admin/orders/{id}/refund`), manual shipment creation & tracking updates (`/api/v1/admin/shipments/**`).
- **Reviews & Customers (`/admin/reviews`, `/admin/customers`)**: Review moderation queue (`/api/v1/admin/reviews/**`: approve, reject with reason, delete) and read-only customer directory (`GET /api/v1/users`).

---

## 5. Database Overview

MySQL 8 schema ([database/schema.sql](database/schema.sql)) defines **16** base InnoDB tables (`roles`, `users`, `addresses`, `categories`, `products`, `product_images`, `inventory`, `stock_movements`, `carts`, `cart_items`, `wishlists`, `wishlist_items`, `orders`, `order_items`, `payments`, `reviews`), plus **Phase 7 additive migrations** ([database/migrations/](database/migrations/)) adding `payment_transactions`, `cancellation_requests`, `refunds`, `shipments`, `shipment_status_history`, `email_notifications`, and non-destructive column extensions on `payments`, `addresses`, and `reviews`. See [docs/DATABASE_MIGRATIONS.md](docs/DATABASE_MIGRATIONS.md).

- Historical orders, payments, and stock audit records are protected via `ON DELETE RESTRICT`.
- Schema details: [database/er-diagram.md](database/er-diagram.md) and [database/data-dictionary.md](database/data-dictionary.md).

---

## 6. Local Setup

1. **MySQL 8**: Ensure MySQL is running and initialize `shopkart_db` using `database/schema.sql` (and optionally `database/seed.sql` for local development data only).
2. **Backend Env**: Copy `backend/.env.example` to `backend/.env` and set your local DB credentials and a `>= 32`-character `JWT_SECRET`.
3. **Frontend Env**: Copy `frontend/.env.example` to `frontend/.env` (`VITE_API_BASE_URL=http://localhost:8080/api/v1`, `VITE_USE_MOCK_DATA=false`).
4. **Install Frontend Dependencies**: `cd frontend && npm install`.

---

## 7. Environment Variables

### Backend (`backend/.env.example`)
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`
- `SERVER_PORT` (default `8080`)
- `CORS_ALLOWED_ORIGINS` (e.g. `http://localhost:5173` locally, exact HTTPS frontend URL in production)
- `JWT_SECRET` (required in production; minimum 32 bytes / 256 bits)
- `JWT_EXPIRATION_MS` (default `86400000`)
- Production-only toggles: `SPRING_PROFILES_ACTIVE=prod`, `SPRINGDOC_API_DOCS_ENABLED`, `SPRINGDOC_SWAGGER_UI_ENABLED`, `DB_USE_SSL`, `DB_REQUIRE_SSL`
- Gateway & Email (Phase 7): `PAYMENT_GATEWAY_PROVIDER`, `PAYMENT_GATEWAY_MODE` (`SANDBOX` locally; `LIVE` default in `application-prod.yml`), `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `EMAIL_ENABLED`, `EMAIL_REQUIRE_SMTP`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_STARTTLS`, `COURIER_PROVIDER` (`MANUAL_ADMIN`). See [docs/EXTERNAL_INTEGRATIONS.md](docs/EXTERNAL_INTEGRATIONS.md).

### Frontend (`frontend/.env.example`)
- `VITE_API_BASE_URL` — Public HTTPS API URL (e.g. `https://api.example.com/api/v1`; in production builds defaults to `/api/v1` if omitted)
- `VITE_USE_MOCK_DATA` — Must be `false` for live API integration (`true` enables local mock fallback only)

---

## 8. Frontend Commands (`frontend/`)

```bash
npm run dev        # Start Vite dev server (http://localhost:5173)
npm run typecheck  # Run tsc --noEmit
npm run build      # Build production bundle into frontend/dist/
npm run preview    # Preview built dist/ bundle locally
```

---

## 9. Backend Commands (`backend/`)

```bash
mvn spring-boot:run            # Run backend using default local configuration
mvn clean package -B           # Run tests and package target/shopkart-backend-1.0.0.jar
java -jar target/shopkart-backend-1.0.0.jar --spring.profiles.active=prod
```

---

## 10. Test Commands

- **Backend (H2 isolated integration & unit suite)**:
  ```bash
  cd backend
  mvn clean test
  ```
- **Frontend (Vitest + React Testing Library)**:
  ```bash
  cd frontend
  npm test
  ```
See [docs/TESTING.md](docs/TESTING.md) for full test coverage and verification details.

---

## 11. Docker Setup

Containerized local development uses an **isolated** database (`shopkart_docker_dev` on host port `3307`) so it never touches your local `shopkart_db`.

```bash
# Export DOCKER_DB_ROOT_PASSWORD, DOCKER_DB_PASSWORD, and DOCKER_JWT_SECRET (>=32 chars)
docker compose up --build
```

- Frontend container: `http://localhost:3000` (Nginx SPA)
- Backend container: `http://localhost:8080`
- Docker MySQL container: `localhost:3307` (`shopkart_docker_dev`)

*(Note: Docker Engine was not installed in the Phase 6 workspace environment, so container builds remain unexecuted locally and require Docker Desktop / Docker Engine on the target host.)*

---

## 12. Deployment Instructions

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [docs/CLOUD_PROVIDER_COMPARISON.md](docs/CLOUD_PROVIDER_COMPARISON.md), and [docs/PRODUCTION_DEPLOYMENT_RUNBOOK.md](docs/PRODUCTION_DEPLOYMENT_RUNBOOK.md) for provider evaluation (Vercel, Render/Railway, Managed MySQL 8), step-by-step cloud setup, CORS/HTTPS wiring, and SPA routing configuration (`frontend/vercel.json` / Nginx).

---

## 13. Production Configuration

See [docs/PRODUCTION_SETUP.md](docs/PRODUCTION_SETUP.md), [docs/PHASE_8_PRODUCTION_READINESS.md](docs/PHASE_8_PRODUCTION_READINESS.md), [docs/PRODUCTION_ENVIRONMENT_VARIABLES.md](docs/PRODUCTION_ENVIRONMENT_VARIABLES.md), [docs/PRODUCTION_OPERATIONS.md](docs/PRODUCTION_OPERATIONS.md), [docs/DOCKER_GUIDE.md](docs/DOCKER_GUIDE.md), and [docs/BACKUP_AND_RECOVERY.md](docs/BACKUP_AND_RECOVERY.md) for `application-prod.yml`, Docker MySQL migration initialization, backup/recovery verification, monitoring, `apiClient.ts` production defaults, Vite chunk splitting, Swagger/OpenAPI disabling, and MySQL TLS settings.

---

## 14. Known Limitations

- **Seeded Admin Login**: In `database/seed.sql`, `admin@shopkart-demo.example` (`users.id = 1`) retains a placeholder BCrypt hash (`POST /api/v1/auth/login` with `DevOnly#2026!` returns `401`). Admin credentials must be provisioned explicitly before live admin UI sign-in or production launch.
- **Live Cloud Deployment**: External cloud accounts and hosting credentials were not configured; cloud deployment is prepared and pending user execution.
- **Docker Verification**: Dockerfiles and `docker-compose.yml` are prepared, but `docker` is not installed on this machine, so container image builds were not executed here.
- **Backend Scope & External Integration Boundaries**: Password change/reset flows, hard product/category deletion, customer suspension/role-change APIs, and 6-month trend analytics remain outside current scope. Live Razorpay settlement and SMTP email dispatch require provisioning gateway/SMTP credentials via environment variables (without them, payments/refunds run in clearly labeled sandbox mode, emails record as `SKIPPED_UNCONFIGURED`, and shipment tracking runs via `MANUAL_ADMIN`).
- **Pending Live MySQL Migrations**: Additive Phase 7 SQL scripts (`database/migrations/V007_1`–`V007_6`) are prepared and documented ([docs/DATABASE_MIGRATIONS.md](docs/DATABASE_MIGRATIONS.md)) but were not executed automatically against `shopkart_db` to preserve live data; apply them before running the Phase 7 backend against MySQL with `ddl-auto=validate`.
