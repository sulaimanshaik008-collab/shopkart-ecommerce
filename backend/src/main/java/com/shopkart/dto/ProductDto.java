package com.shopkart.dto;

import com.shopkart.entity.ProductSpecification;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record ProductDto(
        Long id,
        String sku,
        String name,
        String slug,
        Long categoryId,
        String categoryName,
        String brand,
        String shortDescription,
        String description,
        BigDecimal price,
        BigDecimal originalPrice,
        Integer discountPercent,
        double rating,
        long reviewCount,
        int stock,
        int lowStockThreshold,
        String stockStatus,
        List<String> images,
        List<ProductSpecification> specifications,
        boolean isFeatured,
        boolean isTrending,
        boolean isActive,
        Instant createdAt) {
}
