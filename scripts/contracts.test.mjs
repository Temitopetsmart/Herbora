import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const source = fs.readFileSync(path.join(root, "assets/js/core/contracts.js"), "utf8");
const context = { window: {} };
vm.runInNewContext(source, context);
const contracts = context.window.HerboraContracts;

test("legacy order and payment labels map to canonical status codes", () => {
  assert.equal(contracts.normaliseOrderStatus("Awaiting payment"), "pending_payment");
  assert.equal(contracts.normaliseOrderStatus("Shipped"), "dispatched");
  assert.equal(contracts.normaliseOrderStatus("Out for delivery"), "out_for_delivery");
  assert.equal(contracts.orderStatusLabel("ready_for_pickup"), "Ready for pickup");
  assert.equal(contracts.normalisePaymentStatus("Paid"), "paid");
  assert.equal(contracts.normalisePaymentStatus("not required"), "not_required");
  assert.equal(contracts.paymentStatusLabel("partially_refunded"), "Partially refunded");
  assert.equal(contracts.normaliseReviewStatus("Published"), "published");
});

test("money converts between naira display values and integer kobo", () => {
  assert.equal(contracts.toMinorUnits(4500), 450000);
  assert.equal(contracts.toMinorUnits("125.50"), 12550);
  assert.equal(contracts.fromMinorUnits(450000), 4500);
  assert.equal(contracts.fromMinorUnits(12550), 125.5);
  assert.equal(contracts.toMinorUnits("invalid"), null);
  assert.equal(contracts.toMinorUnits(null), null);
  assert.equal(contracts.fromMinorUnits(null), null);
  assert.equal(contracts.fromMinorUnits(1.5), null);
  assert.match(contracts.formatMoneyMinor(450000), /4,500/);
});

test("timestamps normalise to UTC and legacy review dates parse explicitly", () => {
  assert.equal(contracts.toIsoUtc("2026-12-20T12:00:00+01:00"), "2026-12-20T11:00:00.000Z");
  assert.equal(contracts.legacyDateToIso("20/12/2026"), "2026-12-20T00:00:00.000Z");
  assert.equal(contracts.legacyDateToIso("31/02/2026"), null);
  assert.equal(contracts.legacyDateToIso("Sample date"), null);
});

test("Lagos consultation slots convert to UTC", () => {
  assert.equal(contracts.lagosDateTimeToIso("2026-12-21", "09:00"), "2026-12-21T08:00:00.000Z");
  assert.equal(contracts.lagosDateTimeToIso("2026-12-21", "25:00"), null);
  assert.equal(contracts.lagosDateTimeToIso("2026-02-31", "09:00"), null);
});

test("legacy orders normalise to canonical DTOs and UI view models", () => {
  const legacy = {
    ref: "HB-LEGACY-REF",
    userId: "customer-1",
    created: "2026-12-20T12:00:00+01:00",
    updated: "2026-12-20T12:05:00+01:00",
    method: "delivery",
    address: { state: "Ogun", lga: "Ado-Odo/Ota" },
    items: [{ id: 7, name: "Classic Herbal Bitters", size: "500 ml", price: 4500, qty: 2 }],
    subtotal: 9000,
    fee: 2500,
    total: 11500,
    status: "Awaiting payment",
    paymentStatus: "pending",
    tracking: { events: [{ status: "Order placed", note: "Created", timestamp: "2026-12-20T12:00:00+01:00" }] }
  };
  const dto = contracts.normaliseOrderDto(legacy);
  assert.equal(dto.id, "HB-LEGACY-REF");
  assert.equal(dto.publicRef, "HB-LEGACY-REF");
  assert.equal(dto.orderStatus, "pending_payment");
  assert.equal(dto.paymentStatus, "pending");
  assert.equal(dto.totalMinor, 1150000);
  assert.equal(dto.items[0].productId, "7");
  assert.equal(dto.items[0].unitPriceMinor, 450000);
  assert.equal(dto.trackingEvents[0].status, "order_placed");
  assert.equal(dto.createdAt, "2026-12-20T11:00:00.000Z");

  const view = contracts.orderViewModel(dto);
  assert.equal(view.status, "Awaiting payment");
  assert.equal(view.total, 11500);
  assert.equal(view.items[0].price, 4500);
  assert.equal(view.tracking.events[0].status, "Order placed");
});

