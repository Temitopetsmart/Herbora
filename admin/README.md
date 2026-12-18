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


## Phase 2 — Catalogue management

Added the product and category management screens:

- `admin/products.html`: search, category/availability filters, sorting, add/edit, stock availability, featured status and delete safeguards.
- `admin/categories.html`: category cards, add/edit, icon and image URL fields, and delete safeguards.
- `assets/admin/js/catalogue.js`: browser-preview CRUD and storage logic.
- `assets/admin/css/admin.css`: responsive Phase 2 forms, tables, cards and dialogs.

The product and category preview records use `herbora_products` and `herbora_categories` in browser local storage. `assets/js/data.js` loads these values on customer-facing pages, so updates appear on the storefront in the same browser after navigation or reload. New category cards use an existing illustrative category image as a fallback when no image URL is supplied.

Product deletion is blocked when local order or review records reference the product. Category deletion is blocked while one or more products are assigned to it. Product image and category image inputs accept HTTP/HTTPS image URLs; local file uploading is not part of this static preview.

### Phase 2 limitation

These catalogue changes are local to one browser and are not shared with other devices or customers. When the production PHP/MySQL backend is introduced, move this logic to authenticated server-side endpoints and store uploaded images on the hosting server.
