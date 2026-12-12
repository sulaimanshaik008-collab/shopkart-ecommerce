# ShopKart – External Integrations Readiness Guide

> **Safety Notice**: ShopKart enforces environment-variable secret injection across payments, transactional email, and courier abstractions. Never hardcode live keys, never commit `.env` files, and never activate production charges or customer emails without explicit configuration and verification.

---

## 1. Payment Gateway (`Module 7.1` – Razorpay-Compatible Architecture)

### Architecture
- **Abstraction**: `com.shopkart.service.gateway.PaymentGatewayProvider`
- **Implementation**: `com.shopkart.service.gateway.RazorpayPaymentGatewayProvider`
- **Configuration**: `com.shopkart.config.GatewayProperties` (`shopkart.gateway.*`)
- **Audit Ledger**: `payments` + `payment_transactions` (`gateway_order_id`, `gateway_payment_id`, `gateway_event_id` unique replay constraint, raw JSON/signature status)

### Fail-Closed Mode Enforcement
- **`application.yml` (Local Dev Default)**: `PAYMENT_GATEWAY_MODE` defaults to `SANDBOX`. When `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are omitted, `RazorpayPaymentGatewayProvider` generates `SANDBOX_RAZORPAY` sessions (`order_sbx_...`, `rzp_test_sandbox`) and simulates refunds (`rfnd_sbx_...`) with HMAC-SHA256 verification.
- **`application-prod.yml` (Production Default)**: `PAYMENT_GATEWAY_MODE` defaults to **`LIVE`**. `GatewayProperties.validateConfiguration()` (`@PostConstruct`) and `RazorpayPaymentGatewayProvider` **fail fast (`IllegalStateException`)** if `RAZORPAY_KEY_ID` or `RAZORPAY_KEY_SECRET` is blank—never silently downgrading production to `SANDBOX_RAZORPAY`.

### Environment Variables
| Variable | Purpose | Required in Prod (`LIVE`) |
| --- | --- | --- |
| `PAYMENT_GATEWAY_PROVIDER` | Gateway provider code (`RAZORPAY`) | Yes (`RAZORPAY`) |
| `PAYMENT_GATEWAY_MODE` | `SANDBOX` (dev) or `LIVE` (fail-closed) | Yes (`LIVE`) |
| `RAZORPAY_KEY_ID` | Razorpay Key ID (`rzp_test_...` for test mode, `rzp_live_...` for live) | **Yes** |
| `RAZORPAY_KEY_SECRET` | Razorpay Key Secret used for Basic Auth & `payment_signature` HMAC-SHA256 | **Yes** |
| `RAZORPAY_WEBHOOK_SECRET` | Dedicated Razorpay Webhook Secret (`X-Razorpay-Signature` verification) | Recommended (`WARN` if blank) |
| `SANDBOX_GATEWAY_SIGNING_KEY` | Local-only HMAC signing key for `SANDBOX_RAZORPAY` simulation | No (ignored when live keys set) |

### Razorpay Test-Mode Verification Procedure
1. Provision Razorpay **Test Mode** credentials (`rzp_test_...`) in a secure environment file (never committed to Git).
2. Set `PAYMENT_GATEWAY_MODE=LIVE` (or supply keys locally to enable Razorpay REST API calls against `https://api.razorpay.com/v1/orders`).
3. Verify paise conversion (`totalAmount * 100` in `INR`), `POST /api/v1/payments/gateway/order`, client signature verification (`POST /api/v1/payments/gateway/verify`), invalid signature rejection (`400`), and retry flow.
4. Configure Razorpay Test Webhook targeting `POST /api/v1/payments/webhook/razorpay` with events `payment.captured` and `payment.failed`, setting `RAZORPAY_WEBHOOK_SECRET`. Replay of duplicate `X-Razorpay-Event-Id` / `eventId` is ignored idempotently via `gateway_event_id`.
5. **Live Activation Prerequisites**: Complete Razorpay KYC, switch keys to `rzp_live_...`, set dedicated `RAZORPAY_WEBHOOK_SECRET`, enable HTTPS TLS on the API domain, and verify a ₹1 controlled transaction + refund in production maintenance.

