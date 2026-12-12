# Module 7.1 – Payment Gateway Integration

## Architecture Overview
- **Interface**: `com.shopkart.service.gateway.PaymentGatewayProvider`
- **Implementation**: `com.shopkart.service.gateway.RazorpayPaymentGatewayProvider`
- **Configuration**: `GatewayProperties` (`PAYMENT_GATEWAY_PROVIDER`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`)

## Lifecycle & State Rules
- When `gatewayCheckout=true` on `POST /api/v1/orders` (for `CARD`/`UPI`/`NET_BANKING`), the order starts `PENDING` with `PaymentStatus.PENDING`.
- `POST /api/v1/payments/gateway/order` creates or resumes a gateway session and persists `gateway_order_id`, `payment_session_id`, and an immutable `ORDER_CREATED` row in `payment_transactions`.
- `POST /api/v1/payments/gateway/verify` verifies `HMAC-SHA256(gatewayOrderId + "|" + gatewayPaymentId, secret)` in constant time (`MessageDigest.isEqual`), validates INR currency and authoritative `order.totalAmount`, transitions `Payment -> CAPTURED` and `Order -> PROCESSING`, and logs `PAYMENT_CAPTURED`.
- `POST /api/v1/payments/gateway/fail` records failed attempts and enables `POST /api/v1/payments/gateway/retry` (superseding prior `PENDING` sessions cleanly).
- `POST /api/v1/payments/webhook/razorpay` validates `X-Razorpay-Signature`, deduplicates via unique `X-Razorpay-Event-Id`, and handles `payment.captured` and `payment.failed` idempotently.

## Security Guarantees
- Gateway secrets remain exclusively on the backend (`RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`).
- Live mode vs Sandbox mode: when keys are blank, `sandboxMode=true` (`SANDBOX_RAZORPAY`), and `/gateway/sandbox-complete` exercises the backend HMAC verification pipeline without exposing signing keys to the browser. If live credentials are configured, `/gateway/sandbox-complete` is rejected.
- No raw card numbers, PANs, expiry security codes, or CVVs are stored.
