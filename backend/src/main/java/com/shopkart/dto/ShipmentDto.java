package com.shopkart.dto;

import com.shopkart.entity.ShipmentStatus;
import com.shopkart.entity.TrackingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record ShipmentDto(
        Long id,
        Long orderId,
        String orderNumber,
        String carrierName,
        String trackingNumber,
        TrackingMode trackingMode,
        ShipmentStatus status,
        Instant shippedAt,
        LocalDate estimatedDeliveryDate,
        Instant deliveredAt,
        String notes,
        Instant createdAt,
        Instant updatedAt,
        List<ShipmentHistoryDto> history) {
}
