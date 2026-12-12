package com.shopkart.dto;

import com.shopkart.entity.CancellationStatus;
import java.time.Instant;

public record CancellationRequestDto(
        Long id,
        Long orderId,
        String orderNumber,
        Long userId,
        String customerName,
        String customerEmail,
        String reason,
        CancellationStatus status,
        String adminNote,
        Long reviewedBy,
        String reviewedByName,
        Instant reviewedAt,
        Instant createdAt,
        Instant updatedAt) {
}
