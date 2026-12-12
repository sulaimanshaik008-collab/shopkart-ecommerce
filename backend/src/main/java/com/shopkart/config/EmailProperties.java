package com.shopkart.config;

import jakarta.annotation.PostConstruct;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Transactional email SMTP settings sourced from environment variables.
 */
@ConfigurationProperties(prefix = "shopkart.email")
public class EmailProperties {

    private boolean enabled = true;
    private boolean requireSmtp = false;
    private String host = "";
    private int port = 587;
    private String username = "";
    private String password = "";
    private String from = "no-reply@shopkart.local";
    private boolean starttls = true;
    private int timeoutMs = 5000;

    @PostConstruct
    public void validateConfiguration() {
        if (requireSmtp && !isSmtpConfigured()) {
            throw new IllegalStateException(
                    "Strict SMTP delivery is required (EMAIL_REQUIRE_SMTP=true), "
                            + "but SMTP_HOST is blank or EMAIL_ENABLED=false.");
        }
    }

    public boolean isSmtpConfigured() {
        return enabled && host != null && !host.isBlank();
    }

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public boolean isRequireSmtp() {
        return requireSmtp;
    }

    public void setRequireSmtp(boolean requireSmtp) {
        this.requireSmtp = requireSmtp;
    }

    public String getHost() {
        return host;
    }

    public void setHost(String host) {
        this.host = host;
    }

    public int getPort() {
        return port;
    }

    public void setPort(int port) {
        this.port = port;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getFrom() {
        return from;
    }

    public void setFrom(String from) {
        this.from = from;
    }

    public boolean isStarttls() {
        return starttls;
    }

    public void setStarttls(boolean starttls) {
        this.starttls = starttls;
    }

    public int getTimeoutMs() {
        return timeoutMs;
    }

    public void setTimeoutMs(int timeoutMs) {
        this.timeoutMs = timeoutMs;
    }
}
