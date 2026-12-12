package com.shopkart.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateStockRequest(
        @NotNull(message = "Quantity on hand is required")
        @Min(value = 0, message = "Quantity on hand cannot be negative")
        Integer quantityOnHand,

        @Min(value = 0, message = "Low stock threshold cannot be negative")
        Integer lowStockThreshold,

        @Size(max = 255, message = "Note must not exceed 255 characters")
        String note,

        Long adminUserId) {
}
