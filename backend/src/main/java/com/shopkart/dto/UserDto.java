package com.shopkart.dto;

import com.shopkart.entity.UserStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Public user/customer projection. Never exposes passwordHash or internal security fields.
 */
public record UserDto(
        Long id,
        String fullName,
        String email,
        String phone,
        String avatarUrl,
        String role,
        UserStatus status,
        long totalOrders,
        BigDecimal totalSpent,
        Instant createdAt,
        List<AddressDto> addresses) {
}