test("browser Store persists canonical order DTOs while exposing presentation view models", () => {
  const authSource = fs.readFileSync(path.join(root, "assets/js/auth.js"), "utf8");
  const storeObject = authSource.match(/const Store = (\{[\s\S]*?\n\});/)?.[1];
  assert.ok(storeObject, "Store adapter should exist");
  const memory = new Map([
    ["herbora_orders", JSON.stringify([{
      ref: "HB-LEGACY-REF", userId: "customer-1", created: "2026-12-20T12:00:00+01:00",
      method: "delivery", items: [{ id: 7, name: "Product", size: "500 ml", price: 4500, qty: 2 }],
      subtotal: 9000, fee: 2500, total: 11500, status: "Awaiting payment", paymentStatus: "pending",
      tracking: { currentLocation: "Igbesa", events: [{ status: "Order placed", note: "Created", timestamp: "2026-12-20T12:00:00+01:00" }] }
    }])],
    ["herbora_bookings", JSON.stringify([{
      ref: "HC-LEGACY-REF", userId: "customer-1", type: "paid", date: "2026-12-21", time: "09:00",
      minutes: 30, fee: 5000, name: "Customer Name", phone: "+2348012345678", reason: "Consultation",
      status: "Awaiting payment", paymentStatus: "pending", holdUntil: Date.parse("2026-12-20T12:10:00.000Z")
    }])],
    ["herbora_users", JSON.stringify([{
      id: "user-1", name: "Customer Name", email: "customer@example.com", phone: "+2348012345678",
      salt: "legacy-salt", hash: "legacy-hash", hashIterations: 150000,
      addresses: [{ label: "Home", street: "12 Demo Street", area: "Igbesa", state: "Ogun" }],
      createdAt: "2026-12-20T12:00:00+01:00"
    }])],
    ["herbora_store_settings", JSON.stringify({
      storeName: "Herbora", email: "hello@example.com", phone: "+2348012345678",
      whatsapp: "2348012345678", address: "Igbesa, Ogun", consultDays: [1, 3, 5],
      consultTimes: ["09:00", "13:00"], paidFee: 5000, daysAhead: 30,
      paymentSecret: "must-not-persist"
    })]
  ]);
  const store = vm.runInNewContext("(" + storeObject + ")", {
    HerboraContracts: contracts,
    localStorage: {
      getItem: key => memory.get(key) ?? null,
      setItem: (key, value) => memory.set(key, value),
    },
    console: { error() {} },
  });
  const view = store.read("herbora_orders", []);
  assert.equal(view[0].status, "Awaiting payment");
  assert.equal(view[0].total, 11500);
  assert.equal(view[0].tracking.currentLocation, "Igbesa");
  store.write("herbora_orders", view);
  const persisted = JSON.parse(memory.get("herbora_orders"))[0];
  assert.equal(persisted.orderStatus, "pending_payment");
  assert.equal(persisted.totalMinor, 1150000);
  assert.equal(persisted.trackingEvents[0].status, "order_placed");
  assert.equal(persisted.trackingCurrentLocation, "Igbesa");
  assert.equal(Object.hasOwn(persisted, "status"), false);

  const bookingView = store.read("herbora_bookings", []);
  assert.equal(bookingView[0].date, "2026-12-21");
  assert.equal(bookingView[0].time, "09:00");
  assert.equal(bookingView[0].fee, 5000);
  store.write("herbora_bookings", bookingView);
  const persistedBooking = JSON.parse(memory.get("herbora_bookings"))[0];
  assert.equal(persistedBooking.status, "held");
  assert.equal(persistedBooking.feeMinor, 500000);
  assert.equal(persistedBooking.startsAt, "2026-12-21T08:00:00.000Z");
  assert.equal(persistedBooking.holdExpiresAt, "2026-12-20T12:10:00.000Z");
  assert.equal(Object.hasOwn(persistedBooking, "date"), false);

  const userView = store.read("herbora_users", []);
  assert.equal(userView[0].addresses[0].street, "12 Demo Street");
  assert.equal(userView[0].addresses[0].area, "Igbesa");
  assert.equal(Object.hasOwn(userView[0], "salt"), false);
  assert.equal(Object.hasOwn(userView[0], "hash"), false);
  store.write("herbora_users", userView);
  const persistedUser = JSON.parse(memory.get("herbora_users"))[0];
  assert.equal(persistedUser.addresses[0].street, "12 Demo Street");
  assert.equal(persistedUser.addresses[0].area, "Igbesa");
  assert.ok(persistedUser.addresses[0].id);
  assert.equal(Object.hasOwn(persistedUser, "salt"), false);
  assert.equal(Object.hasOwn(persistedUser, "hash"), false);

  const settingsView = store.read("herbora_store_settings", {});
  assert.equal(settingsView.paidFee, 5000);
  assert.equal(settingsView.email, "hello@example.com");
  store.write("herbora_store_settings", settingsView);
  const persistedSettings = JSON.parse(memory.get("herbora_store_settings"));
  assert.equal(persistedSettings.consultation.feeMinor, 500000);
  assert.equal(persistedSettings.delivery.freeDeliveryThresholdMinor, 3000000);
  assert.equal(persistedSettings.publicContact.email, "hello@example.com");
  assert.equal(Object.hasOwn(persistedSettings, "paymentSecret"), false);
});

