# Module 7.2 – Order Cancellation & Refunds

## Customer Flow
- Customers can submit cancellation requests via `POST /api/v1/orders/{orderId}/cancellations` when an order is `PENDING` or `PROCESSING` and has not entered a shipped/delivered shipment stage.
- Duplicate `PENDING` cancellation requests return `409 Conflict`.
- Customers view request status (`PENDING`, `APPROVED`, `REJECTED`), admin notes, and refund records via `GET /api/v1/orders/{orderId}/cancellations` and `GET /api/v1/orders/{orderId}/refunds`.

## Admin Flow
- **Queue**: `GET /api/v1/admin/cancellations` (paginated, filterable by status).
- **Approve**: `POST /api/v1/admin/cancellations/{id}/approve` marks request `APPROVED`, transitions order to `CANCELLED`, restores inventory quantities via `OrderService.restoreInventoryOnce(...)` (pessimistic lock + single `stock_movements` guard), and dispatches an `ORDER_CANCELLATION` notification.
- **Reject**: `POST /api/v1/admin/cancellations/{id}/reject` requires a non-blank `adminNote`.
- **Refund**: `POST /api/v1/admin/orders/{orderId}/refund` verifies captured/authorized payment eligibility, prevents duplicate refunds (`409 Conflict`), invokes `PaymentGatewayProvider.initiateRefund(...)`, marks `Payment` & `Order` as `REFUNDED`, writes `refunds` + `payment_transactions` records, and dispatches `REFUND_UPDATE`.

## Simulation Honesty
When live gateway credentials are unavailable or payment originated in sandbox/demo mode, `refunds.simulated = TRUE` and the UI explicitly marks the refund as `(Sandbox/Simulated)`.
