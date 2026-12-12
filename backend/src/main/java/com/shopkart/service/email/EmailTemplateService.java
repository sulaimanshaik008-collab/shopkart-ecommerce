package com.shopkart.service.email;

import com.shopkart.entity.Order;
import com.shopkart.entity.Payment;
import com.shopkart.entity.RefundRecord;
import com.shopkart.entity.Shipment;
import com.shopkart.entity.User;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.Locale;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

@Component
public class EmailTemplateService {

    private static final Locale IN_LOCALE = Locale.forLanguageTag("en-IN");

    public String formatInr(BigDecimal amount) {
        NumberFormat fmt = NumberFormat.getCurrencyInstance(IN_LOCALE);
        return fmt.format(amount != null ? amount : BigDecimal.ZERO);
    }

    public TemplateContent registrationWelcome(User user) {
        String name = safe(user.getFullName());
        String subject = "Welcome to ShopKart, " + user.getFullName() + "!";
        String text = "Hi " + user.getFullName() + ",\n\n"
                + "Welcome to ShopKart! Your customer account is ready.\n"
                + "You can browse our catalog, save addresses, track orders, and review products.\n\n"
                + "Thanks,\nShopKart Team";
        String html = wrapHtml("Welcome to ShopKart",
                "<p>Hi <strong>" + name + "</strong>,</p>"
                        + "<p>Welcome to ShopKart! Your account is now active.</p>"
                        + "<p>Save delivery addresses, track orders, and manage your shopping experience in one place.</p>");
        return new TemplateContent(subject, text, html);
    }

    public TemplateContent orderConfirmation(Order order) {
        String subject = "Order Confirmed: " + order.getOrderNumber();
        String total = formatInr(order.getTotalAmount());
        String text = "Hi " + order.getUser().getFullName() + ",\n\n"
                + "Thank you for your order " + order.getOrderNumber() + ".\n"
                + "Total: " + total + "\n"
                + "Status: " + order.getStatus() + "\n"
                + "Delivery Estimate: " + (order.getEstimatedDelivery() != null ? order.getEstimatedDelivery() : "3-5 business days") + "\n";
        String html = wrapHtml("Order Confirmed — " + safe(order.getOrderNumber()),
                "<p>Hi <strong>" + safe(order.getUser().getFullName()) + "</strong>,</p>"
                        + "<p>We received your order <strong>" + safe(order.getOrderNumber()) + "</strong>.</p>"
                        + "<p><strong>Order Total:</strong> " + safe(total) + "<br/>"
                        + "<strong>Status:</strong> " + safe(order.getStatus().name()) + "</p>");
        return new TemplateContent(subject, text, html);
    }

    public TemplateContent paymentSuccess(Order order, Payment payment) {
        String subject = "Payment Received for Order " + order.getOrderNumber();
        String amount = formatInr(payment.getAmount());
        String ref = payment.getGatewayPaymentId() != null ? payment.getGatewayPaymentId() : payment.getProviderReference();
        String text = "Hi " + order.getUser().getFullName() + ",\n\n"
                + "Payment of " + amount + " for order " + order.getOrderNumber() + " was verified.\n"
                + "Reference: " + (ref != null ? ref : "N/A") + "\n"
                + "Provider: " + payment.getProvider() + "\n";
        String html = wrapHtml("Payment Verified — " + safe(order.getOrderNumber()),
                "<p>Hi <strong>" + safe(order.getUser().getFullName()) + "</strong>,</p>"
                        + "<p>Your payment of <strong>" + safe(amount) + "</strong> for order <strong>"
                        + safe(order.getOrderNumber()) + "</strong> has been verified.</p>"
                        + "<p><strong>Reference:</strong> " + safe(ref != null ? ref : "N/A") + "</p>");
        return new TemplateContent(subject, text, html);
    }

    public TemplateContent paymentFailure(Order order, Payment payment, String reason) {
        String subject = "Payment Failed for Order " + order.getOrderNumber();
        String amount = formatInr(payment.getAmount());
        String text = "Hi " + order.getUser().getFullName() + ",\n\n"
                + "Your payment of " + amount + " for order " + order.getOrderNumber() + " did not complete.\n"
                + "Reason: " + (reason != null ? reason : "Verification failed") + "\n"
                + "You can retry payment from your ShopKart Orders page.\n";
        String html = wrapHtml("Payment Unsuccessful — " + safe(order.getOrderNumber()),
                "<p>Hi <strong>" + safe(order.getUser().getFullName()) + "</strong>,</p>"
                        + "<p>Your payment of <strong>" + safe(amount) + "</strong> for order <strong>"
                        + safe(order.getOrderNumber()) + "</strong> could not be processed.</p>"
                        + "<p><strong>Reason:</strong> " + safe(reason != null ? reason : "Payment cancelled or failed") + "</p>"
                        + "<p>Please visit your account orders page to retry payment.</p>");
        return new TemplateContent(subject, text, html);
    }

