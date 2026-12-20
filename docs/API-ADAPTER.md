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
| Consultation slots / create / detail | GET `/consultations/slots?date=...`, POST `/consultations`, GET `/consultations/{reference}` |
| Consultation payment / cancellation | POST `/consultations/{reference}/payment`, POST `/consultations/{reference}/cancel` |
| Product reviews / report | GET `/products/{id}/reviews`, POST `/reviews/{id}/reports` |
| Public settings | GET `/settings/public` |
| Recently viewed products | GET/PUT `/preferences/recent-products` |
| Admin collections | GET/PUT `/admin/products`, `/admin/categories`, `/admin/orders`, `/admin/consultations`, `/admin/reviews`, `/admin/review-reports` |
| Admin customers / settings | GET `/admin/customers`, GET/PUT `/admin/settings` |

These paths define the frontend integration contract only. No PHP route or database table is claimed to exist yet. The server must enforce authentication, permissions, validation, pricing, stock, payment and booking rules independently.

## Async page bootstrap

Pages that require server-backed catalogue or public settings must await
`HerboraApi.bootstrap()` before rendering page controllers that read
`HERBORA.categories`, `HERBORA.products` or `HERBORA.config`.
The bootstrap loads categories first, then products, then public settings.
A failed bootstrap must be shown as a recoverable page-level loading error;
controllers must not silently continue with stale demo seed data in HTTP mode.

## Migration rule

Controllers should call `HerboraApi` methods and await their results. They must not read or write `localStorage` directly. The only browser-storage owners are the repository/local preview driver and the preview authentication implementation in `auth.js`; these are implementation details behind the adapter, not production security controls. Storefront product/shop/review/consultation flows and admin dashboard/catalogue/orders/customer-service/operations flows load through the adapter and expose recoverable load/save errors. Recent-product preferences use the `/preferences/recent-products` HTTP contract.
