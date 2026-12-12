package com.shopkart.dto;

import com.shopkart.entity.RefundStatus;
import java.math.BigDecimal;
import java.time.Instant;

public record RefundDto(
        Long id,
        Long orderId,
        String orderNumber,
        Long paymentId,
        Long cancellationRequestId,
        BigDecimal amount,
        String currency,
        String provider,
        String gatewayRefundId,
        String refundReference,
        RefundStatus status,
        boolean simulated,
        String reason,
        Long initiatedBy,
        Instant processedAt,
        Instant createdAt) {
}