    public TemplateContent orderCancellation(Order order, String reason) {
        String subject = "Order Cancelled: " + order.getOrderNumber();
        String text = "Hi " + order.getUser().getFullName() + ",\n\n"
                + "Order " + order.getOrderNumber() + " has been cancelled.\n"
                + "Reason: " + (reason != null ? reason : "Cancelled per request") + "\n";
        String html = wrapHtml("Order Cancelled — " + safe(order.getOrderNumber()),
                "<p>Hi <strong>" + safe(order.getUser().getFullName()) + "</strong>,</p>"
                        + "<p>Your order <strong>" + safe(order.getOrderNumber()) + "</strong> has been cancelled.</p>"
                        + "<p><strong>Note:</strong> " + safe(reason != null ? reason : "Cancelled") + "</p>");
        return new TemplateContent(subject, text, html);
    }

    public TemplateContent refundUpdate(Order order, RefundRecord refund) {
        String subject = "Refund " + refund.getStatus() + " for Order " + order.getOrderNumber();
        String amount = formatInr(refund.getAmount());
        String modeNote = refund.isSimulated() ? " (Sandbox/Simulated Mode)" : "";
        String text = "Hi " + order.getUser().getFullName() + ",\n\n"
                + "Refund reference " + refund.getRefundReference() + " for order " + order.getOrderNumber()
                + " is now " + refund.getStatus() + modeNote + ".\n"
                + "Amount: " + amount + "\n";
        String html = wrapHtml("Refund Update — " + safe(order.getOrderNumber()),
                "<p>Hi <strong>" + safe(order.getUser().getFullName()) + "</strong>,</p>"
                        + "<p>Your refund for order <strong>" + safe(order.getOrderNumber()) + "</strong> is <strong>"
                        + safe(refund.getStatus().name() + modeNote) + "</strong>.</p>"
                        + "<p><strong>Amount:</strong> " + safe(amount) + "<br/>"
                        + "<strong>Reference:</strong> " + safe(refund.getRefundReference()) + "</p>");
        return new TemplateContent(subject, text, html);
    }

    public TemplateContent shipmentStatusUpdate(Order order, Shipment shipment, String headline) {
        String subject = headline + ": Order " + order.getOrderNumber();
        String eta = shipment.getEstimatedDeliveryDate() != null
                ? shipment.getEstimatedDeliveryDate().toString()
                : "To be updated";
        String text = "Hi " + order.getUser().getFullName() + ",\n\n"
                + headline + " for order " + order.getOrderNumber() + ".\n"
                + "Carrier: " + shipment.getCarrierName() + "\n"
                + "Tracking Number: " + shipment.getTrackingNumber() + "\n"
                + "Current Status: " + shipment.getStatus() + "\n"
                + "Estimated Delivery: " + eta + "\n";
        String html = wrapHtml(safe(headline) + " — " + safe(order.getOrderNumber()),
                "<p>Hi <strong>" + safe(order.getUser().getFullName()) + "</strong>,</p>"
                        + "<p><strong>Carrier:</strong> " + safe(shipment.getCarrierName()) + "<br/>"
                        + "<strong>Tracking Number:</strong> " + safe(shipment.getTrackingNumber()) + "<br/>"
                        + "<strong>Status:</strong> " + safe(shipment.getStatus().name()) + "<br/>"
                        + "<strong>Estimated Delivery:</strong> " + safe(eta) + "</p>");
        return new TemplateContent(subject, text, html);
    }

    private String wrapHtml(String heading, String bodyHtml) {
        return "<!DOCTYPE html><html><body style=\"font-family:Inter,Arial,sans-serif;color:#111827;background:#F9FAFB;padding:24px;\">"
                + "<div style=\"max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:12px;padding:24px;\">"
                + "<h2 style=\"color:#4F46E5;margin-top:0;\">" + heading + "</h2>"
                + bodyHtml
                + "<hr style=\"border:none;border-top:1px solid #E5E7EB;margin:20px 0;\"/>"
                + "<p style=\"font-size:12px;color:#6B7280;\">ShopKart Automated Transactional Notice</p>"
                + "</div></body></html>";
    }

    private String safe(String value) {
        return HtmlUtils.htmlEscape(value != null ? value : "");
    }

    public record TemplateContent(String subject, String textBody, String htmlBody) {
    }
}
