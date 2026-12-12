# ShopKart – Step-by-Step Production Deployment Runbook

> **Approval Legend**:
> - `[SAFE LOCAL / PREP]` — Non-destructive check or config step you can perform anytime.
> - `[REQUIRES CREDENTIALS]` — Requires secrets you generate or obtain from cloud/gateway accounts.
> - `[REQUIRES USER APPROVAL / PAID TIER]` — Involves cloud provisioning, DNS, public exposure, or payment/email activation.

---

## Step 1: Git Repository Preparation `[SAFE LOCAL / PREP]`
1. Confirm [.gitignore](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/.gitignore) excludes `.env`, `.env.*`, `!.env.example`, `backups/`, `*backup*.sql`, `node_modules/`, `target/`, and `dist/`.
2. Initialize Git locally and inspect untracked files **before** staging:
   ```bash
   cd C:\Users\moham\.gemini\antigravity\scratch\ShopKart
   git init -b main
   git status
   ```
3. Verify `backend/.env`, `frontend/.env`, and `backups/*.sql` are **NOT** listed, then commit and push to a **private** GitHub repository.

## Step 2: Production Database Provisioning `[REQUIRES USER APPROVAL / PAID TIER]`
1. Provision a **brand-new** Managed MySQL 8.0 database (see [CLOUD_PROVIDER_COMPARISON.md](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/docs/CLOUD_PROVIDER_COMPARISON.md)).
2. Enforce SSL/TLS connections and restrict firewall rules so only your backend host (and temporary migration session) can connect—never `0.0.0.0/0` permanently.
3. Create a least-privilege application DB user (`SELECT, INSERT, UPDATE, DELETE`) rather than using admin/root in the running app.

## Step 3: Database Backup & Migration Approval `[REQUIRES USER APPROVAL / CREDENTIALS]`
1. Capture an empty/pre-migration snapshot using `mysqldump --single-transaction` ([BACKUP_AND_RECOVERY.md](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/docs/BACKUP_AND_RECOVERY.md)).
2. Execute [database/schema.sql](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/database/schema.sql) adjusted for your provisioned DB name (`16` base tables). **Do NOT run `database/seed.sql` in production.**
3. Run Phase 7 additive migrations sequentially in ascending order against the **new** production database:
   - `V007_1__payment_gateway_columns_and_transactions.sql`
   - `V007_2__cancellation_requests_and_refunds.sql`
   - `V007_3__shipments_and_status_history.sql`
   - `V007_4__email_notification_logs.sql`
   - `V007_5__address_crud_fields.sql`
   - `V007_6__review_moderation_fields.sql`
4. Verify all **22** `InnoDB` tables exist. Seed production `roles` (`ROLE_CUSTOMER`, `ROLE_ADMIN`), store categories, and **one** real admin user with a freshly generated strong BCrypt password hash.

## Step 4: Backend Hosting Configuration `[REQUIRES USER APPROVAL / PAID TIER]`
1. On **Render** (recommended: Starter `$7/mo` or Standard `$25/mo` always-on) or **Railway**:
   - Create a Web Service connected to your private Git repo.
   - **Root Directory**: `backend`
   - **Runtime**: Docker ([backend/Dockerfile](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/backend/Dockerfile))
   - **Health Check Path**: `/api/health`

## Step 5: Backend Environment Variables `[REQUIRES CREDENTIALS]`
Set all required variables from [PRODUCTION_ENVIRONMENT_VARIABLES.md](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/docs/PRODUCTION_ENVIRONMENT_VARIABLES.md), including:
- `SPRING_PROFILES_ACTIVE=prod`
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `DB_USE_SSL=true`, `DB_REQUIRE_SSL=true`
- `JWT_SECRET` (new `openssl rand -base64 48` secret)
- `CORS_ALLOWED_ORIGINS=https://<your-vercel-domain>`
- Start initially with `PAYMENT_GATEWAY_MODE=SANDBOX` (or Razorpay **Test Mode** `rzp_test_...` keys) and `EMAIL_REQUIRE_SMTP=false` until staging validation passes.

## Step 6: Backend Deployment `[REQUIRES USER APPROVAL / CREDENTIALS]`
Trigger deployment from the hosting dashboard and monitor build/startup logs cleanly (ensuring Hibernate `ddl-auto=validate` succeeds against all 22 tables).

