package com.shopkart.dto;

import com.shopkart.entity.EmailDeliveryStatus;
import com.shopkart.entity.EmailEventType;
import java.time.Instant;

public record EmailNotificationDto(
        Long id,
        EmailEventType eventType,
        String recipientEmail,
        String subject,
        EmailDeliveryStatus deliveryStatus,
        String provider,
        String referenceType,
        Long referenceId,
        String errorMessage,
        Instant sentAt,
        Instant createdAt) {
}
