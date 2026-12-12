package com.shopkart.service.email;

import com.shopkart.entity.EmailEventType;

public record EmailMessage(
        Long userId,
        String recipientEmail,
        EmailEventType eventType,
        String eventKey,
        String referenceType,
        Long referenceId,
        String subject,
        String textBody,
        String htmlBody) {
}
