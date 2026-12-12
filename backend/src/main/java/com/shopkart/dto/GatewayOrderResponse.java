package com.shopkart.dto;

import com.shopkart.entity.PaymentStatus;
import java.math.BigDecimal;

public record GatewayOrderResponse(
        Long paymentId,
        Long orderId,
        String orderNumber,
        String provider,
        String keyId,
        String gatewayOrderId,
        String paymentSessionId,
        long amountInPaise,
        BigDecimal amount,
        String currency,
        boolean sandboxMode,
        PaymentStatus status) {
}
