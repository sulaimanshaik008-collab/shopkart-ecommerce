# Module 7.4 – Transactional Email Notifications

## Provider Architecture & Configuration
- **Interface**: `com.shopkart.service.email.EmailNotificationProvider`
- **Implementation**: `com.shopkart.service.email.SmtpEmailNotificationProvider` (STARTTLS / SSL SMTP client via Java 21 sockets)
- **Templates**: `EmailTemplateService` produces HTML and plain-text MIME bodies with HTML escaping.
- **Environment Variables**: `EMAIL_ENABLED`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_STARTTLS`.

## Supported Transactional Events (9)
1. `REGISTRATION_WELCOME`
2. `ORDER_CONFIRMATION`
3. `PAYMENT_SUCCESS`
4. `PAYMENT_FAILURE`
5. `ORDER_CANCELLATION`
6. `REFUND_UPDATE`
7. `SHIPMENT_DISPATCHED`
8. `OUT_FOR_DELIVERY`
9. `ORDER_DELIVERED`

## Reliability, Deduplication & Honesty
- Each notification carries a unique `event_key` (`UNIQUE (event_key)` in `email_notifications`) so repeated webhook deliveries or retries do not trigger duplicate emails.
- Business transactions persist safely in `PROPAGATION.REQUIRES_NEW` and dispatch asynchronously when `SMTP_HOST` is configured.
- When `SMTP_HOST` is blank or unset, notifications are saved with status `SKIPPED_UNCONFIGURED` (`provider = SMTP_UNCONFIGURED`), and the UI reports them as **RECORDED (SMTP UNSET)** without pretending an external email was sent.
