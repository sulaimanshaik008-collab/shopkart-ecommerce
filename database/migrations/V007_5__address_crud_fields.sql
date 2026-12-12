-- =============================================================================
-- ShopKart Migration V007_5: Customer Address CRUD Extensions
-- Target: MySQL 8.0.46 (shopkart_db)
-- =============================================================================

ALTER TABLE addresses
  ADD COLUMN address_line2 VARCHAR(255) NULL AFTER street,
  ADD COLUMN address_type  ENUM('HOME', 'WORK', 'OTHER') NOT NULL DEFAULT 'HOME' AFTER country;
