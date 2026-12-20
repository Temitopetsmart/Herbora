import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("guest order creation reserves stock and successful preview payment commits it", async () => {
  const products = [{
    id: "p-1", slug: "herbal-blend", name: "Herbal Blend", status: "active",
    price: 2500, variants: [{ id: "v-1", sizeLabel: "250 ml", priceMinor: 250000, stockQty: 4, reservedQty: 0, isAvailable: true }]
  }];
  const records = new Map([["herbora_products", products], ["herbora_orders", []]]);
  let sequence = 0;
  const context = {
    HERBORA: { products, categories: [], config: { address: "Igbesa" } },
    findProduct: id => products.find(product => String(product.id) === String(id)),
    HerboraContracts: {
      fromMinorUnits: value => Number(value) / 100,
      toMinorUnits: value => Math.round(Number(value) * 100),
      normalisePaymentStatus: value => value === "cancelled" ? "failed" : value
    },
    Delivery: { states: ["Ogun"], fee: () => 0 },
    crypto: { randomUUID: () => "uuid-" + (++sequence) },
    HerboraApi: {
      read: async (key, fallback) => records.has(key) ? structuredClone(records.get(key)) : structuredClone(fallback),
      write: async (key, value) => { records.set(key, structuredClone(value)); return value; }
    },
    Date,
    structuredClone,
    console
  };
  vm.runInNewContext(read("assets/js/orders.js") + "\nglobalThis.__Orders = Orders;", context);
  const orders = context.__Orders;
  const details = {
    lines: [{ productId: "p-1", variantId: "v-1", qty: 2 }],
    method: "pickup", address: null, payWith: "Card", clientRequestId: "client-request-1",
    contact: { name: "Guest Customer", phone: "+2348012345678", email: "guest@example.com" }
  };
  const created = await orders.place(null, details);
  assert.equal(created.userId, null);
  assert.equal(created.createdBy, null);
  assert.equal(created.paymentStatus, "pending");
  assert.equal((await orders.place(null, details)).ref, created.ref);
  await assert.rejects(orders.place(null, { ...details, clientRequestId: "second-request" }), error => error.code === "unpaid_order_exists" && error.orderRef === created.ref);
  assert.equal(records.get("herbora_orders")[0].clientRequestId, "client-request-1");
  assert.equal(records.get("herbora_products")[0].variants[0].reservedQty, 2);

  const paid = await orders.pay(created.ref, null, "paid");
  assert.equal(paid.paymentStatus, "paid");
  assert.equal(records.get("herbora_products")[0].variants[0].reservedQty, 0);
  assert.equal(records.get("herbora_products")[0].variants[0].stockQty, 2);
});

test("expired unpaid guest orders release reserved stock and cannot be paid", async () => {
  const products = [{
    id: "p-1", slug: "herbal-blend", name: "Herbal Blend", status: "active",
    price: 2500, variants: [{ id: "v-1", sizeLabel: "250 ml", priceMinor: 250000, stockQty: 4, reservedQty: 0, isAvailable: true }]
  }];
  const records = new Map([["herbora_products", products], ["herbora_orders", []]]);
  let sequence = 0;
  const context = {
    HERBORA: { products, categories: [], config: {} },
    findProduct: id => products.find(product => String(product.id) === String(id)),
    HerboraContracts: {
      fromMinorUnits: value => Number(value) / 100,
      toMinorUnits: value => Math.round(Number(value) * 100),
      normalisePaymentStatus: value => value
    },
    Delivery: { states: ["Ogun"], fee: () => 0 },
    crypto: { randomUUID: () => "uuid-" + (++sequence) },
    HerboraApi: {
      read: async (key, fallback) => records.has(key) ? structuredClone(records.get(key)) : structuredClone(fallback),
      write: async (key, value) => { records.set(key, structuredClone(value)); return value; }
    },
    Date,
    structuredClone,
    console
  };
  vm.runInNewContext(read("assets/js/orders.js") + "\nglobalThis.__Orders = Orders;", context);
  const order = await context.__Orders.place(null, {
    lines: [{ productId: "p-1", variantId: "v-1", qty: 1 }],
    method: "pickup", address: null, payWith: "Card", clientRequestId: "guest-expiry",
    contact: { name: "Guest Customer", phone: "+2348012345678", email: "guest@example.com" }
  });
  const failed = await context.__Orders.pay(order.ref, null, "failed");
  assert.equal(failed.paymentStatus, "failed");
  assert.equal(records.get("herbora_products")[0].variants[0].reservedQty, 1);
  const saved = records.get("herbora_orders").map(item => item.ref === order.ref
    ? { ...item, expiresAt: new Date(Date.now() - 1000).toISOString() } : item);
  records.set("herbora_orders", saved);
  const expired = await context.__Orders.find(order.ref, null);
  assert.equal(expired.paymentStatus, "expired");
  assert.equal(expired.orderStatus, "expired");
  assert.equal(records.get("herbora_products")[0].variants[0].reservedQty, 0);
  const paymentAttempt = await context.__Orders.pay(order.ref, null, "paid");
  assert.equal(paymentAttempt.paymentStatus, "expired");
});

