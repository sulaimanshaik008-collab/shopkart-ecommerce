package com.shopkart.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ModerationDecisionRequest(
        @NotBlank(message = "Moderation reason is required")
        @Size(min = 3, max = 500, message = "Reason must be between 3 and 500 characters")
        String reason) {
}
