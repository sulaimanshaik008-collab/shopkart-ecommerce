package com.shopkart.dto;

import jakarta.validation.constraints.Size;

public record AdminReviewCancellationRequest(
        @Size(max = 500, message = "Note must not exceed 500 characters")
        String adminNote) {
}
