package com.shopkart.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record WishlistDto(
        Long wishlistId,
        Long userId,
        List<WishlistItemDto> items) {

    public record WishlistItemDto(
            Long id,
            Long productId,
            String productName,
            String sku,
            BigDecimal price,
            String imageUrl,
            int stock,
            Instant addedAt) {
    }
}
