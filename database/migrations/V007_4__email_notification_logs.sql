-- =============================================================================
-- ShopKart Migration V007_4: Transactional Email Notification Logs
-- Target: MySQL 8.0.46 (shopkart_db)
-- =============================================================================

CREATE TABLE IF NOT EXISTS email_notifications (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         BIGINT UNSIGNED NULL,
  recipient_email VARCHAR(191)    NOT NULL,
  event_type      ENUM(
    'REGISTRATION_WELCOME',
    'ORDER_CONFIRMATION',
    'PAYMENT_SUCCESS',
    'PAYMENT_FAILURE',
    'ORDER_CANCELLATION',
    'REFUND_UPDATE',
    'SHIPMENT_DISPATCHED',
    'OUT_FOR_DELIVERY',
    'ORDER_DELIVERED'
  ) NOT NULL,
  event_key       VARCHAR(150)    NOT NULL,
  reference_type  VARCHAR(50)     NULL,
  reference_id    BIGINT UNSIGNED NULL,
  subject         VARCHAR(255)    NOT NULL,
  text_body       TEXT            NOT NULL,
  html_body       TEXT            NOT NULL,
  provider        VARCHAR(60)     NOT NULL,
  delivery_status ENUM(
    'PENDING',
    'SENT',
    'SIMULATED',
    'FAILED',
    'SKIPPED_UNCONFIGURED'
  ) NOT NULL DEFAULT 'PENDING',
  error_message   VARCHAR(500)    NULL,
  sent_at         TIMESTAMP       NULL,
  created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_email_event_key (event_key),
  KEY idx_email_user_created (user_id, created_at),
  KEY idx_email_reference (reference_type, reference_id),
  CONSTRAINT fk_email_notifications_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
