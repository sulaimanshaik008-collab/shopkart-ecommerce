# ShopKart – Deployment & Hosting Provider Guide

This document evaluates hosting providers and explains how to deploy **ShopKart** (`React Frontend → Spring Boot REST API → MySQL 8`).

> **Current Status**: **NOT LAUNCHED / PREPARATION COMPLETE** — All deployment configs (`vercel.json`, `application-prod.yml`, `Dockerfile`s, `docker-compose.yml`), environment variable specs ([PRODUCTION_ENVIRONMENT_VARIABLES.md](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/docs/PRODUCTION_ENVIRONMENT_VARIABLES.md)), provider comparisons ([CLOUD_PROVIDER_COMPARISON.md](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/docs/CLOUD_PROVIDER_COMPARISON.md)), and the 19-step launch runbook ([PRODUCTION_DEPLOYMENT_RUNBOOK.md](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/docs/PRODUCTION_DEPLOYMENT_RUNBOOK.md)) are prepared in the repository. No external cloud accounts exist in this environment, and live cloud provisioning requires explicit user approval.

- *(Also note Render Free tier blocks outbound SMTP ports `25`, `465`, and `587`; use Render Starter `$7/mo`+ and `application-prod.yml` `server.shutdown=graceful`.)*

---

## 1. Hosting Provider Evaluation (Verified Pricing & Constraints)

### Frontend: Static Hosting (**Vercel** or **Cloudflare Pages / Render Static Site**)
- **Vercel**:
  - **Pros**: Native Vite + React SPA support, automatic HTTPS, global CDN, preview deployments, declarative SPA rewrites via [frontend/vercel.json](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/frontend/vercel.json).
  - **Pricing & Policy Constraint**: Vercel's **Hobby tier (`$0/mo`, 100 GB bandwidth)** is **strictly non-commercial** (personal demos/portfolios only). Running a commercial store requires **Vercel Pro (`$20/mo`)**.
  - **Alternative**: Render Static Site or Cloudflare Pages for static Vite builds if commercial free-tier policies on static assets fit your terms of service.

### Backend: Java 21 / Spring Boot (**Render** or **Railway**)
- **Render Web Service (Docker)**:
  - **Pros**: Deploys [backend/Dockerfile](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/backend/Dockerfile) directly over HTTPS with reverse-proxy TLS termination (`server.forward-headers-strategy: framework`), health check probing (`/api/health`), and environment variable management.
  - **Free-Tier Limitations**: Render Free web services (`512 MB RAM`, `0.1 CPU`, `750 hours/month`) **spin down after 15 minutes of inactivity**, causing **45–90+ second Java/Spring Boot cold starts** on the next request. Render also offers managed PostgreSQL only — it does **not** host managed MySQL.
  - **Recommended Production Tier**: Render **Starter (`$7/mo`, 0.5 vCPU, 512 MB RAM, always-on)** eliminates cold-start timeouts.

### Database: Managed MySQL 8 (**Railway MySQL**, **DigitalOcean/AWS RDS**, or **TiDB Cloud**)
- **Aiven for MySQL**: Free MySQL tier was **retired/discontinued (Nov–Dec 2026)**; paid Developer instances start around `$110/mo`.
- **PlanetScale**: No free tier (`$5/mo` single-node PS-5, `$15/mo` HA; Vitess MySQL-compatible).
- **Railway MySQL**: Free tier offers `$5/mo` usage credit (sleeps after idle); **Hobby plan (`$5/mo` minimum)** runs native MySQL 8 containers without forced sleep.
- **TiDB Cloud Starter**: Serverless MySQL-compatible free allowance (`25 GiB` storage total), **however** ShopKart relies on strict InnoDB `PESSIMISTIC_WRITE` row locks and Hibernate `ddl-auto=validate` — verify compatibility thoroughly before using distributed SQL instead of native MySQL 8.0.
- **Recommendation**: **Railway MySQL (Hobby `$5/mo`)**, **AWS RDS for MySQL**, or **DigitalOcean Managed MySQL** for 100% native MySQL 8 InnoDB compatibility.

---

## 2. Recommended Deployment Architecture

1. **Managed MySQL 8 Database** (fresh cloud database — never expose local `shopkart_db` or load `seed.sql` into production).
2. **Backend on Render** using `backend/Dockerfile` (`SPRING_PROFILES_ACTIVE=prod`).
3. **Frontend on Vercel** (`frontend/` root directory, `npm run build`, output `dist/`, SPA rewrites via `frontend/vercel.json`).

