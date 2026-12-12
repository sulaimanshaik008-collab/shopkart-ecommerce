package com.shopkart.dto;

import com.shopkart.entity.PaymentStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/**
 * Demo payment creation payload. Supports CARD/UPI/COD/NET_BANKING and Phase 1 *_DEMO aliases.
 * Never accepts raw card numbers or CVV.
 */
public record CreatePaymentRequest(
        @NotNull(message = "Order ID is required")
        Long orderId,

        @NotBlank(message = "Payment method is required")
        String paymentMethod,

        @Size(max = 60, message = "Provider must not exceed 60 characters")
        String provider,

        @DecimalMin(value = "0.01", message = "Amount must be greater than zero")
        BigDecimal amount,

        PaymentStatus status) {
}
