# Module 7.3 – Shipment Tracking

## Design & Data Model
- `shipments` stores one tracking record per order (`UNIQUE (order_id)`), including `carrier_name`, `tracking_number`, `tracking_mode`, `status`, `shipped_at`, `estimated_delivery_date`, and `delivered_at`.
- `shipment_status_history` stores an immutable chronological audit trail of status transitions, locations, notes, and acting admin user.
- Supported statuses: `PROCESSING`, `PACKED`, `SHIPPED`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `DELIVERY_FAILED`, `RETURNED`.

## Manual Admin Tracking Scope
No external courier tracking API is connected; `tracking_mode` defaults to `MANUAL_ADMIN`. Both customer and admin UI screens explicitly identify tracking telemetry as **Manual Admin Tracking** rather than fabricating live third-party courier polling.

## Endpoints
- `POST /api/v1/admin/shipments` (`ROLE_ADMIN`) — Assign carrier, tracking number, and ETA.
- `PATCH /api/v1/admin/shipments/{id}/status` (`ROLE_ADMIN`) — Advance status, sync order fulfillment state (`SHIPPED` / `DELIVERED`), append history, and emit milestone email notifications (`SHIPMENT_DISPATCHED`, `OUT_FOR_DELIVERY`, `ORDER_DELIVERED`).
- `GET /api/v1/admin/shipments` (`ROLE_ADMIN`) — Admin overview list.
- `GET /api/v1/orders/{orderId}/shipment` (owner or `ROLE_ADMIN`) — Customer shipment & timeline view.
