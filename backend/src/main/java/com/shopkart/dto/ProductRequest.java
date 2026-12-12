package com.shopkart.dto;

import com.shopkart.entity.ProductSpecification;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

public record ProductRequest(
        @NotNull(message = "Category ID is required")
        Long categoryId,

        @NotBlank(message = "SKU is required")
        @Size(max = 64, message = "SKU must not exceed 64 characters")
        String sku,

        @NotBlank(message = "Product name is required")
        @Size(max = 200, message = "Product name must not exceed 200 characters")
        String name,

        @Size(max = 220, message = "Slug must not exceed 220 characters")
        String slug,

        @NotBlank(message = "Brand is required")
        @Size(max = 100, message = "Brand must not exceed 100 characters")
        String brand,

        @NotBlank(message = "Short description is required")
        @Size(max = 500, message = "Short description must not exceed 500 characters")
        String shortDescription,

        @NotBlank(message = "Description is required")
        String description,

        @NotNull(message = "Price is required")
        @DecimalMin(value = "0.01", message = "Price must be greater than zero")
        BigDecimal price,

        @DecimalMin(value = "0.01", message = "Original price must be greater than zero")
        BigDecimal originalPrice,

        @Min(value = 0, message = "Initial stock cannot be negative")
        Integer stock,

        @Min(value = 0, message = "Low stock threshold cannot be negative")
        Integer lowStockThreshold,

        List<String> images,
        List<ProductSpecification> specifications,
        Boolean isFeatured,
        Boolean isTrending,
        Boolean isActive) {
}
