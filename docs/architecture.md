# ShopKart System Architecture

## 1. High-Level Overview

ShopKart follows a strict three-tier architecture separating presentation, business logic, and persistence:

```text
+-----------------------+      HTTP / JSON       +------------------------+      JPA / JDBC      +-------------------+
|   ShopKart Frontend   |  <------------------>  |   Spring Boot API      |  <---------------->  |     MySQL 8 DB    |
| React 19 + TS + Vite  |   (/api/v1/** + JWT)   | Java 21 + Security 6   |  (ddl-auto=validate) | 16 InnoDB Tables  |
+-----------------------+                        +------------------------+                      +-------------------+
```

All business rules, INR pricing (`₹999` free shipping threshold, `₹99` standard shipping, `18%` GST), stock validation, and role-based authorization are enforced authoritatively by the Spring Boot backend.

---

## 2. Frontend Architecture (`frontend/src/`)

- **`types/`**: Strict TypeScript interfaces (`Product`, `Category`, `Customer`, `AuthUser`, `Order`, `CartItem`, `CartSummary`, `PaginatedResult`).
- **`services/`**:
  - `apiClient.ts`: Configured Axios client with Bearer JWT request interceptor, `401` unauthorized handler, `ApiResponse<T>` unwrapping, and normalized `ApiError`.
  - `tokenStorage.ts`: Client session JWT storage helper (`shopkart_auth_token_v1`).
  - `mappers.ts`: Typed DTO-to-frontend mappers converting backend IDs, roles (`ROLE_CUSTOMER`/`ROLE_ADMIN`), prices, inventory, orders, and stock movements.
  - Domain services (`authService.ts`, `productService.ts`, `categoryService.ts`, `reviewService.ts`, `cartService.ts`, `wishlistService.ts`, `checkoutService.ts`, `orderService.ts`, `customerService.ts`, `adminService.ts`).
- **`contexts/` & `hooks/`**:
  - `AuthContext`: Login, registration, startup `/auth/me` session restore, `updateProfile`/`refreshUser`, logout.
  - `CartContext`: Guest `localStorage` (`shopkart_cart_v1`), authenticated server cart, sequential guest-to-server synchronization with partial-failure retention.
  - `WishlistContext`: Guest `localStorage` (`shopkart_wishlist_v1`), authenticated server wishlist, login sync.
  - `StoreDataContext`: Live catalog/category provider (with `VITE_USE_MOCK_DATA=true` fallback for offline demo mode).
- **`components/` & `layouts/`**:
  - `RouteGuards.tsx`: `ProtectedRoute` and `AdminRoute` guarding customer and administrator views while waiting for startup `/auth/me` verification.
  - `CustomerLayout` & `AdminLayout`: Responsive storefront and admin shells.

---

## 3. Backend Architecture (`backend/src/main/java/com/shopkart/`)

- **`controller/`**: REST controllers under `/api/v1/**` plus `/api/health/**` and OpenAPI documentation.
- **`dto/`**: Immutable Java records with Jakarta Bean Validation (`@Valid`) and unified `ApiResponse<T>` / `PagedResponse<T>` envelopes.
- **`service/`**: Transactional domain services (`OrderService`, `CartService`, `WishlistService`, `InventoryService`, `ProductService`, `CategoryService`, `UserService`, `AuthService`, `PaymentService`, `ReviewService`) and server-side `PricingCalculator`.
- **`repository/`**: Spring Data JPA repositories with deterministic `PESSIMISTIC_WRITE` inventory locking (`findByProductIdForUpdate`).
- **`security/`**: `SecurityConfig`, `JwtAuthenticationFilter`, `JwtService`, `ShopKartUserDetailsService`, `RestAuthenticationEntryPoint`, `RestAccessDeniedHandler`.
- **`exception/`**: Centralized `GlobalExceptionHandler` returning consistent HTTP `400`, `401`, `403`, `404`, `409`, `422`, and `500` envelopes.

---

## 4. Database Schema (`database/schema.sql`)

MySQL 8.0.46 schema (`shopkart_db`) containing 16 normalized InnoDB tables:
`roles`, `users`, `addresses`, `categories`, `products`, `product_images`, `inventory`, `stock_movements`, `carts`, `cart_items`, `wishlists`, `wishlist_items`, `orders`, `order_items`, `payments`, and `reviews`.
