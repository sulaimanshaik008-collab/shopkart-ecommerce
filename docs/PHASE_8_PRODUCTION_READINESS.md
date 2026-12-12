# ShopKart – Phase 8 Production Readiness & Security Assessment

**Date**: 2026-12-12  
**Project Directory**: `C:\Users\moham\.gemini\antigravity\scratch\ShopKart`  
**Overall Readiness Decision**: **NOT READY — BLOCKERS REMAIN** *(Code, builds, backups, and runbooks are staging-ready; deployment is blocked until Git/CI initialization, cloud database provisioning, Docker Engine verification if using containers, and external Razorpay/SMTP credentials are configured by the owner.)*

---

## 1. Plain-English Summary for Beginners

Think of **Phase 8** as doing a final pre-flight checklist before launching an airplane:
- **What is already built and working**: The React store and Admin Dashboard compile cleanly (`npm run typecheck`, `npm test`, `npm run build`), the Spring Boot backend compiles and passes all `30` automated tests (`mvn clean test -B`), your main local database (`shopkart_db`) has a verified backup ([shopkart_db_backup_20261212_112614.sql](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/backups/shopkart_db_backup_20261212_112614.sql)), and production settings (`application-prod.yml`) lock down errors, Swagger UI, database TLS, graceful shutdown, and fail-closed payment keys.
- **What is NOT live yet (on purpose)**: Nothing has been uploaded to the internet, no paid cloud hosting has been purchased, Razorpay remains safely in `SANDBOX` mode, and no real customer emails or charges have been triggered.

---

## 2. Production Configuration Audit Findings

### Frontend (`frontend/`)
- **Build & Tooling**: `npm ci`, `npm run typecheck`, `npm test` (`5/5` files, `13/13` tests), and `npm run build` (`465.88 kB` main bundle) all pass.
- **API Base URL & Local `.env` Trap Verified**: In [apiClient.ts](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/frontend/src/services/apiClient.ts), production builds fall back to `'/api/v1'` (`fallbackApiBaseUrl`) and lock `IS_MOCK_MODE` to `false` unless `VITE_USE_MOCK_DATA === 'true'`. **Important finding**: when `npm run build` is run locally while `frontend/.env` exists (`VITE_API_BASE_URL=http://localhost:8080/api/v1`), Vite embeds `http://localhost:8080/api/v1` inside `frontend/dist/assets/index-*.js`. Always build production releases in Vercel/Docker cleanly (where `.gitignore` / `.dockerignore` exclude `.env`) with `VITE_API_BASE_URL=https://<your-backend-domain>/api/v1`.
- **SPA Routing**: Covered for Vercel via [vercel.json](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/frontend/vercel.json) and Docker Nginx via [nginx.conf](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/frontend/nginx.conf).
- **Secret Hygiene**: `0` database credentials, `JWT_SECRET`, or live payment keys exist in frontend source or `dist/`.

### Backend (`backend/`)
- **Production Profile**: [application-prod.yml](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/backend/src/main/resources/application-prod.yml) enforces `ddl-auto=validate`, `open-in-view=false`, `server.shutdown: graceful`, `spring.lifecycle.timeout-per-shutdown-phase: 30s`, `forward-headers-strategy: framework`, disabled SpringDoc/Swagger by default (`false`), hidden stacktraces/binding errors, Hikari pool limits (`maximum-pool-size: 10`, `minimum-idle: 2`), MySQL TLS (`useSSL=true&requireSSL=true`), and fail-fast `PAYMENT_GATEWAY_MODE=LIVE` protection.
- **Health Endpoints**: Custom lightweight `/api/health` and `/api/health/database` endpoints in [HealthController.java](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/backend/src/main/java/com/shopkart/controller/HealthController.java) work without exposing full Spring Boot Actuator internals.

---

## 3. Authentication & Security Findings (With Severity Levels)