---

## 2. Transactional Email (`Module 7.4` – SMTP Provider)

### Architecture
- **Abstraction**: `com.shopkart.service.email.EmailNotificationProvider`
- **Implementation**: `com.shopkart.service.email.SmtpEmailNotificationProvider` (STARTTLS on port `587` / implicit SSL on port `465`, MIME `multipart/alternative` plain text + HTML)
- **Templates**: `com.shopkart.service.email.EmailTemplateService` covering all **9** `EmailEventType` events (`REGISTRATION_WELCOME`, `ORDER_CONFIRMATION`, `PAYMENT_SUCCESS`, `PAYMENT_FAILURE`, `ORDER_CANCELLATION`, `REFUND_UPDATE`, `SHIPMENT_DISPATCHED`, `OUT_FOR_DELIVERY`, `ORDER_DELIVERED`) with `HtmlUtils.htmlEscape` XSS protection and `en-IN` INR (`₹`) formatting.
- **Deduplication & Audit**: `EmailNotificationService` enforces unique `event_key` deduplication in `email_notifications`, dispatches asynchronously (`@Async`), records `SKIPPED_UNCONFIGURED` when `SMTP_HOST` is blank or `EMAIL_ENABLED=false` (never falsely claiming `SENT`), and sanitizes error logs so credentials are never printed.

### Environment Variables
| Variable | Purpose | Default |
| --- | --- | --- |
| `EMAIL_ENABLED` | Master switch for outbound dispatch | `true` |
| `EMAIL_REQUIRE_SMTP` | When `true`, backend startup fails fast if `SMTP_HOST` is blank | `false` |
| `SMTP_HOST` | SMTP relay host (e.g., Mailtrap sandbox, SES, Postmark, SendGrid) | `""` (`SKIPPED_UNCONFIGURED`) |
| `SMTP_PORT` | SMTP port (`587` STARTTLS / `465` SSL) | `587` |
| `SMTP_USERNAME` | SMTP auth username | `""` |
| `SMTP_PASSWORD` | SMTP auth password / API key | `""` |
| `SMTP_FROM` | Verified sender address (`ShopKart <no-reply@domain>`) | `no-reply@shopkart.local` |
| `SMTP_STARTTLS` | Enable `STARTTLS` upgrade on non-465 ports | `true` |

### Safe Testing & Production Guidance
- Run isolated tests via sandbox SMTP (e.g., Mailtrap or MailHog) pointing only to disposable test accounts—never customer addresses from `shopkart_db`.
- For strict production verification where email delivery is mandatory, set `EMAIL_REQUIRE_SMTP=true` alongside verified SPF/DKIM/DMARC sender domain records.

---

## 3. Courier Tracking (`Module 7.3` – Extensible Manual-First Design)

### Current Active Mode
- `ShipmentService` uses `TrackingMode.MANUAL_ADMIN`, allowing administrators to create shipments, assign carrier names & tracking numbers, update shipment milestones (`PROCESSING` -> `PACKED` -> `SHIPPED` -> `IN_TRANSIT` -> `OUT_FOR_DELIVERY` -> `DELIVERED` / `DELIVERY_FAILED` / `RETURNED`), and maintain an immutable `shipment_status_history` audit trail without calling external courier APIs.

### Extensibility Readiness (`com.shopkart.service.courier`)
- **Interface**: `CourierProvider` (`providerCode()`, `trackingMode()`, `isLiveConfigured()`, `fetchLiveTracking(carrierName, trackingNumber)`)
- **Default Implementation**: `ManualAdminCourierProvider` (returns `Optional.empty()` rather than fabricating tracking data)
- **Configuration**: `CourierProperties` (`COURIER_PROVIDER=MANUAL_ADMIN`, `COURIER_API_BASE_URL`, `COURIER_API_KEY`, `COURIER_API_SECRET`, `COURIER_WEBHOOK_SECRET`)
- **Future Adapter Path**: Implement `CourierProvider` for Shiprocket, Delhivery, or BlueDart behind `@ConditionalOnProperty(name = "shopkart.courier.provider", havingValue = "...")` with HMAC webhook validation before enabling automated carrier polling.
