package com.shopkart.dto;

import com.shopkart.entity.AddressType;

public record AddressDto(
        Long id,
        String recipientName,
        String phone,
        String street,
        String addressLine2,
        String city,
        String state,
        String postalCode,
        String country,
        AddressType addressType,
        boolean isDefault) {
}
