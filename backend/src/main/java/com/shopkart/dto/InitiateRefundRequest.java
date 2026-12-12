package com.shopkart.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record InitiateRefundRequest(
        Long paymentId,
        Long cancellationRequestId,

        @DecimalMin(value = "0.01", message = "Refund amount must be positive")
        BigDecimal amount,

        @Size(max = 500, message = "Refund reason must not exceed 500 characters")
        String reason) {
}
