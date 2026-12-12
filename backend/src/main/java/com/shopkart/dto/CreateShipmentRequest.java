package com.shopkart.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record CreateShipmentRequest(
        @NotNull(message = "Order ID is required")
        Long orderId,

        @NotBlank(message = "Carrier name is required")
        @Size(max = 120)
        String carrierName,

        @NotBlank(message = "Tracking number is required")
        @Size(max = 120)
        String trackingNumber,

        LocalDate estimatedDeliveryDate,

        @Size(max = 150)
        String location,

        @Size(max = 500)
        String notes) {
}
