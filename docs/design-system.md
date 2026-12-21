# ShopKart Design System

The ShopKart Design System establishes a minimalist, accessible, and consistent visual foundation across both the **Customer Storefront** and the **Admin Management Console**.

Design tokens and global foundations are defined in [`frontend/src/index.css`](../frontend/src/index.css) using Tailwind CSS v4 `@theme` directives and `:root` `--sk-*` CSS custom properties.

> **Rollout Status (Phase 2A.1)**: Token, container, focus, and reduced-motion foundations are active in `frontend/src/index.css`. Individual shared primitives and pages still carry inline Tailwind classes until their dedicated Phase 2A.2+ migration steps.

---

## 1. Color Tokens

### Brand, Surfaces, Ink & Borders

| Token (`@theme` / `:root`) | Hex | Role & WCAG 2.1 AA Usage |
| --- | --- | --- |
| `--color-primary` / `--sk-primary` | `#4F46E5` | Brand accent, primary CTAs, active navigation, focus rings |
| `--color-primary-hover` / `--sk-primary-hover` | `#4338CA` | Hover state for primary actions and high-contrast indigo text (`--sk-primary-text`) |
| `--color-primary-soft` / `--sk-primary-soft` | `#EEF2FF` | Subtle active badges, icon washes, selection highlights |
| `--color-secondary` / `--sk-secondary` | `#111827` | High-emphasis dark headings, dark surfaces, footer/sidebar accents (hover: `#1F2937`) |
| `--color-canvas` / `--sk-bg` | `#F9FAFB` | Global application canvas background |
| `--color-surface` / `--sk-surface` | `#FFFFFF` | Cards, forms, modals, tables, top navigation bar |
| `--color-surface-subtle` / `--sk-surface-subtle` | `#F3F4F6` | Subtle muted containers, pill tracks, zebra/hover cells |
| `--color-ink` / `--sk-text` | `#1F2937` | Primary body copy, titles, table values |
| `--color-ink-secondary` / `--sk-text-secondary` | `#374151` | Form labels, secondary body copy |
| `--color-muted` / `--sk-muted` | `#4B5563` | Captions, metadata, helper text, subtle badge text (`>= 4.5:1` on `#FFFFFF`, `#F9FAFB`, and `#F3F4F6`) |
| `--color-border` / `--sk-border` | `#E5E7EB` | Subtle card outlines, dividers, section separators |
| `--color-border-strong` / `--sk-border-strong` | `#D1D5DB` | Form input borders and interactive control outlines |

### Semantic Status & Feedback Tokens

Accent colors preserve brand clarity, while `-text` tokens guarantee WCAG 2.1 AA (`>= 4.5:1`) contrast on both `#FFFFFF` and their paired `-soft` tint backgrounds.

| State | Accent | Text (`>= 4.5:1`) | Soft Background | Subtle Border | Usage |
| --- | --- | --- | --- | --- | --- |
| **Success** | `#16A34A` (`--sk-success`) | `#15803D` (`--sk-success-text`) | `#F0FDF4` (`--sk-success-soft`) | `#BBF7D0` (`--sk-success-border`) | In-stock pills, delivered orders, confirmations |
| **Warning** | `#D97706` (`--sk-warning`) | `#B45309` (`--sk-warning-text`) | `#FFFBEB` (`--sk-warning-soft`) | `#FDE68A` (`--sk-warning-border`) | Low-stock alerts, pending order/review queues |
| **Error** | `#DC2626` (`--sk-error`) | `#B91C1C` (`--sk-error-text`) | `#FEF2F2` (`--sk-error-soft`) | `#FECACA` (`--sk-error-border`) | Out-of-stock indicators, validation errors, destructive alerts |
| **Info** | `#2563EB` (`--sk-info`) | `#1D4ED8` (`--sk-info-text`) | `#EFF6FF` (`--sk-info-soft`) | `#BFDBFE` (`--sk-info-border`) | Neutral notices, shipment progress, read-only hints |

---

## 2. Typography

