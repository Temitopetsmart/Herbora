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


## Phase 3 — Orders and sales management

Added `admin/orders.html` and `assets/admin/js/orders.js` for the browser-based order register.

- Search orders by reference, customer name, phone or email.
- Filter by order fulfilment status, payment status and delivery/pickup method.
- Sort by date or total amount.
- View customer contact, delivery address/store pickup, item lines, totals, payment method, transaction reference and tracking history.
- Progress paid orders through the correct fulfilment sequence:
  - Delivery: Confirmed → Processing → Packed → Dispatched → Out for delivery → Delivered.
  - Pickup: Confirmed → Processing → Ready for pickup → Collected.
- Append customer-facing tracking events with optional notes and location.
- Cancel unpaid orders only. Paid order cancellation/refunds are not handled in this preview.

Payment status is **read-only** in this phase. The admin cannot mark a payment as paid, pending, failed or cancelled. The checkout/payment flow remains the only source of payment status in the browser demo. Fulfilment progression is blocked until `paymentStatus` is already `paid`. The admin also cannot skip or reverse fulfilment milestones.

Changes are written to the existing `herbora_orders` localStorage record. Customer order details and the tracking page read that same record in the same browser. This is a local preview, not shared storage or a production order-management backend.


## Phase 4 — Customer services

Added the customer register and customer-service management screens:

- \`admin/customers.html\`: search and filter customer accounts, review order/consultation/review counts, and inspect saved addresses and order history. Customer profile details are read-only. Password hashes and authentication data are not displayed.
- \`admin/consultations.html\`: search and filter bookings by status, type and payment record; inspect customer details and the booking reason; mark a confirmed appointment as completed after its scheduled time, or cancel an open booking.
- \`admin/reviews.html\`: review customer-submitted feedback, filter by moderation state and product, view reported submissions, approve and publish, reject, or dismiss a report while keeping a published review live.
- \`assets/admin/js/customer-services.js\`: browser-preview customer lookups, consultation status updates and review moderation.
- \`assets/admin/css/admin.css\`: responsive Phase 4 tables, profile details, status labels and dialogs.

Customer records are read from \`herbora_users\`; purchase activity from \`herbora_orders\`; consultation activity from \`herbora_bookings\`; and review moderation from \`herbora_reviews\` and \`herbora_reports\`. A completed or cancelled booking update does not modify its payment status. Paid consultation cancellation is only recorded in this preview; no refund is processed. Rejected reviews remain stored but are hidden by the existing storefront review renderer.

### Phase 4 limitation

All customer and service data remains local to the browser where it was created. GitHub Pages does not provide shared storage, server-side permissions, private customer records or real payment/refund operations. Replace this preview with PHP/MySQL APIs and authenticated role-based access before handling real customers.


## Phase 5 — Operations and launch readiness

Added the final operations screens:

- \`admin/reports.html\`: date-filtered order reports, paid revenue, average paid order value, order status and fulfilment breakdowns, top product performance, service queue metrics and CSV export.
- \`admin/settings.html\`: browser-local business name and contact details, WhatsApp number, pickup address, consultation days and times, paid consultation fee and booking window.
- \`admin/access.html\`: proposed team roster, role/permission matrix and a ten-point production readiness checklist.
- \`assets/admin/js/operations.js\`: report calculations/export, settings persistence, role-roster planning and checklist storage.
- \`assets/admin/css/admin.css\`: responsive reporting, settings, team and launch checklist layouts.

The saved store profile is loaded into \`HERBORA.config\` by \`assets/js/data.js\`. The contact page displays configured address, phone, email and WhatsApp details. Consultation settings are read by \`assets/js/bookings.js\` and apply to the demo calendar and paid consultation price in the same browser.

### Phase 5 limitation and production requirements

Reports and settings are based on browser-local records. The team roster is a planning aid: it does not create administrator accounts, send invitations or enforce roles. The permission matrix is a proposed server-side access model, not active security. The launch checklist is a local tracking aid and does not certify that an item has been completed.

Before launch, move all business and customer data to a PHP/MySQL backend, add real administrator authentication and server-side role checks, use HTTPS and secure sessions, implement CSRF protection and audit logs, integrate and verify a payment gateway, confirm legal/business content, and test backups, restores and all customer/order workflows. Do not use the GitHub Pages preview for real transactions or private customer information.

## Final preview validation

The development preview has been checked for JavaScript syntax, admin navigation, duplicate element IDs, sidebar-only exit control placement, booking/payment state separation, review moderation, settings propagation and report export logic. Final live production readiness still requires real-browser testing on the target hosting environment and the backend/security work listed above.
