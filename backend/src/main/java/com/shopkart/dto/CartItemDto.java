package com.shopkart.dto;

import java.math.BigDecimal;
import java.util.List;

public record CartItemDto(
        Long id,
        Long productId,
        String productName,
        String sku,
        String imageUrl,
        BigDecimal unitPrice,
        int quantity,
        BigDecimal lineTotal,
        int availableStock) {
}