test("HTTP payment initiation ignores browser-supplied payment outcomes", () => {
  const api = read("assets/js/api.js");
  const method = api.match(/startPayment: \(reference, userId, outcome = "paid", guestPhone = null\) => run\([\s\S]*?\n      \),/)?.[0];
  assert.ok(method, "payment initiation adapter method should exist");
  assert.match(method, /"POST", "\/orders\/"/);
  assert.doesNotMatch(method, /outcome\s*\}/, "the HTTP request must not send a client-selected paid/failed outcome");
  assert.match(api, /payment\/verify/);
});

test("guest checkout does not require a signed-in account and collects contact email", () => {
  const checkout = read("assets/js/checkout.js");
  assert.match(checkout, /HerboraApi\.auth\.current\(\)/);
  assert.match(checkout, /id: null, name: ""/);
  assert.match(checkout, /Email address/);
  assert.match(checkout, /clientRequestId/);
  assert.doesNotMatch(checkout, /Auth\.requireLogin\(\)/);
});

test("guest cancellation requests preserve payment state and await store review", async () => {
  const products = [{
    id: "p-2", slug: "herbal-tea", name: "Herbal Tea", status: "active",
    price: 1800, variants: [{ id: "v-2", sizeLabel: "20 bags", priceMinor: 180000, stockQty: 5, reservedQty: 0, isAvailable: true }]
  }];
  const records = new Map([["herbora_products", products], ["herbora_orders", []]]);
  let sequence = 0;
  const context = {
    HERBORA: { products, categories: [], config: {} },
    findProduct: id => products.find(product => String(product.id) === String(id)),
    HerboraContracts: {
      fromMinorUnits: value => Number(value) / 100,
      toMinorUnits: value => Math.round(Number(value) * 100),
      normalisePaymentStatus: value => value
    },
    Delivery: { states: ["Ogun"], fee: () => 0 },
    crypto: { randomUUID: () => "cancel-" + (++sequence) },
    HerboraApi: {
      read: async (key, fallback) => records.has(key) ? structuredClone(records.get(key)) : structuredClone(fallback),
      write: async (key, value) => { records.set(key, structuredClone(value)); return value; }
    },
    Date,
    structuredClone,
    console
  };
  vm.runInNewContext(read("assets/js/orders.js") + "\nglobalThis.__Orders = Orders;", context);
  const order = await context.__Orders.place(null, {
    lines: [{ productId: "p-2", variantId: "v-2", qty: 1 }],
    method: "pickup", address: null, payWith: "Card", clientRequestId: "cancel-request-1",
    contact: { name: "Guest Customer", phone: "+2348012345678", email: "guest@example.com" }
  });
  const requested = await context.__Orders.requestCancellation(order.ref, null, "Placed by mistake", "+2348012345678");
  assert.equal(requested.orderStatus, "cancellation_requested");
  assert.equal(requested.paymentStatus, "pending");
  assert.equal(records.get("herbora_products")[0].variants[0].reservedQty, 1);
});

test("HTTP order quote converts canonical minor units into checkout display values", async () => {
  const calls = [];
  const context = {
    window: { HERBORA_API_CONFIG: { driver: "http", baseUrl: "/api" }, dispatchEvent() {} },
    document: { querySelector: () => null },
    URLSearchParams,
    fetch: async (url, options) => {
      calls.push({ url, options });
      return {
        ok: true,
        status: 200,
        json: async () => ({ data: {
          items: [{ productId: "p-1", variantId: "v-1", name: "Herbal Blend", variantLabel: "250 ml", qty: 2, unitPriceMinor: 250000 }],
          subtotalMinor: 500000, deliveryFeeMinor: 50000, totalMinor: 550000, currency: "NGN"
        } })
      };
    },
    HerboraContracts: {
      fromMinorUnits: value => value == null ? null : Number(value) / 100,
      toMinorUnits: value => value == null ? null : Math.round(Number(value) * 100)
    },
    CustomEvent: class CustomEvent { constructor(type, options) { this.type = type; this.detail = options?.detail; } }
  };
  vm.runInNewContext(read("assets/js/api.js"), context);
  const quote = await context.window.HerboraApi.orders.quote([{ productId: "p-1", variantId: "v-1", qty: 2 }], "delivery", "Ogun");
  assert.equal(calls[0].url, "/api/orders/quote");
  assert.equal(quote.items[0].price, 2500);
  assert.equal(quote.subtotal, 5000);
  assert.equal(quote.fee, 500);
  assert.equal(quote.total, 5500);
});
