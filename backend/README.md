# ShopKart Backend (Spring Boot 3.4.5 REST API)

Spring Boot REST API powering the **ShopKart** e-commerce platform (`React Frontend → Spring Boot REST API → MySQL 8`).

---

## Technology Stack

- **Language**: Java 21
- **Framework**: Spring Boot 3.4.5
- **Data Access**: Spring Data JPA / Hibernate (`ddl-auto=validate`, `open-in-view=false`)
- **Security**: Spring Security + Stateless HMAC-SHA256 JWT (`jjwt` 0.12.6) + BCrypt password hashing (`ROLE_CUSTOMER`, `ROLE_ADMIN`)
- **Validation**: Jakarta Bean Validation (`@Valid`) + centralized `GlobalExceptionHandler`
- **API Documentation**: SpringDoc OpenAPI (`/v3/api-docs`, `/swagger-ui.html`)
- **Build & Test**: Maven + JUnit 5 / MockMvc (`application-test.yml` isolated on H2)

---

## Environment Configuration

Copy `backend/.env.example` to `backend/.env` (excluded from Git) and provide local credentials:

- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`
- `SERVER_PORT` (default `8080`)
- `CORS_ALLOWED_ORIGINS` (default `http://localhost:5173`)
- `JWT_SECRET` (minimum 32 bytes / 256 bits required when configured)
- `JWT_EXPIRATION_MS` (default `86400000`)
- Gateway (`PAYMENT_GATEWAY_MODE`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), Email (`EMAIL_REQUIRE_SMTP`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`), and Courier (`COURIER_PROVIDER`) variables (`SANDBOX`/`SKIPPED_UNCONFIGURED`/`MANUAL_ADMIN` locally; `prod` profile enforces `PAYMENT_GATEWAY_MODE=LIVE` fail-closed validation unless live keys are configured). See [../docs/EXTERNAL_INTEGRATIONS.md](../docs/EXTERNAL_INTEGRATIONS.md).

---

## Commands

Run from `backend/`:

```bash
# Run isolated H2 integration test suite
mvn test

# Package production JAR
mvn clean package
```

Run the packaged JAR with environment variables loaded:

```bash
java -jar target/shopkart-backend-1.0.0.jar
```

---

## API Modules (`/api/v1/**`)

- **Health**: `GET /api/health`, `GET /api/health/database`
- **Auth**: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- **Users & Addresses**: `GET /api/v1/users/{id}`, `PUT /api/v1/users/{id}/profile`, `GET /api/v1/users/{id}/addresses`, `GET /api/v1/users` (`ROLE_ADMIN`), plus full customer CRUD at `/api/v1/addresses/**`
- **Catalog & Reviews**: `GET /api/v1/categories`, `GET /api/v1/products/**`, `GET /api/v1/products/{productId}/reviews` (`APPROVED` only), `POST /api/v1/products/{productId}/reviews`, `GET /api/v1/reviews/my`, `PUT/DELETE /api/v1/reviews/{id}`, plus Admin moderation at `/api/v1/admin/reviews/**` (`ROLE_ADMIN`)
- **Cart & Wishlist**: `GET/POST/PUT/DELETE /api/v1/cart/**`, `GET/POST/DELETE /api/v1/wishlist/**`
- **Inventory (`ROLE_ADMIN`)**: `GET /api/v1/inventory/low-stock`, `GET /api/v1/inventory/product/{productId}`, `GET /api/v1/inventory/product/{productId}/movements`, `PUT /api/v1/inventory/product/{productId}`
- **Orders, Payments, Cancellations & Shipments**: `POST /api/v1/orders`, `GET /api/v1/orders/my`, `GET /api/v1/orders/{id}`, `GET /api/v1/orders` (`ROLE_ADMIN`), `PATCH /api/v1/orders/{id}/status` (`ROLE_ADMIN`), `/api/v1/payments/**` (gateway order/verify/retry/fail/webhook/transactions), `/api/v1/orders/{id}/cancellations`, `/api/v1/orders/{id}/refunds`, `/api/v1/orders/{id}/shipment`, `/api/v1/admin/cancellations/**`, `/api/v1/admin/orders/{id}/refund`, `/api/v1/admin/shipments/**`, `/api/v1/notifications/**`
