-- =============================================================================
-- ShopKart Migration V007_3: Shipment Tracking & Status History
-- Target: MySQL 8.0.46 (shopkart_db)
-- =============================================================================

CREATE TABLE IF NOT EXISTS shipments (
  id                      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id                BIGINT UNSIGNED NOT NULL,
  carrier_name            VARCHAR(120)    NOT NULL,
  tracking_number         VARCHAR(120)    NOT NULL,
  tracking_mode           ENUM('MANUAL_ADMIN', 'CARRIER_API') NOT NULL DEFAULT 'MANUAL_ADMIN',
  status                  ENUM(
    'PROCESSING',
    'PACKED',
    'SHIPPED',
    'IN_TRANSIT',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'DELIVERY_FAILED',
    'RETURNED'
  ) NOT NULL DEFAULT 'PROCESSING',
  shipped_at              TIMESTAMP       NULL,
  estimated_delivery_date DATE            NULL,
  delivered_at            TIMESTAMP       NULL,
  notes                   VARCHAR(500)    NULL,
  created_at              TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_shipments_order_id (order_id),
  KEY idx_shipments_tracking_number (tracking_number),
  KEY idx_shipments_status (status),
  CONSTRAINT fk_shipments_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shipment_status_history (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  shipment_id BIGINT UNSIGNED NOT NULL,
  status      ENUM(
    'PROCESSING',
    'PACKED',
    'SHIPPED',
    'IN_TRANSIT',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'DELIVERY_FAILED',
    'RETURNED'
  ) NOT NULL,
  location    VARCHAR(150)    NULL,
  note        VARCHAR(500)    NULL,
  updated_by  BIGINT UNSIGNED NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_shipment_history_shipment_created (shipment_id, created_at),
  CONSTRAINT fk_shipment_history_shipment
    FOREIGN KEY (shipment_id) REFERENCES shipments (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_shipment_history_updated_by
    FOREIGN KEY (updated_by) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
