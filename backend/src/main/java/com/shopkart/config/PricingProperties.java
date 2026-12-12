package com.shopkart.config;

import java.math.BigDecimal;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configurable Indian Rupee (INR) pricing rules for cart and order totals.
 */
@ConfigurationProperties(prefix = "shopkart.pricing")
public class PricingProperties {

    private String currency = "INR";
    private BigDecimal freeShippingThreshold = new BigDecimal("999.00");
    private BigDecimal standardShippingFee = new BigDecimal("99.00");
    private BigDecimal gstRate = new BigDecimal("0.18");

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public BigDecimal getFreeShippingThreshold() {
        return freeShippingThreshold;
    }

    public void setFreeShippingThreshold(BigDecimal freeShippingThreshold) {
        this.freeShippingThreshold = freeShippingThreshold;
    }

    public BigDecimal getStandardShippingFee() {
        return standardShippingFee;
    }

    public void setStandardShippingFee(BigDecimal standardShippingFee) {
        this.standardShippingFee = standardShippingFee;
    }

    public BigDecimal getGstRate() {
        return gstRate;
    }

    public void setGstRate(BigDecimal gstRate) {
        this.gstRate = gstRate;
    }
}
