package com.shopkart.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Courier integration settings sourced from environment variables.
 * Defaults to MANUAL_ADMIN tracking mode until an external courier provider is configured.
 */
@ConfigurationProperties(prefix = "shopkart.courier")
public class CourierProperties {

    private String provider = "MANUAL_ADMIN";
    private String apiBaseUrl = "";
    private String apiKey = "";
    private String apiSecret = "";
    private String webhookSecret = "";

    public boolean isLiveConfigured() {
        return provider != null
                && !provider.isBlank()
                && !"MANUAL_ADMIN".equalsIgnoreCase(provider.trim())
                && apiKey != null
                && !apiKey.isBlank();
    }

    public String getProvider() {
        return provider;
    }

    public void setProvider(String provider) {
        this.provider = provider;
    }

    public String getApiBaseUrl() {
        return apiBaseUrl;
    }

    public void setApiBaseUrl(String apiBaseUrl) {
        this.apiBaseUrl = apiBaseUrl;
    }

    public String getApiKey() {
        return apiKey;
    }

    public void setApiKey(String apiKey) {
        this.apiKey = apiKey;
    }

    public String getApiSecret() {
        return apiSecret;
    }

    public void setApiSecret(String apiSecret) {
        this.apiSecret = apiSecret;
    }

    public String getWebhookSecret() {
        return webhookSecret;
    }

    public void setWebhookSecret(String webhookSecret) {
        this.webhookSecret = webhookSecret;
    }
}
