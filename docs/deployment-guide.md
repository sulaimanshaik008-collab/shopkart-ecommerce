# ShopKart – Production & Staging Deployment Guide

This guide covers building, configuring, and safely deploying the full-stack **ShopKart** platform (`React Frontend → Spring Boot REST API → MySQL 8`).

---

## 1. Prerequisites

- **Database**: MySQL 8.0+ (`utf8mb4` character set, InnoDB engine)
- **Backend Runtime**: Java 21 LTS + Maven 3.9+
- **Frontend Build**: Node.js 20+ and npm
- **Reverse Proxy / TLS**: Nginx, Caddy, or Cloud Load Balancer terminating HTTPS in front of frontend static assets and `/api/**`

---

## 2. Database Preparation (MySQL 8)

1. Provision `shopkart_db` and all 16 tables using [schema.sql](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/database/schema.sql):
   ```bash
   mysql -u root -p < database/schema.sql
   ```
2. Create a dedicated least-privilege application account (`SELECT`, `INSERT`, `UPDATE`, `DELETE` only on `shopkart_db.*` — **never** run the backend as `root`):
   ```sql
   CREATE USER IF NOT EXISTS 'shopkart_app'@'%' IDENTIFIED BY '<STRONG_RANDOM_PASSWORD>';
   GRANT SELECT, INSERT, UPDATE, DELETE ON shopkart_db.* TO 'shopkart_app'@'%';
   FLUSH PRIVILEGES;
   ```
3. **Production Seed Policy**:
   - **Do NOT execute `database/seed.sql` in staging or production.** `seed.sql` contains development-only sample accounts and placeholder hashes.
   - In production, seed only required roles (`ROLE_CUSTOMER`, `ROLE_ADMIN`), store categories/catalog items, and provision administrator accounts with strong, unique BCrypt-hashed credentials.
4. Keep `spring.jpa.hibernate.ddl-auto=validate` in `application.yml`. Never use `create` or `update` against live databases.

---

## 3. Backend Build & Configuration (Spring Boot 3.4.5)

### Build Production JAR

From `backend/`:

```bash
mvn clean test
mvn package -DskipTests
```

This produces `backend/target/shopkart-backend-1.0.0.jar`.

### Required Environment Variables

Configure via secrets manager or environment variables (never commit `.env` files; see `backend/.env.example`):

| Variable | Required | Description |
| --- | --- | --- |
| `DB_HOST` | Yes | MySQL hostname |
| `DB_PORT` | Yes | MySQL port (default `3306`) |
| `DB_NAME` | Yes | Database name (`shopkart_db`) |
| `DB_USERNAME` | Yes | Least-privilege DB username (`shopkart_app`) |
| `DB_PASSWORD` | Yes | DB user password |
| `JWT_SECRET` | Yes | Cryptographically random signing secret **>= 32 bytes (256 bits)** |
| `JWT_EXPIRATION_MS` | No | Token lifetime in ms (default `86400000` = 24h) |
| `SERVER_PORT` | No | Backend HTTP port (default `8080`) |
| `CORS_ALLOWED_ORIGINS` | Yes | Comma-separated exact HTTPS frontend origins (e.g. `https://shop.example.com`) |

### Production Hardening Recommendations

- **Disable OpenAPI/Swagger UI publicly** unless protected on an internal network:
  ```bash
  SPRINGDOC_API_DOCS_ENABLED=false
  SPRINGDOC_SWAGGER_UI_ENABLED=false
  ```
- **Enforce TLS for MySQL** when connecting across networks (`SPRING_DATASOURCE_URL` with `useSSL=true&requireSSL=true`).
- **Disable SQL debug formatting** in production logs (`SPRING_JPA_PROPERTIES_HIBERNATE_FORMAT_SQL=false`).
- **Always set `JWT_SECRET` explicitly**: if omitted, `JwtService` generates an ephemeral key per boot, which invalidates active user sessions on restart.

### Start & Health Verification

```bash
java -jar backend/target/shopkart-backend-1.0.0.jar
```

Verify readiness probes:
- `GET /api/health` -> HTTP `200`, `data.status = "UP"`
- `GET /api/health/database` -> HTTP `200`, confirms MySQL query connectivity

---

## 4. Frontend Build & Hosting (React + Vite)

### Configure Production Environment

Create `frontend/.env.production` (gitignored) or supply build-time env vars:

```env
VITE_API_BASE_URL=https://api.example.com/api/v1
VITE_USE_MOCK_DATA=false
```

> Never store database credentials, JWT signing secrets, or admin passwords in `VITE_*` variables (they are embedded in client JavaScript bundles).

### Build Static Bundle

From `frontend/`:

```bash
npm ci
npm run typecheck
npm run build
```

This generates static assets inside `frontend/dist/`.

### Reverse Proxy / SPA Routing Example (Nginx)

```nginx
server {
    listen 443 ssl http2;
    server_name shop.example.com;

    root /var/www/shopkart/dist;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

---

## 5. Pre-Deployment Verification Checklist

- [ ] `mvn test` passes cleanly (H2 integration tests isolated from MySQL)
- [ ] `mvn package` builds `shopkart-backend-1.0.0.jar`
- [ ] `npm run typecheck` and `npm run build` exit with code `0`
- [ ] `CORS_ALLOWED_ORIGINS` restricts origins to the exact deployed frontend URL(s)
- [ ] `JWT_SECRET` is >= 32 random characters and stored securely outside VCS
- [ ] `ddl-auto` remains `validate` and schema passes Hibernate validation at boot
- [ ] Customer access (`ROLE_CUSTOMER`) to `/api/v1/admin/**`, `/api/v1/users`, `/api/v1/orders`, `/api/v1/inventory/**` returns `403 Forbidden`
- [ ] `GET /api/health` and `GET /api/health/database` return `200 OK`
