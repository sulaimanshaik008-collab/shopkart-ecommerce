package com.shopkart.dto;

import com.shopkart.entity.MovementType;
import java.time.Instant;

public record StockMovementDto(
        Long id,
        Long productId,
        MovementType movementType,
        int quantityDelta,
        int balanceAfter,
        String referenceType,
        Long referenceId,
        String note,
        Long createdByUserId,
        Instant createdAt) {
}