| Severity | Finding | Current Mitigation & Recommended Action |
| --- | --- | --- |
| **Medium** | **In-Memory Single-Node Auth Rate Limiting Only** on `POST /api/v1/auth/login` & `/register` | `AuthRateLimitFilter` enforces per-IP sliding-window limits (`20` req/`60` s, HTTP `429` + `Retry-After`) in memory; pair with edge/WAF rate limits when scaling beyond one backend container. |
| **High** | **No Local Container Runtime Verification Yet** | Git + `.github/workflows/ci.yml` are active (`https://github.com/sulaimanshaik008-collab/shopkart-ecommerce`), while Docker Desktop / WSL 2 are not installed locally, leaving container builds unverified until Docker runs. |
| **Medium** | **JWT Stored in Browser `localStorage`** (`tokenStorage.ts`) | Mitigated by React's automatic JSX escaping and zero `dangerouslySetInnerHTML` usage; plan an `HttpOnly; Secure; SameSite` cookie migration for stricter XSS defense. |
| **Medium** | **Manual Schema Migrations Without Flyway/Liquibase History Table** | `V007_1`–`V007_6` are additive scripts tested on `shopkart_phase7_test`; run them once in strict version order (`V007_1` to `V007_6`) on a fresh production database after backup. |
| **Medium** | **`CorsConfig` / `SecurityConfig` Apply CORS Rules to `/api/v1/**` Only** | Fine for API calls; ensure `CORS_ALLOWED_ORIGINS` matches your exact Vercel HTTPS origin (`https://your-app.vercel.app`, no trailing slash). Never use `*`. |
| **Low** | **Optional `RAZORPAY_WEBHOOK_SECRET` Warning in `LIVE` Mode** | `GatewayProperties` fails fast on missing `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` in `LIVE` mode and logs a `WARN` if `RAZORPAY_WEBHOOK_SECRET` is blank; always set a dedicated webhook secret before enabling live Razorpay webhooks (`POST /api/v1/payments/webhook/razorpay`). |
| **Low** | **Standalone `frontend/Dockerfile` Default `/api/v1` Without Nginx Proxy** | `frontend/nginx.conf` does not define a `location /api/` proxy block; always pass the backend HTTPS/host URL via `VITE_API_BASE_URL` (as `docker-compose.yml` already does). |

---

## 4. Payments, Email, Courier & Dependency Audits

- **Razorpay (Stays `SANDBOX`)**: `PAYMENT_GATEWAY_MODE=LIVE` prevents silent downgrade to `SANDBOX_RAZORPAY`. Paise conversion (`* 100`), HMAC-SHA256 verification, duplicate webhook protection (`gateway_event_id`), retry sessions, and simulated refunds are tested. Production go-live requires Razorpay KYC + `rzp_live_...` keys + dedicated `RAZORPAY_WEBHOOK_SECRET`.
- **SMTP Email**: All 9 `EmailEventType` HTML + plain-text templates, `event_key` deduplication, and `SKIPPED_UNCONFIGURED` behavior are tested. Unconfigured SMTP never produces false `SENT` rows. Production emails require verified SMTP credentials + SPF/DKIM/DMARC domain setup (and note Render Free tier blocks ports `25`, `465`, and `587`—use Starter+ or HTTP API in future).
- **Courier Tracking**: Uses `MANUAL_ADMIN` (`CourierProvider` + `ManualAdminCourierProvider` extension point prepared; zero fake live tracking).
- **Dependencies**: `npm audit` and `npm audit --omit=dev` both returned **`0 vulnerabilities`** (`2026-12-12`). Notice `npm ci` warned once that `esbuild@0.28.2` postinstall script is not explicitly in `allowScripts` (standard Vite dev dependency). Backend OWASP dependency-check is recommended inside CI.

---

## 5. Git & CI Verification Status

1. **Repository Initialized & Pushed**: Local `main` is synchronized cleanly with public repository `https://github.com/sulaimanshaik008-collab/shopkart-ecommerce`. `.gitignore` excludes `.env`, `.env.*` (`!.env.example`), `backups/`, `*backup*.sql`, `node_modules/`, `target/`, and `dist/`.
2. **CI Workflow Active ([.github/workflows/ci.yml](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/.github/workflows/ci.yml))**:
   - **Backend job (`backend-verify`)**: Java 21 + `mvn -B clean test package -DskipTests=false` (`31` tests including `AuthRateLimitFilterTest`).
   - **Frontend job (`frontend-verify`)**: Node 22 + `npm ci` + `npm run typecheck` + `npm test` (`18` tests) + `npm run build` + `npm audit --omit=dev`.
   - **No Auto-Publish**: CI validates builds cleanly without automatically publishing to cloud hosting without human approval.
   - **Recommended Additional CI Job**: Add OWASP dependency-check and `gitleaks` secret scanning before production go-live.
