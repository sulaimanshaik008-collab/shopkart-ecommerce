# ShopKart – Engineering & Agent Governance Rules (AGENTS.md)

This document defines permanent architectural, security, design, and workflow rules for all contributors and AI coding agents working on **ShopKart**.

---

## 1. Architecture Boundaries

- **Strict Layer Separation**:
  - `frontend/` (React + TypeScript + Vite + Tailwind CSS) handles UI presentation, client-side state, and HTTP/JSON communication only.
  - `backend/` (Future Phase: Java 21 + Spring Boot + Spring Data JPA + Spring Security + JWT) handles business logic, validation, authorization, and persistence.
  - `database/` (Future Phase: MySQL 8) stores relational schema, migrations, and seed data.
- **No Direct DB Access**: The frontend must **never** connect directly to MySQL or embed database credentials. All future backend communication must go through versioned REST APIs over HTTPS using JSON.
- **Service Layer Abstraction**: Components must never scatter raw `fetch`/`axios` calls directly inside UI code. Always route through `src/services/` (`apiClient.ts` and domain services).

---

## 2. Coding Conventions

- Use strict TypeScript (`strict: true`). Avoid `any`; define explicit interfaces and union types in `src/types/`.
- Keep components focused, modular, and under manageable size. Separate business logic and state management (`src/contexts/`, `src/hooks/`, `src/utils/`) from UI components.
- Avoid code duplication—extract shared helpers, formatters, validators, and reusable UI primitives (`src/components/common/`).
- Use semantic HTML (`header`, `nav`, `main`, `section`, `article`, `footer`) and accessible attributes (`aria-label`, `alt`, keyboard focus states, proper label associations).
- Handle loading, empty, and error states cleanly in every view.
- Preserve existing comments, docstrings, and working functionality unless explicitly modifying them.

---

## 3. Design Consistency Rules

- Follow the ShopKart Design System (`docs/design-system.md`) strictly:
  - Primary `#4F46E5`, Secondary `#111827`, Background `#F9FAFB`, Surface `#FFFFFF`, Main Text `#1F2937`, Muted Text `#6B7280`, Success `#16A34A`, Error `#DC2626`.
  - Font family: `Inter`, sans-serif.
- Maintain generous whitespace, consistent spacing, rounded cards (`rounded-xl` / `rounded-2xl`), subtle shadows, and high-contrast accessible typography.
- Avoid cluttered layouts, excessive gradients, or distracting animations.
- Ensure every customer and admin screen is responsive across mobile, tablet, and desktop breakpoints.

---

## 4. Database Safety Rules (For Future Backend & DB Phases)

- Never connect frontend directly to MySQL.
- Never expose database credentials, connection strings, or private keys in frontend code or version control.
- Never perform destructive database operations (`DROP`, `TRUNCATE`, `DELETE` without scoped `WHERE`, destructive `ALTER`) without explicit human approval.
- Always back up production/staging data before destructive changes.
- Always prepare documented, tested rollback plans for every schema migration (e.g., Flyway/Liquibase down-migration scripts).
- Never commit `.env` files, database dumps containing real PII, or secrets.

---

## 5. Security Requirements

- Never commit passwords, JWT signing secrets, OAuth secrets, or API keys.
- Validate and sanitize all backend request payloads using Bean Validation (`@Valid`)—never rely solely on frontend validation.
- Protect all admin endpoints (`/api/v1/admin/**`) with Spring Security role-based authorization (`ROLE_ADMIN`).
- Hash all user passwords using `BCrypt` (never store plaintext or weak hashes).
- Never store raw payment card numbers, expiration security codes, or CVV—integrate tokenized payment gateways only.
- Never trust frontend-submitted prices, discounts, totals, or stock availability when processing actual orders; always recompute totals and verify/lock inventory on the backend inside transactional boundaries.
- Enforce CORS allowlists and CSRF/XSS protections appropriate for the auth token mechanism.

---

## 6. Testing & Verification Requirements

- Before marking any task or phase complete:
  1. Run TypeScript type checking (`npm run typecheck` / `tsc --noEmit`).
  2. Run production build (`npm run build`).
  3. Verify critical user flows (navigation, filters, cart, wishlist, checkout demo, admin CRUD) in the browser/dev server.
  4. Backend phases must additionally run JUnit/MockMvc integration tests and verify OpenAPI/Swagger specs.
- Never claim a feature works unless it has been directly verified after the final edit.

---

## 7. Phase-by-Phase Workflow & Human Approval

- **Phase 1**: Frontend Foundation, Customer Storefront, Admin Dashboard (Mock Data & Local State).
- **Phase 2+ (Future)**: Backend Spring Boot REST API, MySQL Schema & Migrations, JWT Auth, Full Integration.
- **Human Approval Gates**:
  - Never start the next phase automatically without explicit user approval.
  - Never overwrite existing user files without approval.
  - Obtain explicit human approval before schema migrations, destructive DB operations, or security policy changes.
