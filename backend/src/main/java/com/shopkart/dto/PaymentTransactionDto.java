package com.shopkart.dto;

import com.shopkart.entity.PaymentTransactionType;
import java.math.BigDecimal;
import java.time.Instant;

public record PaymentTransactionDto(
        Long id,
        Long paymentId,
        Long orderId,
        PaymentTransactionType transactionType,
        String gatewayProvider,
        String gatewayOrderId,
        String gatewayPaymentId,
        String webhookEventId,
        BigDecimal amount,
        String currency,
        String status,
        boolean signatureVerified,
        boolean simulated,
        String details,
        Instant createdAt) {
}
