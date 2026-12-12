package com.shopkart.service;

import com.shopkart.config.PricingProperties;
import java.math.BigDecimal;
import java.math.RoundingMode;
import org.springframework.stereotype.Component;

/**
 * Centralizes server-side INR cart and order pricing rules.
 * - Free shipping for subtotals >= INR 999.00 (configurable)
 * - Standard shipping INR 99.00 below threshold (0.00 for empty carts)
 * - GST 18% calculated on subtotal with HALF_UP rounding
 */
@Component
public class PricingCalculator {

    private final PricingProperties props;

    public PricingCalculator(PricingProperties props) {
        this.props = props;
    }

    public PricingBreakdown calculate(BigDecimal subtotal) {
        BigDecimal safeSubtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
        BigDecimal shippingFee;
        if (safeSubtotal.compareTo(BigDecimal.ZERO) <= 0
                || safeSubtotal.compareTo(props.getFreeShippingThreshold()) >= 0) {
            shippingFee = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        } else {
            shippingFee = props.getStandardShippingFee().setScale(2, RoundingMode.HALF_UP);
        }

        BigDecimal taxAmount = safeSubtotal
                .multiply(props.getGstRate())
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal total = safeSubtotal.add(shippingFee).add(taxAmount).setScale(2, RoundingMode.HALF_UP);

        BigDecimal remaining = props.getFreeShippingThreshold()
                .subtract(safeSubtotal)
                .max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);

        return new PricingBreakdown(
                props.getCurrency(),
                safeSubtotal,
                shippingFee,
                taxAmount,
                total,
                remaining);
    }

    public record PricingBreakdown(
            String currency,
            BigDecimal subtotal,
            BigDecimal shippingFee,
            BigDecimal taxAmount,
            BigDecimal total,
            BigDecimal freeShippingRemaining) {
    }
}
