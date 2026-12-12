package com.shopkart.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.shopkart.config.PricingProperties;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class PricingCalculatorTest {

    private final PricingCalculator calculator = new PricingCalculator(new PricingProperties());

    @Test
    void calculatesFreeShippingAndGstAboveThreshold() {
        PricingCalculator.PricingBreakdown breakdown = calculator.calculate(new BigDecimal("1500.00"));

        assertThat(breakdown.currency()).isEqualTo("INR");
        assertThat(breakdown.subtotal()).isEqualByComparingTo("1500.00");
        assertThat(breakdown.shippingFee()).isEqualByComparingTo("0.00");
        assertThat(breakdown.taxAmount()).isEqualByComparingTo("270.00");
        assertThat(breakdown.total()).isEqualByComparingTo("1770.00");
        assertThat(breakdown.freeShippingRemaining()).isEqualByComparingTo("0.00");
    }

    @Test
    void calculatesStandardShippingBelowThreshold() {
        PricingCalculator.PricingBreakdown breakdown = calculator.calculate(new BigDecimal("500.00"));

        assertThat(breakdown.subtotal()).isEqualByComparingTo("500.00");
        assertThat(breakdown.shippingFee()).isEqualByComparingTo("99.00");
        assertThat(breakdown.taxAmount()).isEqualByComparingTo("90.00");
        assertThat(breakdown.total()).isEqualByComparingTo("689.00");
        assertThat(breakdown.freeShippingRemaining()).isEqualByComparingTo("499.00");
    }

    @Test
    void calculatesZeroShippingForEmptyCart() {
        PricingCalculator.PricingBreakdown breakdown = calculator.calculate(BigDecimal.ZERO);

        assertThat(breakdown.subtotal()).isEqualByComparingTo("0.00");
        assertThat(breakdown.shippingFee()).isEqualByComparingTo("0.00");
        assertThat(breakdown.taxAmount()).isEqualByComparingTo("0.00");
        assertThat(breakdown.total()).isEqualByComparingTo("0.00");
        assertThat(breakdown.freeShippingRemaining()).isEqualByComparingTo("999.00");
    }
}
