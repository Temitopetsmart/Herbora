# Herbora architecture decisions

Status: Phase 0 decisions approved on 20 December 2026.

These decisions guide the frontend preparation and subsequent PHP/MySQL implementation. They do not represent a production deployment or payment-provider configuration.

## Approved decisions

1. **Hosting and rendering:** PHP + MySQL. Product and catalogue pages will be server-rendered.
2. **Payments:** Use a hosted payment page from a supported Nigerian payment provider. The final provider (Paystack or Flutterwave) will be selected during integration after account and commercial requirements are confirmed.
3. **Inventory:** Reserve stock when an order is created. Release reserved stock when an unpaid order expires. Stock quantity must be authoritative on the server.
4. **Product variants:** Support multiple pack sizes/variants, each with its own price and stock quantity.
5. **Promotions and tax:** Deferred. Keep data contracts extensible, but do not implement coupon, discount or VAT behaviour until the business rules are confirmed.
6. **Guest checkout:** Allowed. Orders may have no registered user account; contact and tracking protections are required.
7. **Cancellation and refunds:** Customers may request cancellation before fulfilment. Admin approval is required for cancellation/refund handling. Paid refunds must be processed and verified through the payment provider; the browser must never mark a refund complete.
8. **Reviews:** Only paid orders that reach Delivered or Collected qualify. The review must be linked to the qualifying order/product. Resubmission after rejection requires a defined moderation policy before backend implementation.
9. **Notifications:** Email for order and payment events; WhatsApp for important updates where appropriate. Message templates, consent and provider selection will be confirmed before launch.
10. **Expiry:** Unpaid orders expire after 30 minutes. Consultation holds expire after 10 minutes. Expiry is enforced by the server.
11. **Order tracking:** Generate unpredictable public order references on the server. Guest tracking must be protected with rate limiting and a secure verification method.
12. **Delivery pricing:** Calculate delivery by state initially. Keep the model extensible for future LGA/weight pricing.

## Implementation constraints

- All prices, totals, stock, payment outcomes, booking availability and authorisation are server-authoritative in production.
- The browser may display a payment state but cannot set an order to paid.
- Payment confirmation must use provider verification and signed server-to-server webhook processing, with idempotency and amount/currency matching.
- Promotions and tax remain out of scope until explicitly decided.
- Current GitHub Pages/localStorage behaviour remains a preview only and must not store real customer or payment data.

## Roadmap status

- Phase 0: Decisions recorded and approved.
- Phase 1: Confirmed frontend bug/security fixes and targeted regression checks completed. Full visual and browser-journey QA remains in Phase 8.
- Phase 2: Canonical data contracts and preview migrations complete.
- Phase 3: Asynchronous API adapter and controller migration merged into main; automated checks passed.
- Phase 4: Order lifecycle and payment readiness in progress.
- Phases 5–8: Not started.


## Implementation progress

- **Phase 0 — business rules and architecture decisions:** complete and approved.
- **Phase 1 — confirmed defects and safe-to-fix hazards:** implemented on the stacked audit-fix branch; final review and merge are still pending.
- **Phase 2 — canonical data contracts and preview migrations:** implemented on the stacked Phase 2 branch. DTO/view-model adapters now cover products and variants, categories, cart lines, orders/payments/tracking, consultations, reviews/reports, users/addresses and public store settings. The preview catalogue seed is consolidated. Automated push and pull-request checks pass.
- **Phase 3 — asynchronous data-access adapter:** complete and merged into main. 28 automated tests passed; 33 JavaScript files and 24 HTML pages passed frontend checks. Storefront product, shop, review and consultation flows, plus admin dashboard, catalogue, orders, customer services and operations, use the Promise-based adapter and await data operations. Catalogue bootstrap loads categories before products and applies public settings. Loading/save failures are surfaced with retry guidance. The local preview repository and preview authentication module remain the only browser-storage implementation details; they are not production-safe. HTTP endpoint definitions remain contracts only until the PHP backend is implemented.

- **Phase 4 — order lifecycle and payment readiness:** in progress. Guest checkout, idempotent order creation, server-quote mapping, local preview stock reservation/commit/release, 30-minute expiry, hosted payment initiation/verification contracts, guest order lookup, customer cancellation requests and order-specific admin status transitions are implemented. 35 automated tests pass; 34 JavaScript files and 24 HTML pages pass frontend checks. Remaining work is final journey regression review and real-browser QA. No PHP endpoint, payment provider credentials or live payment processing are included.

The storefront and admin remain browser previews until PHP endpoints, MySQL schema, production authentication and real payment verification are implemented.
