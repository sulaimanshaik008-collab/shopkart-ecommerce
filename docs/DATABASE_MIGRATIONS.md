# ShopKart Phase 7 – Additive Database Migrations & Rollback Guide

## Important Safety Notice
- **Target Database**: MySQL `8.0.46` (`shopkart_db`)
- All Phase 7 migrations are **additive and backward-compatible** (`ADD COLUMN`, `CREATE TABLE IF NOT EXISTS`).
- Existing `shopkart_db` records and the original 16 tables in `database/schema.sql` and `database/seed.sql` were **NOT altered or wiped** automatically.
- Keep `spring.jpa.hibernate.ddl-auto=validate` on live MySQL: apply migrations in order BEFORE starting the updated Phase 7 backend against MySQL `shopkart_db`.

## Ordered Migration Scripts (`database/migrations/`)
1. `V007_1__payment_gateway_columns_and_transactions.sql` — Adds `gateway_order_id`, `gateway_payment_id`, `payment_session_id`, `failure_reason`, `gateway_metadata` to `payments`; creates `payment_transactions`.
2. `V007_2__cancellation_requests_and_refunds.sql` — Creates `cancellation_requests` and `refunds`.
3. `V007_3__shipments_and_status_history.sql` — Creates `shipments` and `shipment_status_history`.
4. `V007_4__email_notification_logs.sql` — Creates `email_notifications`.
5. `V007_5__address_crud_fields.sql` — Adds `address_line2` and `address_type` (`DEFAULT 'HOME'`) to `addresses`.
6. `V007_6__review_moderation_fields.sql` — Adds `status` (`DEFAULT 'APPROVED'` to preserve existing reviews), `moderation_reason`, `moderated_by`, `moderated_at` to `reviews`.

## Rollback Strategy (Pre-Verify Backups First)
Before applying migrations to a production or local `shopkart_db`, capture a full logical backup (`mysqldump --single-transaction shopkart_db > backup_pre_v7.sql`). If rollback is required after halting application traffic:
- Drop newly added tables in reverse dependency order (`email_notifications`, `shipment_status_history`, `shipments`, `refunds`, `cancellation_requests`, `payment_transactions`).
- Drop newly added columns/FKs on `reviews`, `addresses`, and `payments`.

---

## Phase 7.1 Migration Audit, Safety & Isolated Testing Results

### Compatibility & Safety Notes Discovered
1. **Run-Once `ALTER TABLE` Scripts (`V007_1`, `V007_5`, `V007_6`)**: Because MySQL 8.0 does not support `ADD COLUMN IF NOT EXISTS` or `ADD CONSTRAINT IF NOT EXISTS`, re-running `V007_1`, `V007_5`, or `V007_6` against an already-migrated schema will raise `ERROR 1060 (Duplicate column name)`. Verify target columns in `information_schema.columns` before running manually (note: `V007_1`–`V007_6` were already applied to local `shopkart_db` in an earlier user-approved server launch step).
2. **`database/schema.sql` Hardcoded `USE shopkart_db;`**: Running `schema.sql` verbatim redirects statements to `shopkart_db`. When seeding a fresh isolated database (`shopkart_phase7_test`), substitute `shopkart_db` only in the transient stream rather than altering `schema.sql`.
3. **Legacy `payments.currency` Default**: `schema.sql` defaults `payments.currency` to `'USD'`, whereas `V007_1` (`payment_transactions`), `V007_2` (`refunds`), and `Payment.java` use `'INR'`. Application writes always pass `'INR'` explicitly.
4. **Backup Verification**: No `.sql` dump/backup file was present in the repository prior to Phase 7.1. Always run and verify `mysqldump` before any production/live migration.

### Isolated Verification (`shopkart_phase7_test`, MySQL 8.0.46)
- Baseline `16` tables loaded cleanly + disposable pre-migration records inserted (`addresses`, `payments`, `reviews`).
- Applied `V007_1` through `V007_6` sequentially (`22` tables total); verified existing baseline records retained `address_type = 'HOME'`, `reviews.status = 'APPROVED'`, and nullable gateway columns (`NULL`).
- Verified `UNIQUE KEY` enforcement (`ERROR 1062` on duplicate `payment_transactions.webhook_event_id` and duplicate `email_notifications.event_key`) and multi-`NULL` support for non-webhook `webhook_event_id` rows; cleaned up all disposable test rows afterward.
- Verified Spring Boot `spring.jpa.hibernate.ddl-auto=validate` startup cleanly against `shopkart_phase7_test` (`tableCount = 22`).
