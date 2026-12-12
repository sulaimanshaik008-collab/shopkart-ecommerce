-- =============================================================================
-- ShopKart Migration V007_2: Order Cancellation Requests & Refunds
-- Target: MySQL 8.0.46 (shopkart_db)
-- =============================================================================

CREATE TABLE IF NOT EXISTS cancellation_requests (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id    BIGINT UNSIGNED NOT NULL,
  user_id     BIGINT UNSIGNED NOT NULL,
  reason      VARCHAR(500)    NOT NULL,
  status      ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  admin_note  VARCHAR(500)    NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  reviewed_at TIMESTAMP       NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_cancellations_order_id (order_id),
  KEY idx_cancellations_user_id (user_id),
  KEY idx_cancellations_status_created (status, created_at),
  CONSTRAINT fk_cancellations_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT fk_cancellations_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT fk_cancellations_reviewed_by
    FOREIGN KEY (reviewed_by) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refunds (
  id                      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id                BIGINT UNSIGNED NOT NULL,
  payment_id              BIGINT UNSIGNED NOT NULL,
  cancellation_request_id BIGINT UNSIGNED NULL,
  amount                  DECIMAL(12, 2)  NOT NULL,
  currency                CHAR(3)         NOT NULL DEFAULT 'INR',
  provider                VARCHAR(60)     NOT NULL,
  gateway_refund_id       VARCHAR(120)    NULL,
  refund_reference        VARCHAR(120)    NOT NULL,
  status                  ENUM('INITIATED', 'PROCESSED', 'FAILED') NOT NULL DEFAULT 'INITIATED',
  simulated               BOOLEAN         NOT NULL DEFAULT TRUE,
  reason                  VARCHAR(500)    NULL,
  initiated_by            BIGINT UNSIGNED NULL,
  processed_at            TIMESTAMP       NULL,
  created_at              TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_refunds_reference (refund_reference),
  KEY idx_refunds_order_id (order_id),
  KEY idx_refunds_payment_id (payment_id),
  KEY idx_refunds_status (status),
  CONSTRAINT chk_refunds_amount CHECK (amount > 0),
  CONSTRAINT fk_refunds_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT fk_refunds_payment
    FOREIGN KEY (payment_id) REFERENCES payments (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT fk_refunds_cancellation
    FOREIGN KEY (cancellation_request_id) REFERENCES cancellation_requests (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL,
  CONSTRAINT fk_refunds_initiated_by
    FOREIGN KEY (initiated_by) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
