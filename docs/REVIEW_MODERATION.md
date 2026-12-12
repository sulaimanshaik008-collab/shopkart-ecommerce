# Module 7.6 – Product Review Moderation

## Moderation Lifecycle
- Customer-submitted reviews (`POST /api/v1/products/{productId}/reviews`) start in `PENDING` status and capture `is_verified_purchase` from order line items.
- Editing a customer review (`PUT /api/v1/reviews/{reviewId}`) resets its status to `PENDING` for re-review.
- Duplicate reviews per `(user_id, product_id)` return `409 Conflict`.
- Public catalog endpoints (`GET /api/v1/products/{productId}/reviews` and product average ratings in `ProductService`) include only `APPROVED` reviews.

## Endpoints
- **Customer**:
  - `GET /api/v1/reviews/my` — View all of the customer's submitted reviews (`PENDING`, `APPROVED`, `REJECTED` + `moderationReason`).
  - `PUT /api/v1/reviews/{reviewId}` & `DELETE /api/v1/reviews/{reviewId}` — Owner or Admin operations.
- **Administrator** (`ROLE_ADMIN`):
  - `GET /api/v1/admin/reviews?status=PENDING|APPROVED|REJECTED`
  - `PATCH /api/v1/admin/reviews/{id}/approve`
  - `PATCH /api/v1/admin/reviews/{id}/reject` (requires `reason`)
  - `DELETE /api/v1/admin/reviews/{id}`

## UI Screens
- `ProductDetailsPage`: Displays approved reviews publicly plus signed-in review submission & customer's own moderation status.
- `AdminReviewsPage` (`/admin/reviews`): Admin review moderation queue.
