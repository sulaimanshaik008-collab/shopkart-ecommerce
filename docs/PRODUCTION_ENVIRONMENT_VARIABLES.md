# ShopKart – Production Environment Variables Reference

> **Critical Rule**: Never commit real `.env` files to Git, never print secrets in logs, and **never** put database credentials, `JWT_SECRET`, Razorpay secrets, or SMTP passwords into `VITE_*` frontend variables (because Vite embeds all `VITE_*` values directly into public browser JavaScript).

---

## 1. Backend Environment Variables (`SPRING_PROFILES_ACTIVE=prod`)

Bound in [application-prod.yml](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/backend/src/main/resources/application-prod.yml):

| Variable | Example / Format | Required in Prod | Purpose |
| --- | --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | `prod` | **Yes** | Activates fail-fast DB/JWT/CORS/gateway guards, MySQL TLS, graceful shutdown, and disables Swagger/stacktraces |
| `SERVER_PORT` | `8080` | No (default `8080`) | HTTP listen port inside Render / Docker container |
| `DB_HOST` | `<managed-mysql-hostname>` | **Yes** | Hostname of newly provisioned Managed MySQL 8 database (never local `shopkart_db`) |
| `DB_PORT` | `3306` (or provider port) | No (default `3306`) | Managed MySQL port |
| `DB_NAME` | `shopkart_prod` | Recommended | Target schema name in Managed MySQL |
| `DB_USERNAME` | `shopkart_app_user` | **Yes** | Least-privilege MySQL user (`SELECT, INSERT, UPDATE, DELETE`) |
| `DB_PASSWORD` | `<strong-secret>` | **Yes** | Managed MySQL password |
| `DB_USE_SSL` | `true` | No (default `true`) | Enables MySQL TLS encryption |
| `DB_REQUIRE_SSL` | `true` | No (default `true`) | Fails connection if TLS cannot be negotiated |
| `DB_POOL_SIZE` | `10` | No (default `10`) | HikariCP max pool size (match to managed MySQL connection limits) |
| `JWT_SECRET` | `<openssl rand -base64 48>` | **Yes** | Minimum 32 UTF-8 bytes (256 bits) required by `JwtService` |
| `JWT_EXPIRATION_MS` | `86400000` | No (24h default) | JWT lifetime in milliseconds |
| `CORS_ALLOWED_ORIGINS` | `https://your-shop.vercel.app` | **Yes** | Comma-separated exact HTTPS frontend origins (no trailing `/`, never `*`) |
| `SPRINGDOC_API_DOCS_ENABLED` | `false` | No (default `false`) | Keep `false` in production so `/v3/api-docs` is disabled |
| `SPRINGDOC_SWAGGER_UI_ENABLED` | `false` | No (default `false`) | Keep `false` in production so `/swagger-ui.html` is disabled |

### Payment Gateway (`Module 7.1`)
| Variable | Example / Format | Default in `prod` | Purpose |
| --- | --- | --- | --- |
| `PAYMENT_GATEWAY_PROVIDER` | `RAZORPAY` | `RAZORPAY` | Payment gateway implementation selector |
| `PAYMENT_GATEWAY_MODE` | `SANDBOX` (staging) / `LIVE` (real/test keys) | **`LIVE`** | Fails startup if `LIVE` without keys; set `SANDBOX` explicitly only during key-free staging dry runs |
| `RAZORPAY_KEY_ID` | `rzp_test_...` or `rzp_live_...` | `""` | Public Razorpay Key ID (safe to share with checkout widget) |
| `RAZORPAY_KEY_SECRET` | `<secret>` | `""` | Server-only secret for Razorpay Basic Auth & signature HMAC-SHA256 |
| `RAZORPAY_WEBHOOK_SECRET` | `<webhook-secret>` | `""` | Verifies `X-Razorpay-Signature` on `POST /api/v1/payments/webhook/razorpay` |

### Email Notifications (`Module 7.4`)
| Variable | Example / Format | Default in `prod` | Purpose |
| --- | --- | --- | --- |
| `EMAIL_ENABLED` | `true` | `true` | Enables email processing |
| `EMAIL_REQUIRE_SMTP` | `false` or `true` | `false` | Set `true` to fail startup if `SMTP_HOST` is blank |
| `SMTP_HOST` | `smtp.provider.com` | `""` | Leave blank to safely log `SKIPPED_UNCONFIGURED` |
| `SMTP_PORT` | `587` (STARTTLS) / `465` (SSL) | `587` | Authenticated SMTP port |
| `SMTP_USERNAME` | `<smtp-user>` | `""` | SMTP login username |
| `SMTP_PASSWORD` | `<smtp-password>` | `""` | SMTP secret / API token |
| `SMTP_FROM` | `ShopKart <no-reply@yourdomain.com>` | `no-reply@shopkart.local` | Verified sender identity |
| `SMTP_STARTTLS` | `true` | `true` | Require `STARTTLS` upgrade on non-465 ports |

### Courier Integration (`Module 7.3`)
| Variable | Example / Format | Default in `prod` | Purpose |
| --- | --- | --- | --- |
| `COURIER_PROVIDER` | `MANUAL_ADMIN` | `MANUAL_ADMIN` | Keeps manual admin tracking active until a future courier adapter is wired |
| `COURIER_API_BASE_URL` / `COURIER_API_KEY` / `COURIER_API_SECRET` / `COURIER_WEBHOOK_SECRET` | `""` | `""` | Reserved environment variables for future courier API implementations |

### Auth Rate Limiting
| Variable | Example / Format | Default in `prod` | Purpose |
| --- | --- | --- | --- |
| `AUTH_RATE_LIMIT_ENABLED` | `true` | `true` | Enables per-IP rate limiting filter on `/api/v1/auth/login` and `/register` |
| `AUTH_RATE_LIMIT_MAX` | `20` | `20` | Maximum auth POST attempts per IP within the window |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS` | `60` | `60` | Sliding window duration in seconds before counter resets |

---

## 2. Frontend Build Environment Variables (Vercel / Docker Build Args)

| Variable | Production Value | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `https://api.yourdomain.com/api/v1` | Full public HTTPS URL to the deployed backend API (overrides local `.env`) |
| `VITE_USE_MOCK_DATA` | `false` | Ensures mock product fallback stays permanently off |

---

## 3. Local Isolated Docker Compose Variables (`docker-compose.yml` Only)

Never reuse these values in production cloud hosting:
- `DOCKER_DB_NAME` (default `shopkart_docker_dev`)
- `DOCKER_DB_USER` (default `shopkart_docker_user`)
- `DOCKER_DB_PASSWORD` (required)
- `DOCKER_DB_ROOT_PASSWORD` (required)
- `DOCKER_JWT_SECRET` (required, >= 32 characters)
- `DOCKER_VITE_API_BASE_URL` (default `http://localhost:8080/api/v1`)
