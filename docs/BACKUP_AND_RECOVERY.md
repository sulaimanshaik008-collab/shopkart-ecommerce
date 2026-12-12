# ShopKart – Database Backup & Recovery Guide

> **Mandatory Safety Rule**: **Never** run schema resets (`database/schema.sql`), `database/seed.sql`, or untested restore dumps directly against live `shopkart_db`. Always verify backups in an isolated database first.

---

## 1. Pre-Change & Scheduled Logical Backup Procedure (`mysqldump`)

Supply the password via `MYSQL_PWD` in memory (never inline `-p<password>` on the command line so it does not leak to process listings or shell history).

### PowerShell (Windows Host)
```powershell
$env:MYSQL_PWD = "<db-password>"
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe" `
  -h localhost -P 3306 -u shopkart_app `
  --single-transaction --routines --triggers --set-gtid-purged=OFF `
  shopkart_db --result-file="C:\secure-backups\shopkart_db_$(Get-Date -Format 'yyyyMMdd_HHmm').sql"
$env:MYSQL_PWD = ""
```

### Linux / Cloud Bastion
```bash
export MYSQL_PWD="<db-password>"
mysqldump -h "$DB_HOST" -P "${DB_PORT:-3306}" -u "$DB_USERNAME" \
  --single-transaction --routines --triggers --set-gtid-purged=OFF \
  shopkart_db > "/secure-backups/shopkart_db_$(date +%Y%m%d_%H%M).sql"
unset MYSQL_PWD
```

**Storage & Protection**:
- Store dumps outside the Git working tree (`*backup*.sql`, `*.dump`, `*.sql.gz` are ignored in `.gitignore`).
- Encrypt backup artifacts at rest and enforce strict filesystem/bucket ACLs because user emails, hashed passwords, and addresses are sensitive PII.

---

## 2. Isolated Restore Verification Procedure

Before relying on a backup—or before applying any migration (`V007_1`–`V007_6`) to `shopkart_db`—verify restoreability into a **separate** schema (for example `shopkart_restore_verify`):

```sql
CREATE DATABASE IF NOT EXISTS shopkart_restore_verify
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

```powershell
$env:MYSQL_PWD = "<db-password>"
Get-Content "C:\secure-backups\shopkart_db_YYYYMMDD_HHMM.sql" | `
  & "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" `
  -h localhost -P 3306 -u shopkart_app shopkart_restore_verify
$env:MYSQL_PWD = ""
```

Then validate:
1. All expected tables exist (`SHOW TABLES FROM shopkart_restore_verify;`).
2. Core row counts match (`users`, `orders`, `payments`, `products`, `inventory`).
3. Booting the backend with `DB_NAME=shopkart_restore_verify` and `spring.jpa.hibernate.ddl-auto=validate` succeeds.
4. Drop the temporary verification schema afterward (`DROP DATABASE shopkart_restore_verify;` — never run against `shopkart_db`).

---

## 3. Phase 7 Migration Rollback Strategy

- Because `V007_2`, `V007_3`, and `V007_4` only create new tables (`cancellation_requests`, `refunds`, `shipments`, `shipment_status_history`, `email_notifications`), while `V007_1`, `V007_5`, and `V007_6` add nullable/defaulted columns and `payment_transactions` on `payments`, `addresses`, and `reviews`:
  - **Preferred recovery before traffic writes**: Restore the verified pre-migration `mysqldump` snapshot during the maintenance window.
  - **Application rollback**: Keep the prior backend JAR tagged alongside the backup so application code can roll back immediately if needed.

---

## 4. Phase 7.3 & 7.4 Verified Backup & Restore Records

- **Phase 7.3 (Isolated Schema Dump)**: Executed `mysqldump --single-transaction --routines --triggers --set-gtid-purged=OFF` against isolated **`shopkart_phase7_test`** (`EXIT=0`, `37,991` bytes, `22` `CREATE TABLE` DDL blocks, temporary scratch file deleted).
- **Phase 7.4 (Main Database Backup + Isolated Restore Verification)**:
  - **Backup Artifact**: `backups/shopkart_db_backup_20261212_112614.sql` (`64,369` bytes, outside `frontend/`, excluded by `.gitignore` and `.dockerignore`).
  - **Engine Check**: All `22` tables in `shopkart_db` verified as **`InnoDB`** (transactional; zero `MyISAM` tables).
  - **Dump Verification**: `EXIT=0`, `22` `CREATE TABLE` statements, `0` `USE`/`CREATE DATABASE` statements, footer `-- Dump completed on 2026-12-12 11:26:14`.
  - **Isolated Restore Verification**: Restored into temporary `shopkart_backup_restore_verify` (`RESTORE_EXIT=0`), verified exact table & row parity (`tables=22`, `users=7`, `products=18`, `orders=7`, `payments=7`), then dropped temporary schema cleanly. `shopkart_db` remained completely untouched.