test("legacy consultation records normalise to Lagos ISO UTC booking DTOs", () => {
  const holdUntil = Date.parse("2026-12-20T12:10:00.000Z");
  const legacy = {
    ref: "HC-LEGACY-REF",
    userId: "customer-1",
    type: "paid",
    date: "2026-12-21",
    time: "09:00",
    minutes: 30,
    fee: 5000,
    name: "Customer Name",
    phone: "+2348012345678",
    reason: "Product consultation",
    status: "Awaiting payment",
    paymentStatus: "pending",
    holdUntil,
    created: "2026-12-20T12:00:00+01:00"
  };
  const dto = contracts.normaliseBookingDto(legacy);
  assert.equal(dto.id, "HC-LEGACY-REF");
  assert.equal(dto.publicRef, "HC-LEGACY-REF");
  assert.equal(dto.startsAt, "2026-12-21T08:00:00.000Z");
  assert.equal(dto.timeZone, "Africa/Lagos");
  assert.equal(dto.status, "held");
  assert.equal(dto.paymentStatus, "pending");
  assert.equal(dto.feeMinor, 500000);
  assert.equal(dto.holdExpiresAt, "2026-12-20T12:10:00.000Z");
  const view = contracts.bookingViewModel(dto);
  assert.equal(view.date, "2026-12-21");
  assert.equal(view.time, "09:00");
  assert.equal(view.status, "Awaiting payment");
  assert.equal(view.fee, 5000);
  assert.equal(view.holdUntil, holdUntil);
});

test("free consultations do not acquire a fake epoch hold", () => {
  const dto = contracts.normaliseBookingDto({
    ref: "HC-FREE-REF", userId: "customer-1", type: "free",
    date: "2026-12-21", time: "09:00", fee: 0,
    status: "Confirmed", paymentStatus: "not required", holdUntil: 0
  });
  assert.equal(dto.status, "confirmed");
  assert.equal(dto.paymentStatus, "not_required");
  assert.equal(dto.feeMinor, 0);
  assert.equal(dto.holdExpiresAt, null);
  assert.equal(contracts.bookingViewModel(dto).holdUntil, 0);
});

test("legacy products and categories map to canonical DTOs with one default variant", () => {
  const category = contracts.categoryViewModel({ id: "blends", name: "Herbal Blends", icon: "fa-bottle-droplet" });
  const product = contracts.normaliseProductDto({
    id: 1, slug: "classic-herbal-bitters", name: "Classic Herbal Bitters",
    category: "blends", price: 4500, size: "500 ml", inStock: true,
    featured: true, best: true, image: "", description: "Demo product."
  });
  assert.equal(category.id, "blends");
  assert.equal(category.slug, "herbal-blends");
  assert.equal(product.id, "1");
  assert.equal(product.categoryId, "blends");
  assert.equal(product.variants.length, 1);
  assert.equal(product.variants[0].priceMinor, 450000);
  assert.equal(product.variants[0].sizeLabel, "500 ml");
  assert.equal(product.variants[0].stockQty, null);
  assert.equal(product.variants[0].isAvailable, true);
  const view = contracts.productViewModel(product, [category]);
  assert.equal(view.categoryName, "Herbal Blends");
  assert.equal(view.price, 4500);
  assert.equal(view.inStock, true);
});

