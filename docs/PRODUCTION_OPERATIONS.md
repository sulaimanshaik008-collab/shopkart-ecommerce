# ShopKart – Production Operations & Monitoring Checklist

---

## 1. Health & Uptime Monitoring
- **Liveness Probe**: Poll `GET https://<api-domain>/api/health` every 30–60 seconds (built into Render health checks and `backend/Dockerfile`). Alert immediately on non-`200` responses or 3 consecutive timeouts.
- **Database Readiness Probe**: Poll `GET https://<api-domain>/api/health/database` to verify live MySQL `SELECT 1` execution and confirm `tableCount: 22` remains intact.
- **Frontend Synthetic Check**: Verify `https://<frontend-domain>/` and a deep SPA route (`/products`) return HTTP `200`.

## 2. Database Availability & Resource Limits
- **Connection Pool Sizing**: `application-prod.yml` defaults HikariCP `maximum-pool-size` to `10` (`minimum-idle: 2`, `connection-timeout: 20000` ms). Ensure your Managed MySQL plan permits `>= 25` total connections if running multiple backend instances or admin migration tools alongside the app.
- **Latency & Slow Queries**: Monitor MySQL CPU, memory, disk utilization (< 80% threshold alert), and slow queries—especially transactional checkout locks (`PESSIMISTIC_WRITE` on `inventory`) and paginated catalog searches.

## 3. Application Logs & Error Hygiene
- Inspect Render / container logs daily after initial launch and ensure log retention (>= 14–30 days) is configured in your hosting dashboard.
- Verify **zero** secrets (`JWT_SECRET`, `DB_PASSWORD`, `RAZORPAY_KEY_SECRET`, `SMTP_PASSWORD`) or bearer tokens ever appear in log lines.
- Track unexpected `5xx` errors via your hosting provider log alerts; `4xx` spikes on `/api/v1/auth/login` indicate brute-force or credential-stuffing attempts requiring stricter WAF rate limiting.

## 4. Payment & Webhook Reliability (`Module 7.1`)
- Monitor `payment_transactions` records and backend logs for `WARN` messages on `POST /api/v1/payments/webhook/razorpay`:
  - Repeated invalid signatures -> check `RAZORPAY_WEBHOOK_SECRET` drift in Razorpay Dashboard.
  - Unverified `PENDING` payments remaining stale > 30 minutes -> check Razorpay Dashboard webhook delivery logs (`payment.captured` / `payment.failed`).
- Never manually force an order to paid without verifying the corresponding Razorpay payment ID inside Razorpay Dashboard.

## 5. Email Notification Health (`Module 7.4`)
- Query / monitor `email_notifications` for `delivery_status = 'FAILED'` (SMTP auth failures, port blocking—remember Render Free blocks `25/465/587`, TLS handshake mismatches) or unexpected `SKIPPED_UNCONFIGURED` rows if live email is expected (`EMAIL_REQUIRE_SMTP=true`).

## 6. Backups & Scheduled Restore Drills
- **Automated Daily Snapshots**: Enable provider automated daily backups + point-in-time recovery (PITR) on Managed MySQL (`DigitalOcean` / `AWS RDS`).
- **Weekly Logical `mysqldump`**: Run `mysqldump --single-transaction --routines --triggers --set-gtid-purged=OFF` ([BACKUP_AND_RECOVERY.md](file:///C:/Users/moham/.gemini/antigravity/scratch/ShopKart/docs/BACKUP_AND_RECOVERY.md)) and verify encryption at rest.
- **Monthly Restore Test**: Restore the latest snapshot into a **separate disposable database**, verify row parity and Hibernate `ddl-auto=validate`, then drop the temporary schema.

## 7. Server Memory & Graceful Shutdown
- Keep `server.shutdown: graceful` (`timeout-per-shutdown-phase: 30s`) enabled so in-flight checkout/payment requests complete before container termination during rolling deploys.
- Monitor container RAM usage closely if running on 512 MB instances (Render Starter); scale to 2 GB RAM (Standard) if JVM heap/metaspace pressure causes restarts.

## 8. Incident Response & Safe Rollback Playbook
1. **Detect & Triage**: Check `/api/health`, `/api/health/database`, hosting metrics, and recent deploy timestamps.
2. **Contain**: If a bad frontend release occurred, roll back immediately in Vercel. If a backend bug occurred, roll back the Render Docker service deployment.
3. **Protect Data**: Never execute ad-hoc `DROP`/`TRUNCATE`/`DELETE` fixes on production data; capture a fresh `mysqldump` snapshot before any corrective step.
4. **Verify Recovery**: Confirm health checks, login, catalog load, and checkout sanity checks pass before closing the incident.
