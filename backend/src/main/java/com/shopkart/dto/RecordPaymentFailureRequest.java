package com.shopkart.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RecordPaymentFailureRequest(
        @NotNull(message = "Order ID is required")
        Long orderId,

        Long paymentId,

        @Size(max = 120)
        String gatewayOrderId,

        @Size(max = 500)
        String reason) {
}
