# Herbora frontend security and quality standard

## Scope

This repository is currently a static, browser-only frontend preview. Customer records, catalogue overrides, baskets, bookings, orders, reviews and admin preview state are stored in the current browser. They are not shared between customers or devices.

The preview must not collect real customer information, real passwords, payment details or business-sensitive data. Browser-side validation and storage are for user experience and demonstration only; they are not security boundaries.

## Current frontend safeguards

- Customer registration validates name, email, phone and password length before saving a demo account.
- Demo password values are transformed with Web Crypto PBKDF2 and a unique salt. Demo credentials are stored separately from canonical user profiles in `herbora_demo_credentials`; both remain browser-readable and are not production-secure.
- Canonical user profiles contain no password salt or hash. Saved addresses have stable IDs and created/updated audit timestamps.
- Customer login state is tab-scoped with sessionStorage rather than a persistent localStorage session.
- Return URLs are restricted to known local storefront pages.
- Password inputs have show/hide controls and browser autocomplete hints.
- Basket lines use string product and variant IDs. Quantities are restricted to positive integers and the selected variant’s sellable stock, with a preview maximum of 20.
- Basket storage failures are surfaced to the user instead of silently claiming a save succeeded.
- Customer-provided text should be escaped before being inserted into HTML.
- Admin preview entry clearly states that it is not authentication or access control.
- Payment status is not editable in the admin preview.
- Consultation pages state that product consultations are not medical advice.

## Required customer experience

Before backend integration, verify these end-to-end journeys on desktop and mobile:

1. Browse, search, filter and sort products.
2. Open product details, choose a pack-size variant, inspect its price and availability, and add valid quantities to the basket.
3. Change quantities, remove items, empty the basket and recover from an empty state.
4. Register, log in, log out, use the password visibility control and test invalid form states.
5. Confirm that the forgot-password screen does not imply an email was sent.
6. Checkout with delivery and pickup; ensure pickup disables address requirements and has no delivery fee.
7. Validate contact fields, address fields, selected delivery zone, order totals and saved-address behaviour.
8. Complete simulated payment success, failure and cancellation; ensure only the intended outcome updates order state.
9. Inspect order confirmation, account order history and order tracking.
10. Book free and paid consultations; test unavailable dates, occupied slots, expiry and cancellation.
11. Submit a review only for an eligible completed order; test moderation and reported-review states.
12. Use every admin page, filter, form, dialog, export and sidebar interaction.
13. Test empty, malformed and unusually long localStorage values; the UI must fail safely.
14. Test keyboard-only navigation, focus visibility, labels, dialog focus, reduced motion and screen-reader status announcements.

## Engineering rules for all frontend changes

- Never trust values read from localStorage, query strings, forms, URL parameters or admin preview records.
- Validate type, length, range, allowed values and required relationships before using data.
- Escape untrusted text for the correct output context. Do not interpolate untrusted values into HTML, attributes, CSS, URLs or JavaScript.
- Use textContent for plain text and DOM APIs where practical. Avoid innerHTML when content can contain user-controlled values.
- Do not treat client-side checks as authorisation, payment confirmation, stock reservation or booking locking.
- Do not expose secrets, API keys, private tokens or real credentials in frontend files.
- Use explicit loading, success, empty, validation, offline, storage-error and retry states.
- Prevent duplicate submissions while an operation is in progress; restore controls after failures.
- Keep forms labelled, keyboard accessible and mobile friendly. Use autocomplete and appropriate input types.
- Use semantic landmarks, one primary page heading, meaningful button labels, visible focus and adequate contrast.
- Preserve responsive behaviour at narrow mobile widths, tablet widths and desktop.
- Avoid unsupported health claims. Product ingredients, warnings, usage directions and claims must come from the business and be reviewed before publication.

## Backend integration requirements — mandatory before launch

### Identity and access
- Implement password hashing with PHP password_hash() and verification with password_verify(); never accept or store browser-generated password hashes as authentication proof.
- Use server-managed sessions with Secure, HttpOnly and SameSite cookies, session rotation, expiry and logout invalidation.
- Enforce role-based permissions on every server route and API action. Hiding buttons is not access control.
- Add login throttling, generic authentication errors, password reset tokens with expiry and one-time use, and account recovery.
- Protect state-changing requests with CSRF controls and validate Origin/Host where appropriate.

### Data and business rules
- Move customers, products, categories, carts, addresses, orders, order items, payments, bookings, reviews, settings and admin activity to MySQL.
- Validate every field on the server using allowlists, strict types, length/range limits and prepared PDO statements.
- Recalculate prices, discounts, delivery fees, taxes (if applicable), totals and stock on the server. Never trust totals submitted by the browser.
- Use database transactions for order creation, stock reservation, payment reconciliation and booking allocation.
- Add unique constraints for email, order references, payment references and booking slot rules where appropriate.
- Use UTC timestamps in storage and present Africa/Lagos time to users.
- Define order and payment state machines; reject illegal transitions and keep payment status separate from fulfilment status.
- Add idempotency protection to order and payment operations to prevent duplicates on retries.
- Verify payment webhooks using provider signatures and reconcile transaction amount, currency, reference and final status server-side. A browser redirect is never proof of payment.
- Define stock reservation, expiry, cancellation, refund and restocking policies.
- Ensure consultation slot conflicts are resolved atomically by the backend.

### Web and operational security
- Serve the production site only over HTTPS.
- Add a restrictive Content-Security-Policy after auditing required CDN resources; also configure frame, MIME-sniffing, referrer and permissions policies.
- Configure secure cookies, CORS allowlists, request-size limits, rate limits and safe error responses.
- Prevent stored and reflected XSS; review every HTML rendering path and admin rich-text feature.
- Protect uploads with MIME and extension allowlists, size limits, random filenames, image re-encoding and storage outside executable paths.
- Keep payment card data with a compliant payment provider; never store CVV or raw card details.
- Keep secrets in server environment/configuration outside the public web root.
- Add audit logs for administrator sign-in, permission changes, catalogue changes, order changes, refunds and settings changes.
- Implement automated database/file backups and perform restore drills.
- Add privacy, terms, delivery, returns/refunds and contact policies based on the actual business.
- Confirm applicable Nigerian consumer, privacy, payment and product-label/regulatory requirements with the business and qualified advisers.

## Automated checks

Run:

```bash
npm test
```

The repository check validates JavaScript syntax, duplicate static HTML IDs and missing local HTML assets. It is a baseline quality gate, not a substitute for browser testing, accessibility review, security testing or backend integration tests.

## Release acceptance

Do not describe the system as production-secure or launch-ready until server-side identity, authorisation, validation, database integrity, payment verification, monitoring, backups, privacy/legal content and real-device testing have all passed.
