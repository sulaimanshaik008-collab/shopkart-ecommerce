# ShopKart – Production Setup Guide

This document details the production configuration files and safeguards implemented in Phase 6.

---

## 1. Backend Production Profile (`application-prod.yml`)

Located at [application-prod.yml](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/backend/src/main/resources/application-prod.yml). Activate via:

```bash
SPRING_PROFILES_ACTIVE=prod
```

Key enforced production settings:
- **Fail-Fast Secrets & Gateway Safety**: `DB_USERNAME`, `DB_PASSWORD`, `DB_HOST`, `JWT_SECRET`, and `CORS_ALLOWED_ORIGINS` have **no empty defaults** in `prod` profile, preventing accidental startup with blank credentials or ephemeral JWT signing keys. Additionally, `shopkart.gateway.mode` defaults to **`LIVE`** (`PAYMENT_GATEWAY_MODE:LIVE`), failing fast at startup (`IllegalStateException`) if `RAZORPAY_KEY_ID` or `RAZORPAY_KEY_SECRET` is omitted rather than silently downgrading production to sandbox payments. Set `EMAIL_REQUIRE_SMTP=true` to enforce the same startup guard for SMTP.
- **Database TLS & Schema Safety**:
  - `spring.jpa.hibernate.ddl-auto=validate` (schema is verified, never modified automatically).
  - `spring.jpa.open-in-view=false`.
  - JDBC URL defaults to `useSSL=${DB_USE_SSL:true}&requireSSL=${DB_REQUIRE_SSL:true}` with Hikari connection pooling (`maximum-pool-size: ${DB_POOL_SIZE:10}`).
- **Error & Log Hygiene**:
  - `server.error.include-message: never`, `include-binding-errors: never`, `include-stacktrace: never` prevents container error leaks outside `GlobalExceptionHandler`.
  - `hibernate.format_sql: false` and `org.hibernate.SQL: WARN` prevent verbose SQL logging in production.
- **Swagger / OpenAPI Locked by Default**:
  - `springdoc.api-docs.enabled: ${SPRINGDOC_API_DOCS_ENABLED:false}`
  - `springdoc.swagger-ui.enabled: ${SPRINGDOC_SWAGGER_UI_ENABLED:false}`
- **Reverse-Proxy Awareness**:
  - `server.forward-headers-strategy: framework` preserves `X-Forwarded-Proto` (`https`) behind Render / Nginx / load balancers.

### Generating a Strong `JWT_SECRET`
Generate at least 256 bits (32+ random bytes):
```bash
openssl rand -base64 48
```

---

## 2. Frontend Production Configuration

- **[apiClient.ts](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/frontend/src/services/apiClient.ts)**:
  - Reads `import.meta.env.VITE_API_BASE_URL`. If omitted in production (`import.meta.env.PROD`), falls back to same-origin `'/api/v1'` instead of `'http://localhost:8080/api/v1'`.
  - `IS_MOCK_MODE` is strictly `import.meta.env.VITE_USE_MOCK_DATA === 'true'` so omitting `VITE_USE_MOCK_DATA` in production never enables mock data.
- **[vite.config.ts](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/frontend/vite.config.ts)**:
  - Splits `react-vendor` (`react`, `react-dom`, `react-router-dom`) and `ui-vendor` (`lucide-react`, `axios`) into separate cacheable chunks.
- **[vercel.json](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/frontend/vercel.json)** & **[nginx.conf](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/frontend/nginx.conf)**:
  - Configures SPA client-side history fallback (`/index.html`) so refreshing `/products/1`, `/cart`, `/account`, or `/admin` returns HTTP `200`.

---

## 3. Keeping Existing Local Development Usable

- Default Spring Boot profile (`application.yml`) remains active when `SPRING_PROFILES_ACTIVE` is unset and continues to work with local `backend/.env` and local MySQL 8 (`useSSL=false`).
- Frontend local `.env` continues using `VITE_API_BASE_URL=http://localhost:8080/api/v1` and `VITE_USE_MOCK_DATA=false`.
