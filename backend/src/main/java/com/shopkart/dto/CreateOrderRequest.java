package com.shopkart.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CreateOrderRequest(
        Long userId,

        Long shippingAddressId,

        @Valid
        @NotNull(message = "Shipping address is required")
        ShippingAddressRequest shippingAddress,

        @NotBlank(message = "Payment method is required")
        String paymentMethod,

        @Valid
        List<OrderLineRequest> items,

        Boolean useCartItems,

        Boolean gatewayCheckout) {

    public CreateOrderRequest(
            Long userId,
            Long shippingAddressId,
            ShippingAddressRequest shippingAddress,
            String paymentMethod,
            List<OrderLineRequest> items,
            Boolean useCartItems) {
        this(userId, shippingAddressId, shippingAddress, paymentMethod, items, useCartItems, Boolean.FALSE);
    }

    public record ShippingAddressRequest(
            @NotBlank(message = "Recipient name is required")
            @Size(max = 120)
            String recipientName,

            @NotBlank(message = "Phone is required")
            @Size(max = 30)
            String phone,

            @NotBlank(message = "Street address is required")
            @Size(max = 255)
            String street,

            @NotBlank(message = "City is required")
            @Size(max = 100)
            String city,

            @NotBlank(message = "State is required")
            @Size(max = 100)
            String state,

            @NotBlank(message = "Postal code is required")
            @Size(max = 20)
            String postalCode,

            @NotBlank(message = "Country is required")
            @Size(max = 100)
            String country) {
    }

    public record OrderLineRequest(
            @NotNull(message = "Product ID is required")
            Long productId,

            @Min(value = 1, message = "Quantity must be at least 1")
            int quantity) {
    }
}
