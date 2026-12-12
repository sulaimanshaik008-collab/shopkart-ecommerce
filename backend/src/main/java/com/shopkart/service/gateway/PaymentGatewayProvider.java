package com.shopkart.service.gateway;

import com.shopkart.entity.Order;
import com.shopkart.entity.Payment;
import com.shopkart.entity.PaymentMethod;
import java.math.BigDecimal;

public interface PaymentGatewayProvider {

    String providerCode();

    boolean isLiveMode();

    GatewayOrderCreation createOrder(Order order, PaymentMethod method);

    boolean verifyPaymentSignature(String gatewayOrderId, String gatewayPaymentId, String signature);

    boolean verifyWebhookSignature(String rawPayload, String signatureHeader);

    String generateSandboxSignature(String gatewayOrderId, String gatewayPaymentId);

    GatewayRefundResult initiateRefund(Payment payment, BigDecimal amount, String reason);

    record GatewayOrderCreation(
            String provider,
            String keyId,
            String gatewayOrderId,
            String paymentSessionId,
            long amountInPaise,
            boolean sandboxMode) {
    }

    record GatewayRefundResult(
            boolean success,
            String provider,
            String gatewayRefundId,
            boolean simulated,
            String failureReason) {
    }
}
