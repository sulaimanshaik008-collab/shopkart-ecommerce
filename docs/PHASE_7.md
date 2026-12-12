# ShopKart Phase 7 – Real E-commerce Features & Business Workflows

Phase 7 extends ShopKart with six production-structured e-commerce workflows across Spring Boot 3.4.5, React 19, and additive MySQL 8 schema migrations (`V007_1`–`V007_6`).

## Implemented Modules

| Module | Workflow | Key Capabilities | Live External Dependency State |
| --- | --- | --- | --- |
| **7.1** | Real Payment Gateway | Provider abstraction (`PaymentGatewayProvider`), Razorpay HMAC-SHA256 signature & webhook verification, gateway order session storage, idempotent capture/retry, replay-safe webhook event IDs, transaction audit trail | Sandbox test mode active when `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are unset (`simulated = true`) |
| **7.2** | Order Cancellation & Refunds | Customer cancellation requests with reason, duplicate pending guard, shipment dispatch guard, admin approve/reject workflow, atomic single inventory restoration, refund records | Refunds execute via `PaymentGatewayProvider`; clearly marked `simulated = true` without live Razorpay credentials |
| **7.3** | Shipment Tracking | `shipments` & `shipment_status_history`, manual carrier/tracking/ETA assignment, 8 lifecycle statuses, chronological customer timeline | Manual admin tracking (`trackingMode = MANUAL_ADMIN`); no live third-party courier API connected |
| **7.4** | Email Notifications | `EmailNotificationProvider` + SMTP client (`STARTTLS`/`SSL`), HTML & text templates for 9 events, async non-blocking delivery, unique `event_key` deduplication, status log table | Records `SKIPPED_UNCONFIGURED` when `SMTP_HOST` is blank rather than claiming delivery |
| **7.5** | Customer Address Management | Full CRUD (`/api/v1/addresses`), `HOME`/`WORK`/`OTHER` tags, `address_line2`, single-default enforcement, active-order deletion guard, historical order snapshot preservation | Fully backed by JPA & MySQL/H2 schema |
| **7.6** | Review Moderation | `PENDING` / `APPROVED` / `REJECTED` workflow, customer review create/edit/delete, public catalog filtered to `APPROVED`, admin moderation queue (`AdminReviewsPage`) | Fully backed by JPA & MySQL/H2 schema; additive migration defaults existing reviews to `APPROVED` |

## Safety & Compatibility Notes
- Additive migrations under [`database/migrations/`](../database/migrations/) were generated without modifying or dropping live `shopkart_db` tables.
- All automated backend tests run exclusively against isolated in-memory H2 (`MODE=MySQL`, `ddl-auto=create-drop`).
- Raw card numbers and CVVs are never accepted, stored, or logged.
