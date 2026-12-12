-- =============================================================================
-- ShopKart Migration V007_1: Real Payment Gateway Columns & Transactions Audit
-- Target: MySQL 8.0.46 (shopkart_db)
-- Safety: Additive and backward-compatible. Do NOT execute automatically against
--         production/live shopkart_db without verified backup.
-- =============================================================================

ALTER TABLE payments
  ADD COLUMN gateway_order_id   VARCHAR(120) NULL AFTER provider_reference,
  ADD COLUMN gateway_payment_id VARCHAR(120) NULL AFTER gateway_order_id,
  ADD COLUMN payment_session_id VARCHAR(120) NULL AFTER gateway_payment_id,
  ADD COLUMN failure_reason     VARCHAR(500) NULL AFTER status,
  ADD COLUMN gateway_metadata   TEXT         NULL AFTER failure_reason,
  ADD KEY idx_payments_gateway_order_id (gateway_order_id),
  ADD KEY idx_payments_gateway_payment_id (gateway_payment_id);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  payment_id         BIGINT UNSIGNED NOT NULL,
  order_id           BIGINT UNSIGNED NOT NULL,
  transaction_type   ENUM(
    'ORDER_CREATED',
    'PAYMENT_AUTHORIZED',
    'PAYMENT_CAPTURED',
    'PAYMENT_FAILED',
    'WEBHOOK_RECEIVED',
    'REFUND_INITIATED',
    'REFUND_PROCESSED',
    'REFUND_FAILED'
  ) NOT NULL,
  gateway_provider   VARCHAR(60)     NOT NULL,
  gateway_order_id   VARCHAR(120)    NULL,
  gateway_payment_id VARCHAR(120)    NULL,
  webhook_event_id   VARCHAR(120)    NULL,
  amount             DECIMAL(12, 2)  NOT NULL,
  currency           CHAR(3)         NOT NULL DEFAULT 'INR',
  status             VARCHAR(40)     NOT NULL,
  signature_verified BOOLEAN         NOT NULL DEFAULT FALSE,
  simulated          BOOLEAN         NOT NULL DEFAULT TRUE,
  details            VARCHAR(500)    NULL,
  created_at         TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_payment_tx_webhook_event (webhook_event_id),
  KEY idx_payment_tx_payment_id (payment_id),
  KEY idx_payment_tx_order_created (order_id, created_at),
  CONSTRAINT chk_payment_tx_amount CHECK (amount >= 0),
  CONSTRAINT fk_payment_tx_payment
    FOREIGN KEY (payment_id) REFERENCES payments (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT fk_payment_tx_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
