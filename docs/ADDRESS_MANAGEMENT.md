# Module 7.5 – Customer Address Management

## Backend CRUD Endpoints (`/api/v1/addresses`)
All endpoints enforce JWT authentication and owner-or-Admin access control (`AddressService`):
- `GET /api/v1/addresses` — List authenticated user's addresses (`is_default DESC, id ASC`).
- `GET /api/v1/addresses/{id}` — Retrieve address details (owner or `ROLE_ADMIN`).
- `POST /api/v1/addresses` — Create address (`addressLine2`, `addressType = HOME | WORK | OTHER`); automatically sets `isDefault = true` if first address or requested, clearing prior defaults atomically.
- `PUT /api/v1/addresses/{id}` — Update address details and optional default state.
- `PATCH /api/v1/addresses/{id}/default` — Promote an address as the default delivery destination.
- `DELETE /api/v1/addresses/{id}` — Delete an address; rejected (`400 Bad Request`) if linked to an active `PENDING`, `PROCESSING`, or `SHIPPED` order. Historical orders preserve immutable `shipping_*` snapshot columns.

## Frontend Integration
- `AddressBookSection` on `AccountPage` provides Add, Edit, Set Default, and Delete confirmation dialogs.
- `CheckoutPage` loads saved addresses from `/api/v1/addresses` and allows switching between a saved address and a custom one-time delivery address.
