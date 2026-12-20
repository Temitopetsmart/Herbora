# Herbora API adapter

## Purpose

The frontend uses `window.HerboraApi` as its asynchronous boundary between page/controller code and data services. Every public method returns a Promise, including the local preview driver. The local driver uses `HerboraRepository`; the HTTP driver uses same-origin JSON requests.

The adapter does not make the GitHub Pages preview production-safe. Browser persistence remains preview-only.

## Driver configuration

Local preview is the default:

```js
window.HERBORA_API_CONFIG = {
  driver: "local"
};
```

The PHP-rendered production pages will select the HTTP driver before loading `assets/js/api.js`:

```js
window.HERBORA_API_CONFIG = {
  driver: "http",
  baseUrl: "/api"
};
```

The API can also be reconfigured at runtime with `HerboraApi.configure({ driver, baseUrl })`. The adapter must load after `assets/js/core/repository.js`; on storefront pages it must also load after `assets/js/auth.js`.

## Common response and error contract

Successful HTTP endpoints may return either the resource directly or an envelope:

```json
{ "data": { "id": "resource-id" } }
```

Errors should return a JSON object with `message`, optional `code`, and optional field-level `errors`. The adapter exposes an `ApiError` with `status`, `code` and `details`. Network failures use status `0` and code `network_error`.

Requests use same-origin credentials, JSON, and the CSRF token from `<meta name="csrf-token">` when present. HTTP 401 and 403 responses dispatch `herbora:auth-error`; page controllers should handle those states without exposing private response details.

## Current endpoint map

| Feature | Method and path |
|---|---|
| Current customer | GET `/auth/me` |
| Register / sign in / sign out | POST `/auth/register`, POST `/auth/login`, POST `/auth/logout` |
| Customer profile | PATCH `/account` |
| Catalogue | GET `/products`, GET `/products/{slug}`, GET `/categories` |
| Basket | GET/PUT `/cart`, POST `/cart/items`, PATCH/DELETE `/cart/items/{productId}/{variantId}`, DELETE `/cart/items`, POST `/cart/checkout/complete` |
| Order quote / create / detail / tracking | POST `/orders/quote`, POST `/orders`, GET `/orders/{reference}`, POST `/orders/track` |
| Start order payment | POST `/orders/{reference}/payment` |
| Verify order payment | POST `/orders/{reference}/payment/verify` |
| Request order cancellation | POST `/orders/{reference}/cancellation-request` |
| Consultation slots / create / detail | GET `/consultations/slots?date=...`, POST `/consultations`, GET `/consultations/{reference}` |
| Consultation payment / cancellation | POST `/consultations/{reference}/payment`, POST `/consultations/{reference}/cancel` |
| Product reviews / report | GET `/products/{id}/reviews`, POST `/reviews/{id}/reports` |
| Public settings | GET `/settings/public` |
| Recently viewed products | GET/PUT `/preferences/recent-products` |
| Admin collections | GET/PUT `/admin/products`, `/admin/categories`, `/admin/orders`, `/admin/consultations`, `/admin/reviews`, `/admin/review-reports` |
| Admin order transition | PATCH `/admin/orders/{reference}/status` |
| Admin customers / settings | GET `/admin/customers`, GET/PUT `/admin/settings` |
| Admin team / launch checklist | GET/PUT `/admin/team`, GET/PUT `/admin/launch-checklist` |

These paths define the frontend integration contract only. No PHP route or database table is claimed to exist yet. The server must enforce authentication, permissions, validation, pricing, stock, payment and booking rules independently.

### Order and payment contract

- `POST /orders/quote` recalculates line prices, variant availability, delivery fees and totals from server data. Client-supplied totals are never trusted. The response uses canonical integer minor units (`subtotalMinor`, `deliveryFeeMinor`, `totalMinor`, and each item's `unitPriceMinor`); the adapter converts these to display values for checkout.
- `POST /orders` accepts an opaque `clientRequestId` for idempotency, contact details, fulfilment details and product/variant quantities. The server revalidates the request and creates the order and stock reservations in one database transaction.
- Unpaid orders expire after 30 minutes. Expiry is server-enforced and releases reserved stock. Repeated create/payment requests must not reserve stock twice.
- `PATCH /admin/orders/{reference}/status` accepts a canonical next status, optional location and customer-facing note. The server must validate the state transition and reject fulfilment before payment or direct cancellation of paid orders.
- `POST /orders/{reference}/payment` creates or reuses a hosted payment session and returns a `checkoutUrl` using HTTPS on the exact allowlisted checkout hosts `checkout.paystack.com`, `checkout.flutterwave.com` or `rave.flutterwave.com`. In HTTP mode, the response may include `checkoutUrl`; the frontend only redirects to an HTTPS Paystack or Flutterwave checkout host. It never sends a client-selected `paid` outcome.
- Configure the provider return URL to `order.html?ref={reference}&payment=return`. The page then calls `POST /orders/{reference}/payment/verify`. The server independently verifies the transaction with the provider and matches the provider reference, order amount and currency. A signed webhook remains the authoritative asynchronous confirmation path; both paths must be idempotent.
- `POST /orders/{reference}/cancellation-request` records a customer request before fulfilment. It does not cancel the order or issue a refund. The server rejects requests after delivery/collection and while payment verification is in progress; admin approval and provider-verified refund handling remain separate actions.
- Guest order lookup uses `POST /orders/track` with the unpredictable order reference and checkout phone. The server must rate-limit attempts and apply the agreed verification policy. Do not expose guest order details from a reference-only request.
- Payment states include `pending`, `processing`, `paid`, `failed` and `expired`. Only a verified server response may transition an HTTP order to `paid`.

## Async page bootstrap

Pages that require server-backed catalogue or public settings must await
`HerboraApi.bootstrap()` before rendering page controllers that read
`HERBORA.categories`, `HERBORA.products` or `HERBORA.config`.
The bootstrap loads categories first, then products, then public settings.
A failed bootstrap must be shown as a recoverable page-level loading error;
controllers must not silently continue with stale demo seed data in HTTP mode.

## Migration rule

Controllers should call `HerboraApi` methods and await their results. They must not read or write `localStorage` directly. The only browser-storage owners are the repository/local preview driver and the preview authentication implementation in `auth.js`; these are implementation details behind the adapter, not production security controls. Storefront product/shop/review/consultation flows and admin dashboard/catalogue/orders/customer-service/operations flows load through the adapter and expose recoverable load/save errors. Recent-product preferences use the `/preferences/recent-products` HTTP contract.
