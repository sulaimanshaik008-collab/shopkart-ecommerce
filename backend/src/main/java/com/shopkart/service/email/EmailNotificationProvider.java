package com.shopkart.service.email;

public interface EmailNotificationProvider {

    EmailDeliveryResult send(EmailMessage message);
}
