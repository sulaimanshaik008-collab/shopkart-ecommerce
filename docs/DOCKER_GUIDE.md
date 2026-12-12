# ShopKart – Docker Build & Container Verification Guide

---

## 1. Container Architecture (`docker-compose.yml`)

ShopKart packages three isolated services in `docker-compose.yml`:

| Service | Build / Image | Port Mapping | Role |
| --- | --- | --- | --- |
| `mysql-dev` | `mysql:8.0` | `3307:3306` | Isolated container DB (`${DOCKER_DB_NAME:-shopkart_docker_dev}`), initialized via `docker/init-mysql.sh` |
| `backend` | `backend/Dockerfile` (`eclipse-temurin:21-jre-alpine`, non-root user `shopkart`) | `8080:8080` | Spring Boot 3.4.5 API (`ddl-auto=validate`), healthcheck on `GET /api/health` |
| `frontend` | `frontend/Dockerfile` (`nginx:1.27-alpine`, `frontend/nginx.conf`) | `3000:80` | Built Vite SPA (`VITE_USE_MOCK_DATA=false`) + Nginx SPA fallback & security headers |

### Database Isolation & Migration Alignment
- `docker/init-mysql.sh` loads `database/schema.sql` into `${MYSQL_DATABASE}` (default `shopkart_docker_dev`, never host `shopkart_db`) and **sequentially runs `database/migrations/V007_*.sql`** so all **22 tables** match Phase 7 Hibernate `ddl-auto=validate` on first boot.
- `.dockerignore`, `backend/.dockerignore`, and `frontend/.dockerignore` exclude `.env`, `.env.*`, `node_modules/`, `target/`, `dist/`, and keys from build contexts.

---

## 2. Phase 7.3 Status on Local Windows Host

- **Verification Status**: **Blocked locally (`docker` CLI / Docker Engine not installed on host OS)**.
- **Static Fixes Applied in Phase 7.3**:
  - Updated `docker/init-mysql.sh` and `docker-compose.yml` to mount `./database/migrations:/opt/shopkart/migrations:ro` and execute `V007_1`–`V007_6` after `schema.sql`.
  - Forwarded Phase 7 gateway, email, and courier environment variables (`PAYMENT_GATEWAY_MODE=SANDBOX` default for local Compose, `RAZORPAY_*`, `EMAIL_*`, `SMTP_*`, `COURIER_PROVIDER`) to the `backend` service.

---

## 3. Installing Docker & Running Isolated Container Verification (Windows 11 / 10)

1. Install **Docker Desktop for Windows** (`https://www.docker.com/products/docker-desktop/`) with WSL 2 backend enabled, then reboot/start Docker Desktop.
2. Confirm availability:
   ```powershell
   docker --version
   docker compose version
   ```
3. Export disposable container-only credentials (never commit or reuse production credentials):
   ```powershell
   $env:DOCKER_DB_NAME = "shopkart_phase73_docker"
   $env:DOCKER_DB_USER = "shopkart_docker_user"
   $env:DOCKER_DB_PASSWORD = "<strong-container-dev-password>"
   $env:DOCKER_DB_ROOT_PASSWORD = "<strong-container-root-password>"
   $env:DOCKER_JWT_SECRET = "<at-least-32-character-container-secret>"
   ```
4. Validate Compose configuration and build/start containers:
   ```powershell
   docker compose config -q
   docker compose up --build -d
   ```
5. Verify runtime health & API/UI readiness:
   ```powershell
   docker compose ps
   curl http://localhost:8080/api/health
   curl http://localhost:8080/api/health/database
   # Open http://localhost:3000 in browser and confirm catalog + SPA reload work
   ```
6. Inspect logs cleanly (ensure zero passwords or JWT tokens appear) and clean up disposable containers & volumes when done:
   ```powershell
   docker compose logs backend --tail 50
   docker compose down -v
   ```
