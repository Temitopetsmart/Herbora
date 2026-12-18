# Herbora Admin — Development Roadmap

## Development phases

1. **Foundation** — admin entry/preview, dashboard shell, responsive sidebar, navigation and store overview.
2. **Catalogue management** — products, categories, product photos, pricing and availability.
3. **Sales management** — orders, payment status, delivery and store pickup.
4. **Customer services** — customers, consultation bookings, reviews and moderation.
5. **Operations and launch readiness** — reporting, store settings, administrator accounts, permissions, security and final testing.

## Current implementation

Phase 1 is a read-only browser preview built with Tabler Core, HTML, CSS and JavaScript. It reads the customer demo's existing browser records:

- `herbora_users`
- `herbora_orders`
- `herbora_bookings`
- `herbora_reviews`

The product catalogue is currently loaded from `assets/js/data.js`.

## Important deployment and security note

The customer demo is hosted on GitHub Pages, which serves static files and does not execute PHP or connect to MySQL. The Phase 1 entry uses a tab-scoped `sessionStorage` flag only to keep the preview flow understandable. It is **not authentication or access control**. Do not put real customer data, administrator credentials, secrets or payment information in this preview.

Before the store is used for real operations, deploy to PHP/MySQL-capable hosting and replace the preview gate with server-side authentication (hashed passwords, secure session cookies, role/permission checks, CSRF protection, server-side validation and audit logging). Move customer, product, order, booking and review records to the database/API.

## UI conventions

- Herbora's dark green, ivory and warm neutral palette.
- Responsive sidebar-first navigation.
- The **only logout/exit control belongs in the sidebar**; do not add another logout control to the topbar or page content.
- Phase 1 dashboard remains read-only. Management actions are introduced in their corresponding phases.
