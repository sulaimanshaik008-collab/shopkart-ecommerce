# ShopKart Database – MySQL 8 Design & Setup Guide

This directory contains the **Phase 2** normalized MySQL 8 relational database design, SQL DDL/seed scripts, ER diagram, and data dictionary for **ShopKart**.

> **Architecture Boundary**:  
> `React Frontend` → `Spring Boot REST API (Phase 3)` → `MySQL 8 Database`  
> The React frontend must **never** connect directly to MySQL or store database credentials.

---

## Files in This Directory

| File | Description |
| --- | --- |
| `schema.sql` | Non-destructive MySQL 8 DDL creating `shopkart_db` and all 16 InnoDB (`utf8mb4`) tables in dependency order |
| `seed.sql` | Development-only sample data (admin & customer accounts with dev-only BCrypt hashes, 6 categories, 18 products, images, inventory, carts, wishlists, orders, payments, reviews) |
| `er-diagram.md` | Mermaid Entity-Relationship diagram and relationship cardinality decisions |
| `data-dictionary.md` | Complete column-level specifications, constraints, indexes, payment mappings, and transactional stock rules |
| `README.md` | Prerequisites, setup, verification, and safe local reset instructions |

---

## 1. MySQL 8 Installation Prerequisites

1. Install **MySQL Community Server 8.0+** (or run MySQL 8 via Docker for local development).
2. Ensure the `mysql` CLI client is available in your terminal (`mysql --version`) and the MySQL service is running.
3. Verify `sql_mode` includes standard strict integrity checks (default in MySQL 8: `STRICT_TRANS_TABLES`, `NO_ENGINE_SUBSTITUTION`).

---

## 2. Creating the Database & Least-Privilege Local User

`schema.sql` automatically creates `shopkart_db` using `CREATE DATABASE IF NOT EXISTS shopkart_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`.

For the future Phase 3 Spring Boot backend, create a dedicated least-privilege application account (do **not** use `root` in application configs, and pass credentials via environment variables such as `DB_USERNAME` and `DB_PASSWORD`):

```sql
-- Run as a privileged local admin ONLY during initial local setup:
CREATE DATABASE IF NOT EXISTS shopkart_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'shopkart_app'@'localhost'
  IDENTIFIED BY '<SET_STRONG_LOCAL_PASSWORD_VIA_ENV>';

GRANT SELECT, INSERT, UPDATE, DELETE ON shopkart_db.* TO 'shopkart_app'@'localhost';
FLUSH PRIVILEGES;
```

---

## 3. Executing `schema.sql`

From the `ShopKart/database/` directory:

```bash
mysql -u root -p < schema.sql
```

*(On Windows PowerShell, use `Get-Content schema.sql | mysql -u root -p` or `mysql -u root -p -e "SOURCE schema.sql;"`.)*

---

## 4. Executing `seed.sql` (Development Only)

> **Important**: `seed.sql` contains fictional development-only sample accounts and dev-only BCrypt password hashes. **Never** run `seed.sql` against staging or production databases.

```bash
mysql -u root -p shopkart_db < seed.sql
```

*(On Windows PowerShell: `Get-Content seed.sql | mysql -u root -p shopkart_db`.)*

---

## 5. Verifying Tables, Constraints & Seed Data

Connect to MySQL (`mysql -u root -p shopkart_db`) and run:

```sql
-- 1. Confirm all 16 tables exist with InnoDB & utf8mb4
SELECT TABLE_NAME, ENGINE, TABLE_COLLATION
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'shopkart_db'
ORDER BY TABLE_NAME;

-- 2. Confirm row counts after seed.sql
SELECT 'roles' AS tbl, COUNT(*) AS rows_count FROM roles
UNION ALL SELECT 'users', COUNT(*) FROM users
UNION ALL SELECT 'addresses', COUNT(*) FROM addresses
UNION ALL SELECT 'categories', COUNT(*) FROM categories
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'product_images', COUNT(*) FROM product_images
UNION ALL SELECT 'inventory', COUNT(*) FROM inventory
UNION ALL SELECT 'stock_movements', COUNT(*) FROM stock_movements
UNION ALL SELECT 'carts', COUNT(*) FROM carts
UNION ALL SELECT 'cart_items', COUNT(*) FROM cart_items
UNION ALL SELECT 'wishlists', COUNT(*) FROM wishlists
UNION ALL SELECT 'wishlist_items', COUNT(*) FROM wishlist_items
UNION ALL SELECT 'orders', COUNT(*) FROM orders
UNION ALL SELECT 'order_items', COUNT(*) FROM order_items
UNION ALL SELECT 'payments', COUNT(*) FROM payments
UNION ALL SELECT 'reviews', COUNT(*) FROM reviews;
```

Expected counts after running `seed.sql`: `roles` (2), `users` (7), `addresses` (7), `categories` (6), `products` (18), `product_images` (27), `inventory` (18), `stock_movements` (8), `carts` (2), `cart_items` (3), `wishlists` (2), `wishlist_items` (3), `orders` (6), `order_items` (8), `payments` (6), `reviews` (6).

---

## 6. Resetting a Local Development Database Safely

Because `schema.sql` protects historical orders, payments, and inventory movements with `ON DELETE RESTRICT`, **never** run destructive drops on any shared or production environment.

When resetting a **local-only** development database:

1. **Back up first** (even locally, in case you need to inspect prior test state):
   ```bash
   mysqldump -u root -p shopkart_db > shopkart_db_backup_local.sql
   ```
2. **Confirm target environment** (`SELECT DATABASE();` and verify host is `localhost` / `127.0.0.1`).
3. **Explicitly drop & recreate** only after confirming local dev scope:
   ```sql
   DROP DATABASE IF EXISTS shopkart_db;
   ```
4. Re-run `schema.sql` followed by `seed.sql`.

---

## 7. Security & Safety Checklist

- Never commit `.env` files, database passwords, or production SQL dumps to Git.
- Never store raw payment card numbers, expiration security codes, or CVV.
- Phase 1 frontend demo payment methods (`CARD_DEMO`, `UPI_DEMO`, `COD_DEMO`) map cleanly to `payments.payment_method` (`CARD`, `UPI`, `COD`) in Phase 3.
- Always compute order prices, taxes, and totals server-side and update `inventory` inside a locked ACID transaction (`SELECT ... FOR UPDATE`).
