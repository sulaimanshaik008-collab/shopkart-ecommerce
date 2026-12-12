package com.shopkart.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record VerifyGatewayPaymentRequest(
        @NotNull(message = "Order ID is required")
        Long orderId,

        Long paymentId,

        @NotBlank(message = "Gateway order ID is required")
        @Size(max = 120)
        String gatewayOrderId,

        @NotBlank(message = "Gateway payment ID is required")
        @Size(max = 120)
        String gatewayPaymentId,

        @NotBlank(message = "Gateway signature is required")
        @Size(max = 256)
        String gatewaySignature) {
}