## Step 7: Backend Health Verification `[REQUIRES CREDENTIALS]`
Confirm HTTP `200` on:
- `GET https://<api-domain>/api/health` (`"status":"UP"`)
- `GET https://<api-domain>/api/health/database` (`"tableCount":22`)
- Confirm `/swagger-ui.html` and `/v3/api-docs` are disabled (`404`/`403` when `SPRINGDOC_*_ENABLED=false`).

## Step 8: Frontend Hosting Configuration `[REQUIRES USER APPROVAL / PAID TIER]`
1. On **Vercel** (Hobby `$0` for non-commercial staging/portfolio; **Pro `$20/mo`** required before commercial sales):
   - **Root Directory**: `frontend`
   - **Framework Preset**: Vite
   - **Install Command**: `npm ci`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`

## Step 9: Frontend Environment Variables `[SAFE LOCAL / PREP]`
Configure in Vercel (Preview & Production):
- `VITE_API_BASE_URL=https://<api-domain>/api/v1`
- `VITE_USE_MOCK_DATA=false`
*(Verify zero backend/DB/JWT/payment secrets exist in any `VITE_` variable.)*

## Step 10: Frontend Deployment `[REQUIRES USER APPROVAL / CREDENTIALS]`
Deploy on Vercel and verify [frontend/vercel.json](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/frontend/vercel.json) SPA routing works when directly refreshing `/products`, `/cart`, `/account`, and `/admin`.

## Step 11: CORS & HTTPS Verification
1. Open the Vercel HTTPS storefront in a clean browser session.
2. Confirm HTTPS padlock and zero CORS or mixed-content (`http://`) errors in DevTools Console/Network.
3. Update `CORS_ALLOWED_ORIGINS` on Render if you bind a custom domain (`https://shop.yourdomain.com`).

## Step 12: Authentication Testing
1. Register a disposable test customer (`@example.com` or test inbox), log in, refresh browser (`/auth/me`), and verify logout clears JWT.
2. Confirm invalid password returns `401` and expired/tampered JWT redirects cleanly.

## Step 13: Customer Catalog Testing
Verify home featured/trending sections, `/products` search/filters/sorting/pagination, and `/products/:id` approved reviews load over HTTPS from the production API.

## Step 14: Cart & Checkout Testing in Sandbox
With `PAYMENT_GATEWAY_MODE=SANDBOX` (or Razorpay `rzp_test_...`), add an item to cart, save a test address, place a test order, verify INR totals (free shipping >= `₹999`, `₹99` below, `18%` GST), and test sandbox payment completion (`pay_sbx_...`).

## Step 15: Admin Authorization Testing
1. Confirm the test customer account receives **Access Denied** (`403`) on `/admin` and all admin APIs.
2. Sign in with the provisioned production Admin account to verify category/product/inventory/order management and clean up disposable test records if desired.

## Step 16: Payment Webhook Testing `[REQUIRES CREDENTIALS]`
In Razorpay **Test Mode**, register `https://<api-domain>/api/v1/payments/webhook/razorpay` with `RAZORPAY_WEBHOOK_SECRET`, trigger test `payment.captured` / `payment.failed` events, and confirm idempotency (`gateway_event_id` deduplicates replays). Keep `SANDBOX`/Test mode until final sign-off for **LIVE**.

## Step 17: Email Testing With Controlled Recipient `[REQUIRES CREDENTIALS]`
Point `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, and `SMTP_PASSWORD` to a test mailbox (e.g., Mailtrap or your own test inbox; note Render Free blocks SMTP ports). Trigger one registration/order test and verify HTML + plain-text rendering. Never email real customers during testing.

## Step 18: Pre-Launch Backup & Restore Verification
Take a clean `mysqldump --single-transaction` snapshot of the new production database and verify restoring it into a temporary disposable verification schema before switching DNS or announcing launch.

## Step 19: Rollback Plan
1. **Frontend rollback**: Instant deployment rollback to previous green Vercel deployment in the Vercel dashboard.
2. **Backend rollback**: Roll back Render web service to the previous Docker deploy tag.
3. **Database rollback**: Put storefront in maintenance mode and restore the verified pre-change `mysqldump` snapshot rather than running destructive `DROP` commands on live traffic tables.
