-- =============================================================================
-- ShopKart E-Commerce Platform - Phase 2 MySQL 8 Relational Schema
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- =============================================================================
-- Architecture Rule:
--   React Frontend -> Spring Boot REST API -> MySQL 8 Database
--   The React frontend must NEVER connect directly to MySQL.
--
-- Safety Rule:
--   Non-destructive creation script (no DROP DATABASE / DROP TABLE statements).
--   Historical orders, payments, and inventory audit records are protected
--   against accidental deletion via ON DELETE RESTRICT.
-- =============================================================================

CREATE DATABASE IF NOT EXISTS shopkart_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE shopkart_db;

SET NAMES utf8mb4;

-- =============================================================================
-- MODULE A: USER MANAGEMENT (roles, users, addresses)
-- =============================================================================

CREATE TABLE IF NOT EXISTS roles (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(50)     NOT NULL,
  description VARCHAR(255)    NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_roles_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  role_id       BIGINT UNSIGNED NOT NULL,
  full_name     VARCHAR(120)    NOT NULL,
  email         VARCHAR(191)    NOT NULL,
  password_hash VARCHAR(100)    NOT NULL COMMENT 'BCrypt hash; never store plaintext passwords',
  phone         VARCHAR(30)     NULL,
  avatar_url    VARCHAR(500)    NULL,
  status        ENUM('ACTIVE', 'INACTIVE', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_users_email (email),
  KEY idx_users_role_id (role_id),
  KEY idx_users_status (status),
  CONSTRAINT fk_users_role
    FOREIGN KEY (role_id) REFERENCES roles (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS addresses (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id        BIGINT UNSIGNED NOT NULL,
  recipient_name VARCHAR(120)    NOT NULL,
  phone          VARCHAR(30)     NOT NULL,
  street         VARCHAR(255)    NOT NULL,
  city           VARCHAR(100)    NOT NULL,
  state          VARCHAR(100)    NOT NULL,
  postal_code    VARCHAR(20)     NOT NULL,
  country        VARCHAR(100)    NOT NULL,
  is_default     BOOLEAN         NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_addresses_user_id (user_id),
  KEY idx_addresses_user_default (user_id, is_default),
  CONSTRAINT fk_addresses_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- MODULE B: PRODUCT MANAGEMENT (categories, products, product_images)
-- =============================================================================

CREATE TABLE IF NOT EXISTS categories (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(100)    NOT NULL,
  slug        VARCHAR(120)    NOT NULL,
  description TEXT            NULL,
  image_url   VARCHAR(500)    NULL,
  is_active   BOOLEAN         NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_categories_name (name),
  UNIQUE KEY uk_categories_slug (slug),
  KEY idx_categories_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id       BIGINT UNSIGNED NOT NULL,
  sku               VARCHAR(64)     NOT NULL,
  name              VARCHAR(200)    NOT NULL,
  slug              VARCHAR(220)    NOT NULL,
  brand             VARCHAR(100)    NOT NULL,
  short_description VARCHAR(500)    NOT NULL,
  description       TEXT            NOT NULL,
  price             DECIMAL(12, 2)  NOT NULL,
  original_price    DECIMAL(12, 2)  NULL,
  specifications    JSON            NULL COMMENT 'Array of {label, value} specification objects',
  is_featured       BOOLEAN         NOT NULL DEFAULT FALSE,
  is_trending       BOOLEAN         NOT NULL DEFAULT FALSE,
  is_active         BOOLEAN         NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_products_sku (sku),
  UNIQUE KEY uk_products_slug (slug),
  KEY idx_products_category_active (category_id, is_active),
  KEY idx_products_featured (is_featured, is_active),
  KEY idx_products_trending (is_trending, is_active),
  KEY idx_products_price (price),
  CONSTRAINT chk_products_price CHECK (price > 0),
  CONSTRAINT chk_products_original_price CHECK (original_price IS NULL OR original_price >= price),
  CONSTRAINT fk_products_category
    FOREIGN KEY (category_id) REFERENCES categories (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_images (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id BIGINT UNSIGNED NOT NULL,
  image_url  VARCHAR(500)    NOT NULL,
  alt_text   VARCHAR(200)    NULL,
  sort_order INT UNSIGNED    NOT NULL DEFAULT 0,
  is_primary BOOLEAN         NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_product_images_product_sort (product_id, sort_order),
  CONSTRAINT fk_product_images_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- MODULE F: INVENTORY MANAGEMENT (inventory, stock_movements)
-- Created before Shopping/Order modules for clear stock governance.
-- Phase 3 Transaction Rule:
--   Order placement acquires a row lock (SELECT ... FOR UPDATE) on `inventory`,
--   checks quantity_on_hand >= requested_qty, decrements stock, increments
--   `version`, and inserts an immutable `stock_movements` audit entry.
-- =============================================================================

CREATE TABLE IF NOT EXISTS inventory (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id          BIGINT UNSIGNED NOT NULL,
  quantity_on_hand    INT             NOT NULL DEFAULT 0,
  reserved_quantity   INT             NOT NULL DEFAULT 0,
  low_stock_threshold INT             NOT NULL DEFAULT 10,
  version             BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Optimistic lock version for JPA @Version',
  updated_at          TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_inventory_product_id (product_id),
  KEY idx_inventory_low_stock (quantity_on_hand, low_stock_threshold),
  CONSTRAINT chk_inventory_non_negative CHECK (
    quantity_on_hand >= 0 AND reserved_quantity >= 0 AND low_stock_threshold >= 0
  ),
  CONSTRAINT fk_inventory_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stock_movements (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id     BIGINT UNSIGNED NOT NULL,
  movement_type  ENUM(
    'RESTOCK',
    'ORDER_PLACED',
    'ORDER_CANCELLED',
    'ORDER_REFUNDED',
    'MANUAL_ADJUSTMENT'
  ) NOT NULL,
  quantity_delta INT             NOT NULL COMMENT 'Positive for restock/restore, negative for deduction',
  balance_after  INT             NOT NULL,
  reference_type VARCHAR(50)     NULL COMMENT 'e.g., ORDER, ADMIN_ADJUSTMENT, INITIAL_SEED',
  reference_id   BIGINT UNSIGNED NULL COMMENT 'Related order_id or adjustment reference',
  note           VARCHAR(255)    NULL,
  created_by     BIGINT UNSIGNED NULL,
  created_at     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_stock_movements_product_created (product_id, created_at),
  KEY idx_stock_movements_reference (reference_type, reference_id),
  KEY idx_stock_movements_created_by (created_by),
  CONSTRAINT chk_stock_movements_delta_nonzero CHECK (quantity_delta <> 0),
  CONSTRAINT chk_stock_movements_balance CHECK (balance_after >= 0),
  CONSTRAINT fk_stock_movements_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT fk_stock_movements_created_by
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- MODULE C: SHOPPING MANAGEMENT (carts, cart_items, wishlists, wishlist_items)
-- =============================================================================

CREATE TABLE IF NOT EXISTS carts (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_carts_user_id (user_id),
  CONSTRAINT fk_carts_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cart_items (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  cart_id    BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  quantity   INT UNSIGNED    NOT NULL DEFAULT 1,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_cart_items_cart_product (cart_id, product_id),
  KEY idx_cart_items_product_id (product_id),
  CONSTRAINT chk_cart_items_quantity CHECK (quantity >= 1),
  CONSTRAINT fk_cart_items_cart
    FOREIGN KEY (cart_id) REFERENCES carts (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_cart_items_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wishlists (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_wishlists_user_id (user_id),
  CONSTRAINT fk_wishlists_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wishlist_items (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  wishlist_id BIGINT UNSIGNED NOT NULL,
  product_id  BIGINT UNSIGNED NOT NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_wishlist_items_wishlist_product (wishlist_id, product_id),
  KEY idx_wishlist_items_product_id (product_id),
  CONSTRAINT fk_wishlist_items_wishlist
    FOREIGN KEY (wishlist_id) REFERENCES wishlists (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_wishlist_items_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- MODULE D: ORDER MANAGEMENT (orders, order_items)
-- =============================================================================

CREATE TABLE IF NOT EXISTS orders (
  id                      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_number            VARCHAR(40)     NOT NULL,
  user_id                 BIGINT UNSIGNED NOT NULL,
  shipping_address_id     BIGINT UNSIGNED NULL COMMENT 'Nullable link to saved address; snapshot columns below preserve historical accuracy',
  shipping_recipient_name VARCHAR(120)    NOT NULL,
  shipping_phone          VARCHAR(30)     NOT NULL,
  shipping_street         VARCHAR(255)    NOT NULL,
  shipping_city           VARCHAR(100)    NOT NULL,
  shipping_state          VARCHAR(100)    NOT NULL,
  shipping_postal_code    VARCHAR(20)     NOT NULL,
  shipping_country        VARCHAR(100)    NOT NULL,
  subtotal                DECIMAL(12, 2)  NOT NULL,
  shipping_fee            DECIMAL(12, 2)  NOT NULL DEFAULT 0.00,
  tax_amount              DECIMAL(12, 2)  NOT NULL DEFAULT 0.00,
  total_amount            DECIMAL(12, 2)  NOT NULL,
  status                  ENUM(
    'PENDING',
    'PROCESSING',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
    'REFUNDED'
  ) NOT NULL DEFAULT 'PENDING',
  estimated_delivery      VARCHAR(100)    NULL,
  created_at              TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_orders_order_number (order_number),
  KEY idx_orders_user_created (user_id, created_at),
  KEY idx_orders_status_created (status, created_at),
  KEY idx_orders_shipping_address_id (shipping_address_id),
  CONSTRAINT chk_orders_amounts CHECK (
    subtotal >= 0 AND shipping_fee >= 0 AND tax_amount >= 0 AND total_amount >= 0
  ),
  CONSTRAINT fk_orders_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT fk_orders_shipping_address
    FOREIGN KEY (shipping_address_id) REFERENCES addresses (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id          BIGINT UNSIGNED NOT NULL,
  product_id        BIGINT UNSIGNED NOT NULL,
  product_name      VARCHAR(200)    NOT NULL COMMENT 'Snapshot at purchase time',
  sku               VARCHAR(64)     NOT NULL COMMENT 'Snapshot at purchase time',
  product_image_url VARCHAR(500)    NULL     COMMENT 'Snapshot primary image at purchase time',
  unit_price        DECIMAL(12, 2)  NOT NULL COMMENT 'Snapshot price at purchase time',
  quantity          INT UNSIGNED    NOT NULL,
  line_total        DECIMAL(12, 2)  NOT NULL,
  PRIMARY KEY (id),
  KEY idx_order_items_order_id (order_id),
  KEY idx_order_items_product_id (product_id),
  CONSTRAINT chk_order_items_values CHECK (
    unit_price >= 0 AND quantity >= 1 AND line_total >= 0
  ),
  CONSTRAINT fk_order_items_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT fk_order_items_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- MODULE E: PAYMENT MANAGEMENT (payments)
-- Security Rule: Never store raw card numbers, expiration security codes, or CVV.
-- Phase 1 Frontend Mapping:
--   CARD_DEMO -> CARD | UPI_DEMO -> UPI | COD_DEMO -> COD
-- =============================================================================

CREATE TABLE IF NOT EXISTS payments (
  id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id           BIGINT UNSIGNED NOT NULL,
  payment_method     ENUM('CARD', 'UPI', 'COD', 'NET_BANKING') NOT NULL,
  provider           VARCHAR(60)     NOT NULL COMMENT 'e.g., DEMO_GATEWAY, STRIPE, RAZORPAY, OFFLINE_COD',
  provider_reference VARCHAR(120)    NULL     COMMENT 'External/demo transaction reference token only',
  amount             DECIMAL(12, 2)  NOT NULL,
  currency           CHAR(3)         NOT NULL DEFAULT 'USD',
  status             ENUM(
    'PENDING',
    'AUTHORIZED',
    'CAPTURED',
    'FAILED',
    'REFUNDED'
  ) NOT NULL DEFAULT 'PENDING',
  paid_at            TIMESTAMP       NULL,
  created_at         TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_payments_order_id (order_id),
  KEY idx_payments_status (status),
  KEY idx_payments_provider_reference (provider_reference),
  CONSTRAINT chk_payments_amount CHECK (amount > 0),
  CONSTRAINT fk_payments_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- MODULE G: PRODUCT REVIEWS (reviews)
-- =============================================================================

CREATE TABLE IF NOT EXISTS reviews (
  id                   BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  product_id           BIGINT UNSIGNED  NOT NULL,
  user_id              BIGINT UNSIGNED  NOT NULL,
  rating               TINYINT UNSIGNED NOT NULL,
  title                VARCHAR(150)     NULL,
  comment              TEXT             NULL,
  is_verified_purchase BOOLEAN          NOT NULL DEFAULT FALSE,
  created_at           TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_reviews_user_product (user_id, product_id),
  KEY idx_reviews_product_created (product_id, created_at),
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_reviews_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_reviews_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
