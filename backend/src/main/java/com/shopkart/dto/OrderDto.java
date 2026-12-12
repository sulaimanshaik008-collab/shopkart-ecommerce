package com.shopkart.dto;

import com.shopkart.entity.OrderStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record OrderDto(
        Long id,
        String orderNumber,
        Long customerId,
        String customerName,
        String customerEmail,
        ShippingAddressDto shippingAddress,
        List<OrderItemDto> items,
        List<PaymentDto> payments,
        BigDecimal subtotal,
        BigDecimal shippingFee,
        BigDecimal taxAmount,
        BigDecimal totalAmount,
        OrderStatus status,
        String estimatedDelivery,
        Instant createdAt,
        Instant updatedAt) {

    public record ShippingAddressDto(
            Long addressId,
            String recipientName,
            String phone,
            String street,
            String city,
            String state,
            String postalCode,
            String country) {
    }

    public record OrderItemDto(
            Long id,
            Long productId,
            String productName,
            String sku,
            String productImageUrl,
            BigDecimal unitPrice,
            int quantity,
            BigDecimal lineTotal) {
    }
}
