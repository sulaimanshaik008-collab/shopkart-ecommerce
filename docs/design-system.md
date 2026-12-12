# ShopKart Design System

The ShopKart Design System ensures visual consistency, accessibility, and a premium e-commerce experience across both the **Customer Shopping Website** and the **Admin Management Dashboard**.

---

## 1. Color Tokens

| Token Name | Hex | Role / Usage |
| --- | --- | --- |
| **Primary** | `#4F46E5` | Brand accent, primary CTAs, active nav states, focus rings |
| **Primary Hover** | `#4338CA` | Hover state for primary buttons and links |
| **Primary Soft** | `#EEF2FF` | Subtle active badges, icon backgrounds, selection highlights |
| **Secondary** | `#111827` | High-emphasis dark headings, dark promo surfaces, footer/sidebar accents |
| **Background** | `#F9FAFB` | Global page canvas background |
| **Surface** | `#FFFFFF` | Product cards, forms, modals, tables, header |
| **Main Text** | `#1F2937` | Primary body copy, titles, table cell values |
| **Muted Text** | `#6B7280` | Secondary labels, metadata, captions, placeholders |
| **Border** | `#E5E7EB` | Subtle card outlines, dividers, input borders |
| **Success** | `#16A34A` | In-stock indicators, delivered badges, confirmation states |
| **Warning** | `#D97706` | Low-stock alerts, pending order states |
| **Error** | `#DC2626` | Out-of-stock indicators, form validation errors, destructive actions |

---

## 2. Typography

- **Font Family**: `'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
- **Scale**:
  - Hero Display: `2.25rem`–`3.25rem` (`font-bold`, tight tracking `-0.025em`)
  - Page Heading (`h1`): `1.75rem`–`2rem` (`font-bold`)
  - Section Title (`h2`): `1.375rem`–`1.5rem` (`font-semibold`)
  - Card / Component Title (`h3`): `1rem`–`1.125rem` (`font-semibold`)
  - Body: `0.9375rem`–`1rem` (`leading-relaxed`)
  - Caption / Metadata: `0.75rem`–`0.8125rem`

---

## 3. Spacing, Radius & Elevation

- **Spacing Scale**: 4px base grid (`4px`, `8px`, `12px`, `16px`, `24px`, `32px`, `48px`, `64px`).
- **Container**: Max width `1280px` (`max-w-7xl`) with `px-4 sm:px-6 lg:px-8` horizontal padding.
- **Border Radius**:
  - Inputs & Buttons: `0.5rem` (`rounded-lg`)
  - Product Cards & Panels: `0.75rem`–`1rem` (`rounded-xl` / `rounded-2xl`)
  - Badges & Pills: `9999px` (`rounded-full`)
- **Shadows**:
  - Card Rest: `0 1px 2px rgba(17, 24, 39, 0.05)`
  - Card Hover: `0 10px 25px -5px rgba(17, 24, 39, 0.08)`
  - Modal / Dropdown: `0 20px 25px -5px rgba(17, 24, 39, 0.12)`

---

## 4. Core Component Rules

- **Buttons**: Clear hierarchy (`primary`, `secondary`, `outline`, `ghost`, `danger`), visible focus rings (`focus-visible:ring-2 focus-visible:ring-indigo-500`), consistent `sm` / `md` / `lg` heights.
- **Product Cards**: Clean 4:3 or 1:1 framed product photography, subtle discount pill, category label, 2-line clamped title, star rating, current & strikethrough original price, wishlist toggle, and full-width Add to Cart button.
- **Status Badges**: Semantic color-coded pills for Order Status (`Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`) and Stock Status (`In Stock`, `Low Stock`, `Out of Stock`).
- **Tables (`DataTable`)**: Clean horizontal scroll wrapper on small screens, subtle row hover, clear header typography.

---

## 5. Responsive Breakpoints

- **Mobile (`< 640px`)**: Single-column product cards or compact 2-column grid where appropriate, collapsible mobile drawer navigation, stacked checkout/cart summaries.
- **Tablet (`640px–1023px`)**: 2–3 column grids, slide-over admin sidebar.
- **Desktop (`>= 1024px`)**: Full horizontal navigation bar, 4-column product grids, persistent admin sidebar (`256px` wide).
