package com.shopkart.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Rate limiting settings protecting authentication endpoints from brute-force bursts.
 */
@ConfigurationProperties(prefix = "shopkart.rate-limit.auth")
public class RateLimitProperties {

    private boolean enabled = true;
    private int maxRequests = 20;
    private int windowSeconds = 60;

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public int getMaxRequests() {
        return maxRequests;
    }

    public void setMaxRequests(int maxRequests) {
        this.maxRequests = maxRequests;
    }

    public int getWindowSeconds() {
        return windowSeconds;
    }

    public void setWindowSeconds(int windowSeconds) {
        this.windowSeconds = windowSeconds;
    }
}