test("product availability derives from each variant's sellable quantity", () => {
  const product = contracts.normaliseProductDto({
    id: "product-x", slug: "product-x", name: "Product X", categoryId: "blends",
    variants: [
      { id: "variant-a", sizeLabel: "250 ml", priceMinor: 250000, stockQty: 3, reservedQty: 1 },
      { id: "variant-b", sizeLabel: "500 ml", priceMinor: 450000, stockQty: 1, reservedQty: 1 }
    ]
  });
  assert.equal(product.variants[0].isAvailable, true);
  assert.equal(product.variants[1].isAvailable, false);
  assert.equal(product.variants[1].stockQty, 1);
  assert.equal(product.variants[1].reservedQty, 1);
});

test("product view edits map back to the canonical primary variant", () => {
  const category = contracts.categoryViewModel({ id: "blends", name: "Herbal Blends" });
  const base = contracts.productViewModel({
    id: "1", slug: "classic-herbal-bitters", name: "Classic Herbal Bitters",
    categoryId: "blends", variants: [{ id: "variant-1", sizeLabel: "500 ml", priceMinor: 450000, stockQty: 3, reservedQty: 1 }]
  }, [category]);
  const updated = contracts.normaliseProductDto({
    ...base, price: 5000, size: "750 ml", best: true,
    image: "https://example.com/product.webp", inStock: false,
    variants: [{
      ...base.variants[0], priceMinor: 500000, sizeLabel: "750 ml",
      name: "750 ml", stockQty: 0, isAvailable: false
    }]
  });
  assert.equal(updated.variants[0].priceMinor, 500000);
  assert.equal(updated.variants[0].sizeLabel, "750 ml");
  assert.equal(updated.variants[0].stockQty, 0);
  assert.equal(updated.bestSeller, true);
  assert.equal(updated.images[0].url, "https://example.com/product.webp");
});

test("view-model round trips preserve reserved stock quantities", () => {
  const dto = contracts.normaliseProductDto({
    id: "product-x", slug: "product-x", name: "Product X", categoryId: "blends",
    variants: [{ id: "variant-x", sizeLabel: "500 ml", priceMinor: 450000, stockQty: 1, reservedQty: 1 }]
  });
  const view = contracts.productViewModel(dto, []);
  const roundTrip = contracts.normaliseProductDto(view);
  assert.equal(view.inStock, false);
  assert.equal(roundTrip.variants[0].stockQty, 1);
  assert.equal(roundTrip.variants[0].reservedQty, 1);
});

test("basket normalisation preserves variant IDs and clamps to sellable stock", () => {
  const cartSource = fs.readFileSync(path.join(root, "assets/js/cart.js"), "utf8");
  const variantExpression = cartSource.match(/const variantFor = ([^\n]+);/)?.[1];
  const quantityExpression = cartSource.match(/const availableQty = ([^\n]+);/)?.[1];
  const normaliseDeclaration = cartSource.match(/const normaliseLine = \(line\) => \{[\s\S]*?\n  \};/)?.[0];
  assert.ok(variantExpression && quantityExpression && normaliseDeclaration);
  const variantFor = vm.runInNewContext("(" + variantExpression + ")", {});
  const availableQty = vm.runInNewContext("(" + quantityExpression + ")", { MAX: 20 });
  const product = contracts.productViewModel({
    id: "product-x", slug: "product-x", name: "Product X", categoryId: "blends",
    variants: [{ id: "variant-x", sizeLabel: "500 ml", priceMinor: 450000, stockQty: 3, reservedQty: 1 }]
  });
  const findProduct = id => String(id) === "product-x" ? product : null;
  const normaliseLine = vm.runInNewContext(
    "(" + normaliseDeclaration.replace("const normaliseLine = ", "").replace(/;\s*$/, "") + ")",
    { MAX: 20, findProduct, variantFor, availableQty }
  );
  assert.deepEqual(JSON.parse(JSON.stringify(normaliseLine({ id: "product-x", qty: 5 }))), {
    id: "product-x", productId: "product-x", variantId: "variant-x", qty: 2
  });
  assert.equal(normaliseLine({ productId: "product-x", variantId: "variant-x", qty: 1 }).qty, 1);
});

