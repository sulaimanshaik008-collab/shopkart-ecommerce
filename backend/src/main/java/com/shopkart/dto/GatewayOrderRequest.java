package com.shopkart.dto;

import jakarta.validation.constraints.NotNull;

public record GatewayOrderRequest(
        @NotNull(message = "Order ID is required")
        Long orderId,

        String paymentMethod) {
}
