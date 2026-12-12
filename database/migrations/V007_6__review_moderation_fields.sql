-- =============================================================================
-- ShopKart Migration V007_6: Product Review Moderation
-- Target: MySQL 8.0.46 (shopkart_db)
-- Note: Uses DEFAULT 'APPROVED' so existing valid reviews remain publicly visible
--       without deleting or altering historical review records. New customer
--       submissions explicitly set status = 'PENDING' in the application layer.
-- =============================================================================

ALTER TABLE reviews
  ADD COLUMN status            ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'APPROVED' AFTER is_verified_purchase,
  ADD COLUMN moderation_reason VARCHAR(500)    NULL AFTER status,
  ADD COLUMN moderated_by      BIGINT UNSIGNED NULL AFTER moderation_reason,
  ADD COLUMN moderated_at      TIMESTAMP       NULL AFTER moderated_by,
  ADD KEY idx_reviews_product_status_created (product_id, status, created_at),
  ADD CONSTRAINT fk_reviews_moderated_by
    FOREIGN KEY (moderated_by) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL;
