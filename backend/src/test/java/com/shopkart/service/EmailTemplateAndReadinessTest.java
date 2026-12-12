package com.shopkart.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.shopkart.config.EmailProperties;
import com.shopkart.entity.EmailDeliveryStatus;
import com.shopkart.entity.EmailEventType;
import com.shopkart.entity.Order;
import com.shopkart.entity.OrderStatus;
import com.shopkart.entity.Payment;
import com.shopkart.entity.RefundRecord;
import com.shopkart.entity.RefundStatus;
import com.shopkart.entity.Shipment;
import com.shopkart.entity.ShipmentStatus;
import com.shopkart.entity.User;
import com.shopkart.service.email.EmailDeliveryResult;
import com.shopkart.service.email.EmailMessage;
import com.shopkart.service.email.EmailTemplateService;
import com.shopkart.service.email.EmailTemplateService.TemplateContent;
import com.shopkart.service.email.SmtpEmailNotificationProvider;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class EmailTemplateAndReadinessTest {

    private final EmailTemplateService templateService = new EmailTemplateService();

    @Test
    void strictSmtpModeFailsWhenHostMissing() {
        EmailProperties props = new EmailProperties();
        props.setRequireSmtp(true);
        props.setHost("");

        assertThrows(IllegalStateException.class, props::validateConfiguration);
    }

    @Test
    void unconfiguredSmtpNeverClaimsDelivery() {
        EmailProperties props = new EmailProperties();
        props.setEnabled(true);
        props.setHost("");
        SmtpEmailNotificationProvider provider = new SmtpEmailNotificationProvider(props);

        EmailDeliveryResult result = provider.send(new EmailMessage(
                1L, "customer@example.com", EmailEventType.ORDER_CONFIRMATION,
                "TEST_KEY", "ORDER", 1L, "Order Confirmed", "Text", "<p>HTML</p>"));

        assertEquals(EmailDeliveryStatus.SKIPPED_UNCONFIGURED, result.status());
        assertEquals("SMTP_UNCONFIGURED", result.provider());
        assertNull(result.sentAt());
    }

    @Test
    void allNineNotificationTemplatesRenderHtmlTextInrAndEscapeUserInput() {
        User user = new User();
        user.setFullName("<script>alert(1)</script>Aarav");
        user.setEmail("aarav@example.com");

        Order order = new Order();
        order.setUser(user);
        order.setOrderNumber("SK-2026-9001");
        order.setTotalAmount(new BigDecimal("1299.00"));
        order.setStatus(OrderStatus.PROCESSING);

        Payment payment = new Payment();
        payment.setAmount(new BigDecimal("1299.00"));
        payment.setProvider("SANDBOX_RAZORPAY");
        payment.setGatewayPaymentId("pay_sbx_unit");

        RefundRecord refund = new RefundRecord();
        refund.setAmount(new BigDecimal("1299.00"));
        refund.setStatus(RefundStatus.PROCESSED);
        refund.setRefundReference("rfnd_sbx_unit");
        refund.setSimulated(true);

        Shipment shipment = new Shipment();
        shipment.setCarrierName("Delhivery");
        shipment.setTrackingNumber("TRK123456");
        shipment.setStatus(ShipmentStatus.SHIPPED);
        shipment.setEstimatedDeliveryDate(LocalDate.of(2026, 12, 20));

        List<TemplateContent> allNine = List.of(
                templateService.registrationWelcome(user),
                templateService.orderConfirmation(order),
                templateService.paymentSuccess(order, payment),
                templateService.paymentFailure(order, payment, "Timeout"),
                templateService.orderCancellation(order, "Changed mind"),
                templateService.refundUpdate(order, refund),
                templateService.shipmentStatusUpdate(order, shipment, "Shipment Dispatched"),
                templateService.shipmentStatusUpdate(order, shipment, "Out for Delivery"),
                templateService.shipmentStatusUpdate(order, shipment, "Order Delivered"));

        assertEquals(9, allNine.size());
        for (TemplateContent tc : allNine) {
            assertFalse(tc.subject().isBlank());
            assertFalse(tc.textBody().isBlank());
            assertTrue(tc.htmlBody().startsWith("<!DOCTYPE html>"));
            assertFalse(tc.htmlBody().contains("<script>"));
            assertTrue(tc.htmlBody().contains("&lt;script&gt;alert(1)&lt;/script&gt;"));
        }

        assertTrue(allNine.get(1).textBody().contains("1,299") || allNine.get(1).textBody().contains("₹"));
    }
}
