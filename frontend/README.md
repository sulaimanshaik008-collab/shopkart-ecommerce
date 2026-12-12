# ShopKart Frontend (React 19 + TypeScript + Vite)

Customer storefront and role-protected Admin Dashboard for the **ShopKart** e-commerce platform (`React Frontend -> Spring Boot REST API -> MySQL 8`).

---

## Technology Stack

- **Framework**: React 19, TypeScript (`strict: true`), Vite 7
- **Styling**: Tailwind CSS v4, Lucide React
- **Routing & HTTP**: React Router 7, Axios (`src/services/apiClient.ts`)
- **Currency Formatting**: `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`
- **Testing**: Vitest 5 + React Testing Library + jsdom

---

## Environment Configuration

Copy `frontend/.env.example` to `frontend/.env` (excluded from Git):

- `VITE_API_BASE_URL` — Spring Boot API base URL (e.g. `http://localhost:8080/api/v1` locally, or `https://api.yourdomain.com/api/v1` in production; defaults to `/api/v1` in clean production builds)
- `VITE_USE_MOCK_DATA` — Must be `false` for live API integration

Never place backend database credentials, `JWT_SECRET`, Razorpay secrets, or SMTP passwords into `VITE_*` variables.

---

## Commands (`frontend/`)

```bash
npm ci               # Clean install from package-lock.json
npm run dev          # Start Vite dev server (http://localhost:5173)
npm run typecheck    # Run tsc --noEmit
npm test             # Run Vitest unit & component suite (7 files, 18 tests)
npm run build        # Compile production bundle into frontend/dist/
npm run preview      # Preview built bundle locally
```

---

## Key Modules

- **Contexts & Guards**: `AuthContext`, `StoreDataContext`, `CartContext` (`shopkart_cart_v1` guest persistence + server sync), `WishlistContext` (`shopkart_wishlist_v1`), `ProtectedRoute`, `AdminRoute`, and `ErrorBoundary`
- **Customer Routes (`/`)**: Home, Catalog (`/products`), Product Details + Reviews (`/products/:id`), Cart (`/cart`), Wishlist (`/wishlist`), Protected Checkout + Gateway Modal (`/checkout`), Account + Address CRUD + Tracking/Cancellations/Notifications (`/account`), Login/Register, and `NotFoundPage` (`*`)
- **Admin Routes (`/admin/*`)**: Dashboard overview, Product Management, Category Management, Order & Cancellation/Shipment Management, Review Moderation, Customer Directory, and Inventory & Stock Movements
