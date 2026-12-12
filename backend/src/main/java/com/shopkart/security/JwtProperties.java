package com.shopkart.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * JWT signing and expiration properties bound from environment variables.
 */
@ConfigurationProperties(prefix = "shopkart.jwt")
public class JwtProperties {

    private String secret = "";
    private long expirationMs = 86_400_000L;

    public String getSecret() {
        return secret;
    }

    public void setSecret(String secret) {
        this.secret = secret;
    }

    public long getExpirationMs() {
        return expirationMs;
    }

    public void setExpirationMs(long expirationMs) {
        this.expirationMs = expirationMs;
    }
}
