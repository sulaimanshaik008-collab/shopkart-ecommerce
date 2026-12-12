package com.shopkart.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopkart.config.GatewayProperties;
import com.shopkart.entity.Order;
import com.shopkart.entity.Payment;
import com.shopkart.entity.PaymentMethod;
import com.shopkart.service.gateway.PaymentGatewayProvider.GatewayOrderCreation;
import com.shopkart.service.gateway.PaymentGatewayProvider.GatewayRefundResult;
import com.shopkart.service.gateway.RazorpayPaymentGatewayProvider;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class GatewayReadinessTest {

    @Test
    void liveModeWithoutCredentialsFailsClosedAndNeverFallsBackToSandbox() {
        GatewayProperties props = new GatewayProperties();
        props.setMode("LIVE");
        props.setRazorpayKeyId("");
        props.setRazorpayKeySecret("");

        IllegalStateException configEx = assertThrows(IllegalStateException.class, props::validateConfiguration);
        assertTrue(configEx.getMessage().contains("SANDBOX_RAZORPAY"));

        RazorpayPaymentGatewayProvider provider = new RazorpayPaymentGatewayProvider(props, new ObjectMapper());
        assertThrows(IllegalStateException.class, provider::providerCode);
        assertThrows(IllegalStateException.class, provider::isLiveMode);

        Order order = sampleOrder(new BigDecimal("1499.00"));
        assertThrows(IllegalStateException.class, () -> provider.createOrder(order, PaymentMethod.UPI));
    }

    @Test
    void liveModeWithConfiguredKeysPassesValidation() {
        GatewayProperties props = new GatewayProperties();
        props.setMode("LIVE");
        props.setRazorpayKeyId("rzp_test_dummy_key_id");
        props.setRazorpayKeySecret("dummy_key_secret_for_unit_test");
        props.setRazorpayWebhookSecret("dummy_webhook_secret_for_unit_test");

        props.validateConfiguration();

        RazorpayPaymentGatewayProvider provider = new RazorpayPaymentGatewayProvider(props, new ObjectMapper());
        assertEquals("RAZORPAY", provider.providerCode());
        assertTrue(provider.isLiveMode());
    }

    @Test
    void sandboxOrderPaiseConversionAndSignatureVerificationWorkSafely() {
        GatewayProperties props = new GatewayProperties();
        props.setMode("SANDBOX");
        RazorpayPaymentGatewayProvider provider = new RazorpayPaymentGatewayProvider(props, new ObjectMapper());

        assertEquals("SANDBOX_RAZORPAY", provider.providerCode());
        assertFalse(provider.isLiveMode());

        Order order = sampleOrder(new BigDecimal("1198.50"));
        GatewayOrderCreation created = provider.createOrder(order, PaymentMethod.CARD);
        assertEquals(119850L, created.amountInPaise());
        assertTrue(created.sandboxMode());
        assertEquals("rzp_test_sandbox", created.keyId());
        assertTrue(created.gatewayOrderId().startsWith("order_sbx_"));

        String sig = provider.generateSandboxSignature(created.gatewayOrderId(), "pay_sbx_12345");
        assertTrue(provider.verifyPaymentSignature(created.gatewayOrderId(), "pay_sbx_12345", sig));
        assertFalse(provider.verifyPaymentSignature(created.gatewayOrderId(), "pay_sbx_12345", "tampered_sig"));

        Payment payment = new Payment();
        payment.setProvider("SANDBOX_RAZORPAY");
        payment.setGatewayPaymentId("pay_sbx_12345");
        GatewayRefundResult refund = provider.initiateRefund(payment, order.getTotalAmount(), "Customer request");
        assertTrue(refund.success());
        assertTrue(refund.simulated());
        assertNotNull(refund.gatewayRefundId());
        assertTrue(refund.gatewayRefundId().startsWith("rfnd_sbx_"));
    }

    private static Order sampleOrder(BigDecimal total) {
        Order order = new Order();
        order.setId(42L);
        order.setOrderNumber("SK-2026-000042");
        order.setTotalAmount(total);
        return order;
    }
}
