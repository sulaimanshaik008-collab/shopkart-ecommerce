package com.shopkart.dto;

import com.shopkart.entity.PaymentMethod;
import com.shopkart.entity.PaymentStatus;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * Payment projection. Never stores or exposes raw card numbers, CVV, or secrets.
 */
public record PaymentDto(
        Long id,
        Long orderId,
        PaymentMethod paymentMethod,
        String provider,
        String providerReference,
        String gatewayOrderId,
        String gatewayPaymentId,
        String paymentSessionId,
        BigDecimal amount,
        String currency,
        PaymentStatus status,
        String failureReason,
        boolean simulated,
        Instant paidAt,
        Instant createdAt) {
}