---

## 3. Step-by-Step Cloud Deployment Instructions

### Step 1: Provision Managed MySQL 8
1. Create a fresh MySQL 8 database named `shopkart_db` (or provider DB name) with SSL/TLS enforced.
2. Execute [database/schema.sql](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/database/schema.sql) against the **newly created** cloud database, followed by all **Phase 7 additive migrations** (`database/migrations/V007_1`–`V007_6`) in ascending order so all **22 tables** exist before starting the Phase 7 backend.
   - *(Note: If your managed DB uses a custom DB name instead of `shopkart_db`, adjust `CREATE DATABASE` / `USE` when applying `schema.sql`, then run `V007_1`–`V007_6` against that database.)*
3. Create a least-privilege DB user (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) — avoid connecting with root/superuser credentials.
4. Insert initial production data safely: `ROLE_CUSTOMER`, `ROLE_ADMIN`, storefront categories/products, and an admin user with a freshly generated strong BCrypt password hash. **Do not import `database/seed.sql` into production.**

### Step 2: Deploy Backend to Render (Docker)
1. Connect your Git repository to Render and create a **Web Service**:
   - **Root Directory**: `backend`
   - **Runtime**: Docker (`backend/Dockerfile`)
   - **Health Check Path**: `/api/health`
2. Set the following **Environment Variables** in Render:
   - `SPRING_PROFILES_ACTIVE=prod`
   - `DB_HOST=<managed-mysql-host>`
   - `DB_PORT=<managed-mysql-port>`
   - `DB_NAME=<managed-mysql-db-name>`
   - `DB_USERNAME=<least-privilege-db-user>`
   - `DB_PASSWORD=<strong-db-password>`
   - `DB_USE_SSL=true`
   - `DB_REQUIRE_SSL=true`
   - `JWT_SECRET=<cryptographically-random-32+-byte-secret>`
   - `JWT_EXPIRATION_MS=86400000`
   - `CORS_ALLOWED_ORIGINS=https://<your-vercel-domain>`
   - `PAYMENT_GATEWAY_PROVIDER=RAZORPAY`
   - `PAYMENT_GATEWAY_MODE=LIVE` *(fails fast at startup unless `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set; use `RAZORPAY_WEBHOOK_SECRET` for webhook verification)*
   - `RAZORPAY_KEY_ID=<rzp_test_or_rzp_live_key_id>`
   - `RAZORPAY_KEY_SECRET=<razorpay-key-secret>`
   - `RAZORPAY_WEBHOOK_SECRET=<razorpay-webhook-secret>`
   - `EMAIL_ENABLED=true`, `EMAIL_REQUIRE_SMTP=false` *(or `true` when strict SMTP availability is required)*, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_STARTTLS=true`
   - `COURIER_PROVIDER=MANUAL_ADMIN`
   - `SPRINGDOC_API_DOCS_ENABLED=false`
   - `SPRINGDOC_SWAGGER_UI_ENABLED=false`
3. Deploy and confirm `GET https://<your-render-domain>/api/health` and `/api/health/database` return HTTP `200`. See [docs/EXTERNAL_INTEGRATIONS.md](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/docs/EXTERNAL_INTEGRATIONS.md) and [docs/BACKUP_AND_RECOVERY.md](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/docs/BACKUP_AND_RECOVERY.md) for gateway, SMTP, and backup prerequisites.

### Step 3: Deploy Frontend to Vercel
1. Connect your Git repository to Vercel:
   - **Root Directory**: `frontend`
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
2. Set Vercel **Environment Variables**:
   - `VITE_API_BASE_URL=https://<your-render-domain>/api/v1`
   - `VITE_USE_MOCK_DATA=false`
3. Deploy and verify SPA route refresh (`/products`, `/cart`, `/account`, `/admin`) works via `frontend/vercel.json`.
4. Confirm `CORS_ALLOWED_ORIGINS` on Render matches the exact HTTPS frontend origin (including custom domain if configured), with no trailing slash.

---

## 4. Custom Domain & HTTPS Checklist
- Configure custom domain DNS (`A`/`CNAME`) in Vercel (`shop.yourdomain.com`) and Render (`api.yourdomain.com`).
- Wait for automatic Let's Encrypt TLS certificate issuance on both providers.
- Update `CORS_ALLOWED_ORIGINS` to `https://shop.yourdomain.com` and `VITE_API_BASE_URL` to `https://api.yourdomain.com/api/v1`, then redeploy frontend.