test("checkout quote uses the selected variant price and sellable stock", () => {
  const ordersSource = fs.readFileSync(path.join(root, "assets/js/orders.js"), "utf8");
  const declaration = ordersSource.match(/const quote = \(lines, method, state\) => \{[\s\S]*?\n  \};/)?.[0];
  assert.ok(declaration, "checkout quote function should exist");
  const product = contracts.productViewModel({
    id: "product-x", slug: "product-x", name: "Product X", categoryId: "blends",
    variants: [
      { id: "small", sizeLabel: "250 ml", priceMinor: 250000, stockQty: 5, reservedQty: 1 },
      { id: "large", sizeLabel: "500 ml", priceMinor: 450000, stockQty: 1, reservedQty: 1 }
    ]
  });
  const quote = vm.runInNewContext(
    "(" + declaration.replace("const quote = ", "").replace(/;\s*$/, "") + ")",
    {
      findProduct: id => String(id) === "product-x" ? product : null,
      HerboraContracts: contracts,
      Delivery: { fee: () => 2500 }
    }
  );
  const valid = quote([{ productId: "product-x", variantId: "small", qty: 2 }], "delivery", "Ogun");
  assert.equal(valid.items.length, 1);
  assert.equal(valid.items[0].unitPriceMinor, 250000);
  assert.equal(valid.subtotal, 5000);
  assert.equal(valid.total, 7500);
  const overStock = quote([{ productId: "product-x", variantId: "small", qty: 5 }], "delivery", "Ogun");
  assert.equal(overStock.items.length, 0);
  const unavailable = quote([{ productId: "product-x", variantId: "large", qty: 1 }], "delivery", "Ogun");
  assert.equal(unavailable.items.length, 0);
});
test("user and address DTOs exclude demo credentials and assign stable address IDs", () => {
  const dto = contracts.normaliseUserDto({
    id: "user-1", name: "Customer Name", email: "CUSTOMER@example.com", phone: "+2348012345678",
    salt: "secret-salt", hash: "secret-hash",
    addresses: [{ label: "Home", street: "12 Demo Street", area: "Igbesa", state: "Ogun" }],
    createdAt: "2026-12-20T12:00:00+01:00"
  });
  assert.equal(dto.email, "customer@example.com");
  assert.equal(dto.addresses[0].id, "addr_user-1_1");
  assert.equal(dto.addresses[0].street, "12 Demo Street");
  assert.equal(dto.addresses[0].area, "Igbesa");
  assert.equal(Object.hasOwn(dto, "salt"), false);
  assert.equal(Object.hasOwn(dto, "hash"), false);
  const view = contracts.userViewModel(dto);
  assert.equal(view.addresses[0].street, "12 Demo Street");
  assert.equal(view.addresses[0].area, "Igbesa");
});
test("legacy browser credentials migrate out of canonical user records", () => {
  const authSource = fs.readFileSync(path.join(root, "assets/js/auth.js"), "utf8");
  const memory = new Map([["herbora_users", JSON.stringify([{
    id: "user-1", name: "Customer Name", email: "customer@example.com", phone: "+2348012345678",
    salt: "legacy-salt", hash: "legacy-hash", hashIterations: 150000, addresses: []
  }])]]);
  vm.runInNewContext(authSource + "\nglobalThis.__AuthForTest = Auth;", {
    HerboraContracts: contracts,
    localStorage: { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: key => memory.delete(key) },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    console: { warn() {}, error() {} }
  });
  const profile = JSON.parse(memory.get("herbora_users"))[0];
  const credentials = JSON.parse(memory.get("herbora_demo_credentials"))["user-1"];
  assert.equal(Object.hasOwn(profile, "salt"), false);
  assert.equal(Object.hasOwn(profile, "hash"), false);
  assert.equal(credentials.salt, "legacy-salt");
  assert.equal(credentials.hash, "legacy-hash");
  assert.equal(credentials.iterations, 150000);
});
test("store settings map legacy naira fields to a public DTO", () => {
  const dto = contracts.normaliseSettingsDto({
    storeName: "Herbora", email: "hello@example.com", paidFee: 5000,
    consultDays: [1, 3, 5], consultTimes: ["13:00", "invalid", "09:00"], daysAhead: 30,
    paymentSecret: "private", smtpPassword: "private"
  });
  assert.equal(dto.consultation.feeMinor, 500000);
  assert.deepEqual(Array.from(dto.consultation.days), [1, 3, 5]);
  assert.deepEqual(Array.from(dto.consultation.times), ["09:00", "13:00"]);
  assert.equal(dto.delivery.freeDeliveryThresholdMinor, 3000000);
  assert.equal(Object.hasOwn(dto, "paymentSecret"), false);
  assert.equal(Object.hasOwn(dto, "smtpPassword"), false);
  const view = contracts.settingsViewModel(dto);
  assert.equal(view.paidFee, 5000);
  assert.equal(view.storeName, "Herbora");
});

