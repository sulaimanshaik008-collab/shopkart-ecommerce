package com.shopkart.service.gateway;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shopkart.config.GatewayProperties;
import com.shopkart.entity.Order;
import com.shopkart.entity.Payment;
import com.shopkart.entity.PaymentMethod;
import com.shopkart.exception.BadRequestException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Razorpay payment gateway provider with sandbox fallback when RAZORPAY_KEY_ID /
 * RAZORPAY_KEY_SECRET environment variables are not configured.
 */
@Component
public class RazorpayPaymentGatewayProvider implements PaymentGatewayProvider {

    private static final Logger log = LoggerFactory.getLogger(RazorpayPaymentGatewayProvider.class);
    private static final String HMAC_SHA256 = "HmacSHA256";

    private final GatewayProperties gatewayProperties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public RazorpayPaymentGatewayProvider(
            GatewayProperties gatewayProperties,
            ObjectMapper objectMapper) {
        this.gatewayProperties = gatewayProperties;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    @Override
    public String providerCode() {
        ensureNoUnsafeFallback();
        return gatewayProperties.isLiveGatewayConfigured() ? "RAZORPAY" : "SANDBOX_RAZORPAY";
    }

    @Override
    public boolean isLiveMode() {
        ensureNoUnsafeFallback();
        return gatewayProperties.isLiveGatewayConfigured();
    }

    private void ensureNoUnsafeFallback() {
        if (gatewayProperties.isLiveModeRequested() && !gatewayProperties.isLiveGatewayConfigured()) {
            throw new IllegalStateException(
                    "LIVE payment gateway mode requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET; sandbox fallback is disabled.");
        }
    }

    @Override
    public GatewayOrderCreation createOrder(Order order, PaymentMethod method) {
        long amountInPaise = order.getTotalAmount()
                .multiply(BigDecimal.valueOf(100))
                .longValueExact();

        if (!isLiveMode()) {
            String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 14);
            return new GatewayOrderCreation(
                    providerCode(),
                    "rzp_test_sandbox",
                    "order_sbx_" + suffix,
                    "sess_sbx_" + suffix,
                    amountInPaise,
                    true);
        }

        try {
            String requestJson = objectMapper.writeValueAsString(Map.of(
                    "amount", amountInPaise,
                    "currency", "INR",
                    "receipt", order.getOrderNumber(),
                    "notes", Map.of(
                            "orderId", String.valueOf(order.getId()),
                            "paymentMethod", method.name())));

            HttpRequest httpRequest = HttpRequest.newBuilder()
                    .uri(URI.create(gatewayProperties.getRazorpayBaseUrl() + "/orders"))
                    .header("Authorization", basicAuthHeader())
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(15))
                    .POST(HttpRequest.BodyPublishers.ofString(requestJson))
                    .build();

            HttpResponse<String> response = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("Razorpay order creation returned status {} for order {}",
                        response.statusCode(), order.getOrderNumber());
                throw new BadRequestException("Payment gateway rejected order creation");
            }

