package com.shopkart.dto;

import com.shopkart.entity.ShipmentStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record UpdateShipmentStatusRequest(
        @NotNull(message = "Shipment status is required")
        ShipmentStatus status,

        @Size(max = 120)
        String carrierName,

        @Size(max = 120)
        String trackingNumber,

        LocalDate estimatedDeliveryDate,

        @Size(max = 150)
        String location,

        @Size(max = 500)
        String note) {
}
