package com.shopkart.dto;

import java.math.BigDecimal;
import java.util.List;

public record CartDto(
        Long cartId,
        Long userId,
        String currency,
        List<CartItemDto> items,
        int itemCount,
        BigDecimal subtotal,
        BigDecimal shippingFee,
        BigDecimal taxAmount,
        BigDecimal total,
        BigDecimal freeShippingRemaining) {
}
