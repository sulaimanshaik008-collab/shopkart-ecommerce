package com.shopkart.dto;

import com.shopkart.entity.ReviewStatus;
import java.time.Instant;

public record ReviewDto(
        Long id,
        Long productId,
        String productName,
        Long userId,
        String userName,
        int rating,
        String title,
        String comment,
        boolean isVerifiedPurchase,
        ReviewStatus status,
        String moderationReason,
        Instant moderatedAt,
        Instant createdAt,
        Instant updatedAt) {
}