test("async API adapter uses the repository driver and returns Promises", async () => {
  const repositorySource = fs.readFileSync(path.join(root, "assets/js/core/repository.js"), "utf8");
  const apiSource = fs.readFileSync(path.join(root, "assets/js/api.js"), "utf8");
  const memory = new Map([["herbora_products", JSON.stringify([{
    id: "product-1", slug: "product-one", name: "Product One", categoryId: "blends",
    variants: [{ id: "variant-1", sizeLabel: "250 ml", priceMinor: 250000, stockQty: 4, reservedQty: 1 }]
  }])]]);
  const context = {
    window: { HERBORA_API_CONFIG: { driver: "local" }, dispatchEvent() {} },
    localStorage: {
      getItem: key => memory.get(key) ?? null,
      setItem: (key, value) => memory.set(key, value),
      removeItem: key => memory.delete(key)
    },
    document: { querySelector: () => null },
    URLSearchParams,
    console,
    HerboraContracts: contracts,
    HERBORA: { categories: [], products: [{ id: "product-1", slug: "product-one", name: "Product One", status: "active", variants: [{ id: "variant-1", sizeLabel: "250 ml", priceMinor: 250000, stockQty: 4, reservedQty: 1, isAvailable: true }] }] },
    Auth: { user: () => ({ id: "user-1" }) },
    Cart: { items: () => [], add: (...args) => args, removeOrdered: () => true },
    Orders: {
      quote: (...args) => args,
      place: (userId, details) => ({ userId, details }),
      find: reference => ({ ref: reference }),
      forUser: userId => [{ userId }],
      lookup: (reference, phone) => ({ reference, phone }),
      pay: (reference, userId, outcome) => ({ reference, userId, outcome })
    },
    Bookings: {
      available: (date, time) => time === "09:00",
      create: (userId, details) => ({ userId, details }),
      find: (reference, userId) => ({ reference, userId }),
      forUser: userId => [{ userId }],
      pay: (reference, userId, outcome) => ({ reference, userId, outcome }),
      cancel: (reference, userId) => ({ reference, userId })
    },
    Consult: { times: ["09:00", "10:00"] },
    crypto: { randomUUID: () => "report-id" },
    CustomEvent: class CustomEvent { constructor(type, options) { this.type = type; this.detail = options?.detail; } }
  };
  vm.runInNewContext(repositorySource, context);
  context.HerboraRepository = context.window.HerboraRepository;
  vm.runInNewContext(apiSource, context);
  const api = context.window.HerboraApi;
  const pending = api.read("herbora_products", []);
  assert.equal(typeof pending.then, "function");
  const products = await pending;
  assert.equal(products[0].price, 2500);
  assert.equal(products[0].variants[0].id, "variant-1");
  const created = await api.orders.create({ lines: [], method: "pickup" });
  assert.equal(created.userId, "user-1");
  const slots = await api.bookings.slots("2026-12-21");
  assert.deepEqual(Array.from(slots), ["09:00"]);
  await api.write("herbora_orders", []);
  assert.deepEqual(JSON.parse(memory.get("herbora_orders")), []);
  const addResult = await api.cart.add("product-1", 4, "variant-1");
  assert.equal(addResult.ok, true);
  assert.equal(addResult.qty, 3);
  assert.equal(JSON.parse(memory.get("herbora_cart_user-1"))[0].qty, 3);
  assert.equal((await api.cart.items())[0].qty, 3);
  await api.cart.update("product-1", "variant-1", 2);
  assert.equal((await api.cart.items())[0].qty, 2);
  await api.cart.remove("product-1", "variant-1");
  assert.deepEqual(Array.from(await api.cart.items()), []);
});