            JsonNode root = objectMapper.readTree(response.body());
            String gatewayOrderId = root.path("id").asText();
            if (gatewayOrderId == null || gatewayOrderId.isBlank()) {
                throw new BadRequestException("Payment gateway did not return an order identifier");
            }
            return new GatewayOrderCreation(
                    "RAZORPAY",
                    gatewayProperties.getRazorpayKeyId(),
                    gatewayOrderId,
                    "sess_rzp_" + gatewayOrderId,
                    amountInPaise,
                    false);
        } catch (BadRequestException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Failed to create Razorpay order for order {}: {}", order.getOrderNumber(), ex.getMessage());
            throw new BadRequestException("Unable to initialize payment gateway session");
        }
    }

    @Override
    public boolean verifyPaymentSignature(String gatewayOrderId, String gatewayPaymentId, String signature) {
        if (gatewayOrderId == null || gatewayPaymentId == null || signature == null || signature.isBlank()) {
            return false;
        }
        String payload = gatewayOrderId.trim() + "|" + gatewayPaymentId.trim();
        String expected = hmacSha256Hex(payload, gatewayProperties.getEffectiveSigningSecret());
        return constantTimeEquals(expected, signature.trim());
    }

    @Override
    public boolean verifyWebhookSignature(String rawPayload, String signatureHeader) {
        if (rawPayload == null || signatureHeader == null || signatureHeader.isBlank()) {
            return false;
        }
        String expected = hmacSha256Hex(rawPayload, gatewayProperties.getEffectiveWebhookSecret());
        return constantTimeEquals(expected, signatureHeader.trim());
    }

    @Override
    public String generateSandboxSignature(String gatewayOrderId, String gatewayPaymentId) {
        if (isLiveMode()) {
            throw new BadRequestException("Sandbox signature helper is unavailable when live gateway keys are active");
        }
        return hmacSha256Hex(gatewayOrderId + "|" + gatewayPaymentId, gatewayProperties.getEffectiveSigningSecret());
    }

    @Override
    public GatewayRefundResult initiateRefund(Payment payment, BigDecimal amount, String reason) {
        boolean isSandboxPayment = !isLiveMode()
                || payment.getGatewayPaymentId() == null
                || payment.getGatewayPaymentId().startsWith("pay_sbx_")
                || payment.getProvider().startsWith("SANDBOX")
                || payment.getProvider().startsWith("DEMO")
                || payment.getProvider().equals("OFFLINE_COD");

        if (isSandboxPayment) {
            String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
            return new GatewayRefundResult(
                    true,
                    isLiveMode() ? "SIMULATED_GATEWAY" : providerCode(),
                    "rfnd_sbx_" + suffix,
                    true,
                    null);
        }

        try {
            long amountInPaise = amount.multiply(BigDecimal.valueOf(100)).longValueExact();
            String requestJson = objectMapper.writeValueAsString(Map.of(
                    "amount", amountInPaise,
                    "notes", Map.of("reason", reason != null ? reason : "ShopKart refund")));

            HttpRequest httpRequest = HttpRequest.newBuilder()
                    .uri(URI.create(gatewayProperties.getRazorpayBaseUrl()
                            + "/payments/" + payment.getGatewayPaymentId() + "/refund"))
                    .header("Authorization", basicAuthHeader())
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(15))
                    .POST(HttpRequest.BodyPublishers.ofString(requestJson))
                    .build();

            HttpResponse<String> response = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("Razorpay refund returned HTTP {} for payment {}", response.statusCode(), payment.getId());
                return new GatewayRefundResult(
                        false, "RAZORPAY", null, false,
                        "Gateway refund rejected with status " + response.statusCode());
            }
            JsonNode root = objectMapper.readTree(response.body());
            return new GatewayRefundResult(
                    true, "RAZORPAY", root.path("id").asText("rfnd_rzp_unknown"), false, null);
        } catch (Exception ex) {
            log.warn("Razorpay refund call failed for payment {}: {}", payment.getId(), ex.getMessage());
            return new GatewayRefundResult(false, "RAZORPAY", null, false, ex.getMessage());
        }
    }

    private String basicAuthHeader() {
        String creds = gatewayProperties.getRazorpayKeyId() + ":" + gatewayProperties.getRazorpayKeySecret();
        return "Basic " + Base64.getEncoder().encodeToString(creds.getBytes(StandardCharsets.UTF_8));
    }

    private static String hmacSha256Hex(String data, String secret) {
        try {
            Mac mac = Mac.getInstance(HMAC_SHA256);
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), HMAC_SHA256));
            byte[] bytes = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(bytes.length * 2);
            for (byte b : bytes) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("HMAC calculation failed", ex);
        }
    }

    private static boolean constantTimeEquals(String a, String b) {
        return MessageDigest.isEqual(
                a.getBytes(StandardCharsets.UTF_8),
                b.getBytes(StandardCharsets.UTF_8));
    }
}
