package com.shopkart.dto;

import com.shopkart.entity.ShipmentStatus;
import java.time.Instant;

public record ShipmentHistoryDto(
        Long id,
        ShipmentStatus status,
        String location,
        String note,
        String updatedByName,
        Instant createdAt) {
}
