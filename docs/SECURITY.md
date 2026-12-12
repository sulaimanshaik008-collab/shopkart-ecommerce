# ShopKart – Security Audit & Hardening Summary

> **Scope Notice**: This audit reflects code, configuration, and verification checks performed during Phases 5 and 6. A security audit reduces known risks but **does not prove a system is completely secure**. Ongoing dependency monitoring, secret rotation, and infrastructure hardening are required in production.

---

## 1. Implemented Security Controls

- **Stateless Authentication & Password Hashing**:
  - `PasswordConfig` uses `BCryptPasswordEncoder` (never plaintext or weak hashes).
  - `JwtService` signs HMAC-SHA256 tokens using `io.jsonwebtoken` (`jjwt` 0.12.6) and enforces a minimum 32-byte (256-bit) secret when configured.
  - `UserDto` and `PaymentDto` never return `passwordHash`, raw card numbers, or CVV codes.
- **Role-Based Access Control (RBAC) & Ownership**:
  - `SecurityConfig` (`@EnableMethodSecurity`) enforces `SessionCreationPolicy.STATELESS`, `RestAuthenticationEntryPoint` (`401`), and `RestAccessDeniedHandler` (`403`).
  - Admin endpoints (`/api/v1/admin/**`, `POST/PUT/PATCH` on products/categories, `/api/v1/inventory/**`, `GET /api/v1/users`, `GET /api/v1/orders`, `PATCH /api/v1/orders/*/status`) require `ROLE_ADMIN`.
  - Customer endpoints verify resource ownership (`#id == authentication.principal.id`, `OrderController`, `PaymentController`).
  - Verified live: `ROLE_CUSTOMER` and unauthenticated requests to all 13 tested admin endpoints returned `403` and `401`.
- **Server-Side Financial & Inventory Authority**:
  - `OrderService.createOrder` recomputes line totals, `PricingCalculator` INR shipping (`₹99` / free >= `₹999`), and `18%` GST server-side inside `@Transactional` boundaries using `PESSIMISTIC_WRITE` inventory locking (`findByProductIdForUpdate`).
- **Frontend Security Hygiene**:
  - `0` `console.*` statements in `frontend/src` (no token or password logging).
  - `apiClient.ts` clears invalid sessions on `401`, and `IS_MOCK_MODE` defaults strictly to `false` in production builds (`VITE_USE_MOCK_DATA === 'true'`).
  - No database credentials exist anywhere in `frontend/`.
- **Git & Container Secret Exclusion**:
  - `.gitignore`, `.dockerignore`, `frontend/.dockerignore`, and `backend/.dockerignore` exclude `.env`, `.env.*`, `*.pem`, `*.key`, and build artifacts.

---

## 2. Production Configuration Safeguards (`application-prod.yml`)

- Requires explicit `DB_HOST`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, and `CORS_ALLOWED_ORIGINS` (no insecure defaults).
- Enforces `hibernate.ddl-auto=validate`, `hibernate.format_sql=false`, and disables Spring Boot whitelabel error stacktraces/messages.
- Disables SpringDoc OpenAPI & Swagger UI by default (`SPRINGDOC_API_DOCS_ENABLED=false`, `SPRINGDOC_SWAGGER_UI_ENABLED=false`).
- Defaults JDBC connections to MySQL TLS (`useSSL=true&requireSSL=true`).

---

## 3. Remaining Security Risks & Action Items

1. **Client-Side JWT Storage (`localStorage`)**:
   - **Risk**: Storing the JWT in `localStorage` (`tokenStorage.ts`) exposes it if a cross-site scripting (XSS) vulnerability is ever introduced.
   - **Mitigation**: React escapes rendered JSX by default and `frontend/src` uses no unsafe HTML injection (`dangerouslySetInnerHTML`); moving to `HttpOnly; Secure; SameSite` cookies requires coordinated backend cookie-auth changes in a future phase.
2. **Payment Gateway Production Fail-Closed Guard**:
   - Backend HMAC-SHA256 verification and replay-safe webhooks (`gateway_event_id`) are implemented (`RazorpayPaymentGatewayProvider`). Local development (`PAYMENT_GATEWAY_MODE=SANDBOX`) uses `SANDBOX_RAZORPAY` (`simulated = true`) when keys are blank, whereas **`application-prod.yml` defaults `PAYMENT_GATEWAY_MODE=LIVE`** and fails fast (`IllegalStateException`) if `RAZORPAY_KEY_ID` or `RAZORPAY_KEY_SECRET` is missing—never silently downgrading production to sandbox simulation. Raw card numbers and CVVs are never collected or stored.
3. **SMTP & Webhook Secrets Hygiene**:
   - `SMTP_HOST`/`SMTP_USERNAME`/`SMTP_PASSWORD` and gateway secrets load exclusively from environment variables (`SKIPPED_UNCONFIGURED` when unset; optional strict startup guard via `EMAIL_REQUIRE_SMTP=true`); configure authenticated TLS SMTP before enabling live emails.
4. **Rate Limiting & Brute-Force Protection**:
   - `AuthRateLimitFilter` enforces a per-IP sliding-window limit on `POST /api/v1/auth/login` and `/api/v1/auth/register` (`AUTH_RATE_LIMIT_MAX=20` per `AUTH_RATE_LIMIT_WINDOW_SECONDS=60` by default, returning HTTP `429` + `Retry-After`). Combine this in-memory limiter with edge/WAF rate limiting (e.g., Cloudflare/Render) in multi-instance production.
5. **Seeded Admin Hash**:
   - `database/seed.sql` uses a placeholder hash for `admin@shopkart-demo.example`. Never import `seed.sql` into production; provision real administrator accounts with strong, unique passwords.
6. **Migration & Backup Governance (Phase 7.1–7.4)**:
   - `V007_1`, `V007_5`, and `V007_6` are non-idempotent `ALTER TABLE` scripts and no Flyway/Liquibase schema history table exists. Pre-change `mysqldump` procedures are documented in `docs/BACKUP_AND_RECOVERY.md` (with `shopkart_db` backup + isolated restore verified in Phase 7.4); always verify a restore before any live `shopkart_db` change.
7. **Automated Dependency Vulnerability & CI Scanning**:
   - Frontend `npm audit --omit=dev` and `npm audit` reported **`0 vulnerabilities`** (`2026-12-12`). GitHub Actions workflow `.github/workflows/ci.yml` executes Maven H2 tests, Vitest, TypeScript checks, Vite production builds, and `npm audit --omit=dev`; adding OWASP dependency-check and `gitleaks` jobs is recommended before public production traffic.
8. **Public HTTPS Deployment Pending**:
   - TLS termination and cloud firewall isolation (private MySQL subnet, no `0.0.0.0/0` DB port exposure) must be configured on the chosen cloud hosting providers (`docs/DEPLOYMENT.md`).
