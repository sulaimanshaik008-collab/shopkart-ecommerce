# ShopKart – Testing Strategy & Verification Guide

---

## 1. Test Layers & Isolation

| Layer | Framework / Environment | Database Isolation |
| --- | --- | --- |
| **Backend Integration & Unit** | JUnit 5 + Spring Boot MockMvc (`backend/src/test/`) | Isolated in-memory **H2** (`MODE=MySQL`, `application-test.yml`). Never touches `shopkart_db`. |
| **Isolated MySQL Migration Test** | MySQL `8.0.46` (`shopkart_phase7_test`) | Fresh 16-table baseline + sequential `V007_1`–`V007_6` + `ddl-auto=validate` startup check. |
| **Frontend Component & Service** | **Vitest** + **React Testing Library** (`jsdom`, `frontend/src/test/`) | Mocked API/localStorage state; isolated from live backend and MySQL. |
| **Local Full-Stack Live Checks** | React (`5173`) + Spring Boot (`8080`) + MySQL 8 (`shopkart_db`) | Safe read-only checks + documented local customer dev account flows (`aarav.mehta@example.com`). |
| **Cloud Deployment Checks** | Public HTTPS endpoints | **Not executed** (deployment pending user cloud provisioning). |

---

## 2. Backend Test Suite (`backend/`)

Run isolated H2 tests and package:

```bash
cd backend
mvn clean test
mvn clean package -B
```

### Covered Test Classes
- **AuthControllerIntegrationTest**: Registration + BCrypt hashing, duplicate email (`409`), JWT login, inactive account denial (`403`), `/auth/me`.
- **CatalogAndSecurityIntegrationTest**: Public category/product search/filter/featured/trending, `401`/`403` RBAC guards on admin endpoints, profile ownership (`403` cross-user / `200` self), admin category/product create, inventory adjustment, movement history, product deactivate.
- **AdminManagementIntegrationTest**: Admin category update/reactivation/deactivation (`includeInactive=true`), duplicate name/SKU `409` conflicts, `400` Bean Validation field errors, product update, admin user directory (`passwordHash` omitted), admin order pagination, status transition validation (`DELIVERED -> PENDING` rejected, `REFUNDED` terminal).
- **CartWishlistReviewIntegrationTest**: Cart add/update/remove, wishlist duplicate (`409`) & removal, product review submission.
- **OrderTransactionIntegrationTest**: Atomic cart-to-order checkout (`PricingCalculator` INR math), `@Transactional` rollback on partial insufficient stock (`422`), ownership checks (`403`), idempotent stock restoration on `CANCELLED` -> `REFUNDED`.
- **Phase7WorkflowsIntegrationTest**: Payment gateway HMAC-SHA256 verification/retry/webhook replay protection, cancellation approval & simulated refunds with single stock restoration, manual shipment tracking timeline, deduplicated email notification logs (`SKIPPED_UNCONFIGURED` when SMTP unset), customer address book CRUD + active-order deletion guard, and review moderation (`PENDING` -> `REJECTED` -> edit -> `APPROVED`).
- **HealthControllerIntegrationTest**: `/api/health` readiness endpoint.
- **PricingCalculatorTest**: Free shipping at/above `₹999`, `₹99` below threshold, `18%` GST rounding.
- **GatewayReadinessTest**: Production `LIVE` mode fail-closed check (never silently falls back to `SANDBOX_RAZORPAY`), paise conversion, sandbox HMAC verification, and refund simulation.
- **EmailTemplateAndReadinessTest**: `EMAIL_REQUIRE_SMTP=true` strict validation, `SKIPPED_UNCONFIGURED` status guarantee when unconfigured, and all 9 HTML/plain-text email templates + XSS escaping + INR formatting.
- **CourierProviderTest**: `ManualAdminCourierProvider` defaults (`MANUAL_ADMIN`, no fabricated live tracking) and `CourierProperties.isLiveConfigured()` guard.
- **AuthRateLimitFilterTest**: Verifies per-IP `POST /api/v1/auth/login` & `/register` burst throttling (`429 Too Many Requests` + `Retry-After`) while keeping distinct IPs and catalog `GET` traffic unaffected.

---

## 3. Frontend Test Suite (`frontend/`)

Run type checking, tests, and production bundle:

```bash
cd frontend
npm run typecheck
npm test
npm run build
```

### Covered Test Files
- **`src/test/apiClient.test.ts`**: `400` `fieldErrors`, `401`/`403`/`404`/`409`/`422`/`500` error normalization, `ECONNABORTED` timeout, network error, Bearer JWT header interceptor behavior.
- **`src/test/AuthAndRouteGuards.test.tsx`**: `LoginPage` validation & error display, `RegisterPage` validation (`fullName`, email, >=8-char password), `ProtectedRoute` unauthenticated redirect, `AdminRoute` `CUSTOMER` denial (`Access Denied`) vs `ADMIN` grant.
- **`src/test/CatalogCartWishlist.test.tsx`**: `productService.filterProducts` search/category/inStock/sort/pagination, guest `CartContext` INR shipping (`₹99` vs free >= `₹999`), `18%` GST, stock-limit guard, `WishlistContext` `localStorage` persistence.
- **`src/test/CheckoutAndAccount.test.tsx`**: `CheckoutPage` saved address loading, custom address validation blocking `placeOrder`, gateway checkout failure + retry + sandbox verified completion, and `AccountPage` order details modal with manual tracking timeline, cancellation submission, and notification log.
- **`src/test/Phase7ReviewsAndModeration.test.tsx`**: `ProductDetailsPage` customer review submission into `PENDING` moderation, `AdminReviewsPage` approval flow, and `AdminOrdersPage` cancellation request approval.
- **`src/test/ResilienceAndNotFound.test.tsx`**: React `ErrorBoundary` render-error recovery and `NotFoundPage` 404 navigation links for unmatched routes.
- **`src/test/AdminUiManagement.test.tsx`**: `AdminProductsPage` duplicate SKU (`409`) handling + create flow, `AdminCategoriesPage` create flow, and `AdminInventoryPage` live stock adjustment modal.

---

## 4. Authenticated Admin Verification Scope

- **Verified via isolated H2 MockMvc tests (`mvn clean test`)**: `ROLE_ADMIN` product, category, inventory, order, and user directory APIs pass with synthetic test users, and `ROLE_CUSTOMER` / unauthenticated callers receive `403` / `401`.
- **Verified in live browser & live MySQL (`shopkart_db`)**: `ROLE_CUSTOMER` (`aarav.mehta@example.com`) and anonymous access to `/admin/*` UI routes and 13 admin REST endpoints are denied (`Access Denied`, `401`, `403`).
- **Not Executed**: Live browser login using `admin@shopkart-demo.example` against `shopkart_db` was not performed because the seeded admin hash does not match a documented password and credentials were intentionally not altered.
