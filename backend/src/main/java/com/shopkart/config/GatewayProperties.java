package com.shopkart.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Payment gateway settings sourced from environment variables.
 * Never expose secrets to clients or logs.
 */
@ConfigurationProperties(prefix = "shopkart.gateway")
public class GatewayProperties {

    private static final Logger log = LoggerFactory.getLogger(GatewayProperties.class);

    private String provider = "RAZORPAY";
    private String mode = "SANDBOX";
    private String razorpayKeyId = "";
    private String razorpayKeySecret = "";
    private String razorpayWebhookSecret = "";
    private String razorpayBaseUrl = "https://api.razorpay.com/v1";
    private String sandboxSigningKey = "shopkart-sandbox-hmac-key-only-for-test-simulation";

    @PostConstruct
    public void validateConfiguration() {
        if (isLiveModeRequested() && !isLiveGatewayConfigured()) {
            throw new IllegalStateException(
                    "Payment gateway mode is LIVE (PAYMENT_GATEWAY_MODE=LIVE), "
                            + "but RAZORPAY_KEY_ID and/or RAZORPAY_KEY_SECRET are missing. "
                            + "Refusing to silently fall back to SANDBOX_RAZORPAY.");
        }
        if (isLiveModeRequested() && (razorpayWebhookSecret == null || razorpayWebhookSecret.isBlank())) {
            log.warn("PAYMENT_GATEWAY_MODE=LIVE without RAZORPAY_WEBHOOK_SECRET; configure a dedicated webhook secret before enabling production webhooks.");
        }
    }

    public boolean isLiveModeRequested() {
        return mode != null && "LIVE".equalsIgnoreCase(mode.trim());
    }

    public boolean isLiveGatewayConfigured() {
        return razorpayKeyId != null
                && !razorpayKeyId.isBlank()
                && razorpayKeySecret != null
                && !razorpayKeySecret.isBlank();
    }

    public String getEffectiveSigningSecret() {
        if (isLiveGatewayConfigured()) {
            return razorpayKeySecret;
        }
        return sandboxSigningKey;
    }

    public String getEffectiveWebhookSecret() {
        if (razorpayWebhookSecret != null && !razorpayWebhookSecret.isBlank()) {
            return razorpayWebhookSecret;
        }
        return getEffectiveSigningSecret();
    }

    public String getProvider() {
        return provider;
    }

    public void setProvider(String provider) {
        this.provider = provider;
    }

    public String getMode() {
        return mode;
    }

    public void setMode(String mode) {
        this.mode = mode;
    }

    public String getRazorpayKeyId() {
        return razorpayKeyId;
    }

    public void setRazorpayKeyId(String razorpayKeyId) {
        this.razorpayKeyId = razorpayKeyId;
    }

    public String getRazorpayKeySecret() {
        return razorpayKeySecret;
    }

    public void setRazorpayKeySecret(String razorpayKeySecret) {
        this.razorpayKeySecret = razorpayKeySecret;
    }

    public String getRazorpayWebhookSecret() {
        return razorpayWebhookSecret;
    }

    public void setRazorpayWebhookSecret(String razorpayWebhookSecret) {
        this.razorpayWebhookSecret = razorpayWebhookSecret;
    }

    public String getRazorpayBaseUrl() {
        return razorpayBaseUrl;
    }

    public void setRazorpayBaseUrl(String razorpayBaseUrl) {
        this.razorpayBaseUrl = razorpayBaseUrl;
    }

    public String getSandboxSigningKey() {
        return sandboxSigningKey;
    }

    public void setSandboxSigningKey(String sandboxSigningKey) {
        this.sandboxSigningKey = sandboxSigningKey;
    }
}
