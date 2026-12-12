package com.shopkart.service.email;

import com.shopkart.entity.EmailDeliveryStatus;
import java.time.Instant;

public record EmailDeliveryResult(
        EmailDeliveryStatus status,
        String provider,
        String errorMessage,
        Instant sentAt) {
}