- **Font Family (`--font-sans`)**: `'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
- **Scale Tokens**:
  - Display Heading (`--sk-text-display`): `clamp(2rem, 3vw, 2.75rem)` (`32px–44px`, weight `700`, line-height `--sk-leading-tight` `1.2`)
  - Page Heading (`--sk-text-page-title`): `clamp(1.875rem, 2.5vw, 2.25rem)` (`30px–36px`, weight `700`, line-height `1.2`–`1.35`)
  - Section Title (`--sk-text-section-title`): `clamp(1.5rem, 2vw, 1.75rem)` (`24px–28px`, weight `600`, line-height `--sk-leading-snug` `1.35`)
  - Card Title (`--sk-text-card-title`): `1.125rem` (`18px`, weight `600`)
  - Subheading (`--sk-text-subheading`): `1rem` (`16px`, weight `600`)
  - Body Text (`--sk-text-body`): `0.9375rem` (`15px`, weight `400`, line-height `--sk-leading-normal` `1.5` or `--sk-leading-relaxed` `1.625`)
  - Secondary / Nav / Form Labels (`--sk-text-secondary-body`, `--sk-text-nav`, `--sk-text-label`): `0.875rem` (`14px`, weight `500`)
  - Helper Text (`--sk-text-helper`): `0.8125rem` (`13px`, weight `400`)
  - Metadata / Captions (`--sk-text-meta`): `0.75rem` (`12px`, weight `400`–`500`)

---

## 3. Spacing, Radius, Elevation & Container

- **Spacing Scale (`--sk-space-*`)**: 4px base grid: `4px` (`--sk-space-1`), `8px` (`-2`), `12px` (`-3`), `16px` (`-4`), `20px` (`-5`), `24px` (`-6`), `32px` (`-8`), `40px` (`-10`), `48px` (`-12`), `64px` (`-16`).
- **Semantic Rhythm Aliases**: Inline gap `--sk-space-inline` (`12px`), form field gap `--sk-space-form` (`16px`), card padding `--sk-space-card` (`24px`), section spacing `--sk-space-section` (`48px`).
- **Responsive Container (`.sk-page-container`)**: Centered (`margin-inline: auto`) with `max-width: 90rem` (`1440px` via `--sk-container-max`) and progressive horizontal padding (`16px` default, `24px` at `>= 640px`, `32px` at `>= 1024px`, `40px` at `>= 1280px`).
- **Control Heights**: `--sk-control-sm` (`36px` / `2.25rem`), `--sk-control-md` (`44px` / `2.75rem`), `--sk-control-lg` (`48px` / `3rem`).
- **Border Radius**:
  - Controls (inputs, buttons, `.sk-select`): `0.75rem` (`--sk-radius-control`, `rounded-xl`)
  - Cards & Panels: `1rem` (`--sk-radius-card`, `rounded-2xl`)
  - Modals & Dialogs: `1.25rem` (`--sk-radius-modal`)
  - Badges & Pills: `9999px` (`--sk-radius-pill`, `rounded-full`)
- **Elevation Shadows (`@theme` & `:root`)**:
  - Card Rest (`--shadow-surface` / `--sk-shadow-card`): `0 1px 2px 0 rgba(17, 24, 39, 0.04), 0 1px 3px 0 rgba(17, 24, 39, 0.05)`
  - Card Hover (`--shadow-surface-hover` / `--sk-shadow-card-hover`): `0 10px 25px -5px rgba(17, 24, 39, 0.08), 0 4px 10px -4px rgba(17, 24, 39, 0.04)`
  - Modal / Overlay (`--shadow-overlay` / `--sk-shadow-modal`): `0 20px 35px -10px rgba(17, 24, 39, 0.14), 0 8px 16px -6px rgba(17, 24, 39, 0.06)`

---

## 4. Focus, Motion & Utility Foundations

- **Keyboard Focus**: Global `:focus-visible` uses a `2px solid #4F46E5` outline with `2px` offset. Interactive controls opting into `.sk-focus-ring` or `.sk-select` receive `--sk-focus-ring-shadow` (`0 0 0 3px rgba(79, 70, 229, 0.22)`).
- **Reduced Motion**: Global `@media (prefers-reduced-motion: reduce)` sets `scroll-behavior: auto` on `html` and collapses CSS animation/transition durations to `0.01ms`.
- **Shared CSS Classes**:
  - `.sk-page-container`: Centered `1440px` responsive page wrapper.
  - `.sk-focus-ring`: Accessible `:focus-visible` ring utility.
  - `.sk-select`: Standardized `44px` (`--sk-control-md`) select input styling with tokenized borders and focus ring.

---

## 5. Responsive Breakpoints

- **Mobile (`375px` / `< 640px`)**: `16px` horizontal padding, single-column or compact 2-column storefront grids, collapsible drawer navigation, stacked summaries.
- **Tablet (`640px–1023px`, target `768px`)**: `24px` horizontal padding, 2–3 column grids, slide-over admin sidebar.
- **Desktop (`>= 1024px`, targets `1024px`, `1366px`, `1920px`)**: `32px` (`>= 1024px`) / `40px` (`>= 1280px`) padding constrained to `1440px` centered width so cards and media maintain balanced proportions on ultra-wide displays.
