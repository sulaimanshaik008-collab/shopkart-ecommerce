package com.shopkart.dto;

import java.time.Instant;

public record CategoryDto(
        Long id,
        String name,
        String slug,
        String description,
        String imageUrl,
        long productCount,
        boolean isActive,
        Instant createdAt) {
}