test("HTTP API adapter sends same-origin credentials and CSRF token and reports auth errors", async () => {
  const apiSource = fs.readFileSync(path.join(root, "assets/js/api.js"), "utf8");
  const calls = [];
  const events = [];
  let responseMode = "success";
  const context = {
    window: {
      HERBORA_API_CONFIG: { driver: "http", baseUrl: "/api" },
      dispatchEvent: event => events.push(event)
    },
    document: { querySelector: () => ({ content: "csrf-token-value" }) },
    URLSearchParams,
    fetch: async (url, options) => {
      calls.push({ url, options });
      if (responseMode === "unauthorized") return {
        ok: false, status: 401, json: async () => ({ message: "Please sign in", code: "unauthenticated" })
      };
      return { ok: true, status: 200, json: async () => ({ data: { ok: true } }) };
    },
    CustomEvent: class CustomEvent { constructor(type, options) { this.type = type; this.detail = options?.detail; } }
  };
  vm.runInNewContext(apiSource, context);
  const api = context.window.HerboraApi;
  const data = await api.read("herbora_products");
  assert.equal(data.ok, true);
  assert.equal(calls[0].url, "/api/products");
  assert.equal(calls[0].options.credentials, "same-origin");
  assert.equal(calls[0].options.headers["X-CSRF-Token"], "csrf-token-value");
  await api.write("herbora_orders", []);
  assert.equal(calls[1].options.method, "PUT");
  assert.equal(calls[1].url, "/api/admin/orders");
  responseMode = "unauthorized";
  await assert.rejects(api.request("GET", "/auth/me"), error => error.status === 401 && error.code === "unauthenticated");
  assert.equal(events[0].type, "herbora:auth-error");
  assert.equal(events[0].detail.status, 401);
});

test("API bootstrap loads categories before products and applies public settings", async () => {
  const apiSource = fs.readFileSync(path.join(root, "assets/js/api.js"), "utf8");
  const calls = [];
  const context = {
    window: { HERBORA_API_CONFIG: { driver: "http" }, dispatchEvent() {} },
    document: { querySelector: () => null },
    URLSearchParams,
    fetch: async (url) => {
      calls.push(url);
      const data = url === "/api/categories"
        ? [{ id: "blends", name: "Herbal Blends" }]
        : url === "/api/products"
          ? [{ id: "product-1", slug: "product-one", name: "Product One", categoryId: "blends", variants: [{ id: "v1", sizeLabel: "250 ml", priceMinor: 250000, stockQty: 4, reservedQty: 0 }] }]
          : { storeName: "Herbora Preview", email: "hello@example.com" };
      return { ok: true, status: 200, json: async () => ({ data }) };
    },
    HerboraContracts: contracts,
    HERBORA: { categories: [], products: [], config: { name: "Herbora" } },
    Auth: { user: () => null },
    CustomEvent: class CustomEvent { constructor(type, options) { this.type = type; this.detail = options?.detail; } }
  };
  vm.runInNewContext(apiSource, context);
  const result = await context.window.HerboraApi.bootstrap();
  assert.deepEqual(calls, ["/api/categories", "/api/products", "/api/settings/public"]);
  assert.equal(result.categories[0].id, "blends");
  assert.equal(result.products[0].id, "product-1");
  assert.equal(result.products[0].categoryName, "Herbal Blends");
  assert.equal(result.settings.name, "Herbora Preview");
});
