package com.shopkart.dto;

import java.time.Instant;

public record InventoryDto(
        Long id,
        Long productId,
        String productName,
        String sku,
        int quantityOnHand,
        int reservedQuantity,
        int lowStockThreshold,
        String stockStatus,
        Instant updatedAt) {
}
