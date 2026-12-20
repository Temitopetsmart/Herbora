/* ============================================================
   HERBORA ASYNC DATA ACCESS ADAPTER
   Local preview driver is the default. PHP integration enables
   the HTTP driver through window.HERBORA_API_CONFIG.
============================================================ */
(function () {
  "use strict";

  const config = window.HERBORA_API_CONFIG || {};
  const state = {
    driver: config.driver === "http" ? "http" : "local",
    baseUrl: String(config.baseUrl || "/api").replace(/\/+$/, ""),
  };

  const resources = Object.freeze({
    herbora_products: { read: "/products", write: "/admin/products" },
    herbora_categories: { read: "/categories", write: "/admin/categories" },
    herbora_orders: { read: "/admin/orders", write: "/admin/orders" },
    herbora_bookings: { read: "/admin/consultations", write: "/admin/consultations" },
    herbora_reviews: { read: "/admin/reviews", write: "/admin/reviews" },
    herbora_reports: { read: "/admin/review-reports", write: "/admin/review-reports" },
    herbora_users: { read: "/admin/customers", write: null },
    herbora_store_settings: { read: "/settings/public", write: "/admin/settings" },
    herbora_recent: { read: "/preferences/recent-products", write: "/preferences/recent-products" },
    herbora_admin_team: { read: "/admin/team", write: "/admin/team" },
    herbora_launch_checklist: { read: "/admin/launch-checklist", write: "/admin/launch-checklist" },
  });

  class ApiError extends Error {
    constructor(message, status = 0, code = "request_failed", details = null) {
      super(message);
      this.name = "ApiError";
      this.status = status;
      this.code = code;
      this.details = details;
    }
  }

  const queryString = (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        query.set(key, Array.isArray(value) ? value.join(",") : String(value));
      }
    });
    const result = query.toString();
    return result ? "?" + result : "";
  };

  const request = async (method, path, body = null, params = {}) => {
    const url = state.baseUrl + path + queryString(params);
    const headers = { Accept: "application/json" };
    if (body !== null) headers["Content-Type"] = "application/json";
    const csrf = document.querySelector('meta[name="csrf-token"]')?.content;
    if (csrf) headers["X-CSRF-Token"] = csrf;

    let response;
    try {
      response = await fetch(url, {
        method,
        credentials: "same-origin",
        headers,
        body: body === null ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      throw new ApiError("The server could not be reached. Check your connection and try again.", 0, "network_error", error);
    }

    const payload = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      const message = payload?.message || (response.status >= 500
        ? "The service is temporarily unavailable. Please try again."
        : "The request could not be completed.");
      const error = new ApiError(message, response.status, payload?.code || "request_failed", payload?.errors || null);
      if (response.status === 401 || response.status === 403) {
        window.dispatchEvent(new CustomEvent("herbora:auth-error", { detail: { status: response.status, code: error.code } }));
      }
      throw error;
    }
    return payload && Object.prototype.hasOwnProperty.call(payload, "data") ? payload.data : payload;
  };

  const resourceKey = (key) => String(key).replace(/^herbora_/, "");
  const toViewModel = (key, value) => {
    if (key === "herbora_orders" && Array.isArray(value)) return value.map((item) => HerboraContracts.orderViewModel(item));
    if (key === "herbora_bookings" && Array.isArray(value)) return value.map((item) => HerboraContracts.bookingViewModel(item));
    if (key === "herbora_categories" && Array.isArray(value)) return value.map((item) => HerboraContracts.categoryViewModel(item));
    if (key === "herbora_products" && Array.isArray(value)) return value.map((item) => HerboraContracts.productViewModel(item, HERBORA.categories));
    if (key === "herbora_users" && Array.isArray(value)) return value.map((item) => HerboraContracts.userViewModel(item));
    if (key === "herbora_store_settings" && value && typeof value === "object") return HerboraContracts.settingsViewModel(value);
    return value;
  };
  const toDto = (key, value) => {
    if (key === "herbora_orders" && Array.isArray(value)) return value.map((item) => HerboraContracts.normaliseOrderDto(item));
    if (key === "herbora_bookings" && Array.isArray(value)) return value.map((item) => HerboraContracts.normaliseBookingDto(item));
    if (key === "herbora_categories" && Array.isArray(value)) return value.map((item) => HerboraContracts.normaliseCategoryDto(item));
    if (key === "herbora_products" && Array.isArray(value)) return value.map((item) => HerboraContracts.normaliseProductDto(item));
    if (key === "herbora_users" && Array.isArray(value)) return value.map((item) => HerboraContracts.normaliseUserDto(item));
    if (key === "herbora_store_settings" && value && typeof value === "object") return HerboraContracts.normaliseSettingsDto(value);
    return value;
  };

  const read = async (key, fallback = []) => {
    if (state.driver === "local") {
      const value = await HerboraRepository.get(resourceKey(key), fallback);
      return toViewModel(key, value);
    }
    const endpoint = resources[key]?.read;
    if (!endpoint) throw new ApiError("No API read endpoint is configured for " + key + ".", 0, "unsupported_resource");
    return toViewModel(key, await request("GET", endpoint));
  };

  const write = async (key, value) => {
    if (state.driver === "local") {
      await HerboraRepository.set(resourceKey(key), toDto(key, value));
      return toViewModel(key, value);
    }
    const endpoint = resources[key]?.write;
    if (!endpoint) throw new ApiError("This resource cannot be changed through this API operation.", 405, "method_not_allowed");
    return toViewModel(key, await request("PUT", endpoint, toDto(key, value)));
  };

  const run = (local, method, path, body, params, transform = null) => {
    if (state.driver === "local") return Promise.resolve().then(local);
    return request(method, path, body, params).then((value) => transform ? transform(value) : value);
  };
  const mapOne = (mapper) => (value) => value ? mapper(value) : null;
  const mapList = (mapper) => (value) => Array.isArray(value) ? value.map(mapper) : [];
  const quoteViewModel = (value) => {
    const quote = value && typeof value === "object" ? value : {};
    const items = Array.isArray(quote.items) ? quote.items.map((item) => {
      const unitPriceMinor = Number(item.unitPriceMinor ?? item.priceMinor ?? 0);
      return {
        id: String(item.productId ?? item.id ?? ""),
        productId: String(item.productId ?? item.id ?? ""),
        variantId: item.variantId == null ? null : String(item.variantId),
        name: String(item.name ?? "Product"),
        size: String(item.variantLabel ?? item.size ?? ""),
        variantLabel: String(item.variantLabel ?? item.size ?? ""),
        qty: Number(item.qty ?? item.quantity ?? 0),
        unitPriceMinor,
        price: HerboraContracts.fromMinorUnits(unitPriceMinor) ?? Number(item.price ?? 0),
      };
    }) : [];
    const subtotalMinor = quote.subtotalMinor == null ? HerboraContracts.toMinorUnits(quote.subtotal) : Number(quote.subtotalMinor);
    const feeMinor = quote.deliveryFeeMinor == null ? HerboraContracts.toMinorUnits(quote.fee) : Number(quote.deliveryFeeMinor);
    const totalMinor = quote.totalMinor == null ? HerboraContracts.toMinorUnits(quote.total) : Number(quote.totalMinor);
    return {
      items,
      subtotal: HerboraContracts.fromMinorUnits(subtotalMinor) ?? 0,
      fee: feeMinor == null ? null : HerboraContracts.fromMinorUnits(feeMinor),
      total: HerboraContracts.fromMinorUnits(totalMinor) ?? 0,
      subtotalMinor,
      deliveryFeeMinor: feeMinor,
      totalMinor,
      currency: String(quote.currency || "NGN"),
    };
  };
  const cartStorageKey = () => {
    const user = Auth.user();
    return user ? "cart_" + String(user.id) : "cart";
  };
  const cartVariant = (product, variantId) =>
    product?.variants?.find((variant) => String(variant.id) === String(variantId)) ||
    product?.variants?.find((variant) => variant.isAvailable) || product?.variants?.[0] || null;
  const cartLimit = (variant) => !variant ? 0 : variant.stockQty == null
    ? (variant.isAvailable ? 20 : 0)
    : Math.min(20, Math.max(0, Number(variant.stockQty) - (Number(variant.reservedQty) || 0)));
  const localCartItems = async () => {
    const stored = await HerboraRepository.get(cartStorageKey(), []);
    if (!Array.isArray(stored)) return [];
    return stored.map((line) => {
      const productId = String(line?.productId ?? line?.id ?? "");
      const product = HERBORA.products.find((item) => String(item.id) === productId);
      const variant = cartVariant(product, line?.variantId);
      const qty = Number(line?.qty);
      const limit = cartLimit(variant);
      if (!product || product.status === "archived" || !variant || !Number.isInteger(qty) || qty < 1 || limit < 1) return null;
      return { id: productId, productId, variantId: String(variant.id), qty: Math.min(qty, limit) };
    }).filter(Boolean);
  };
  const saveLocalCart = async (items) => {
    await HerboraRepository.set(cartStorageKey(), items.map(({ productId, variantId, qty }) => ({ productId, variantId, qty })));
    return true;
  };

  const api = {
    get driver() { return state.driver; },
    get baseUrl() { return state.baseUrl; },
    async bootstrap() {
      const categories = await api.catalogue.categories();
      HERBORA.categories = Array.isArray(categories) ? categories : [];
      const products = await api.catalogue.list();
      const settings = await api.settings.public();
      HERBORA.products = Array.isArray(products) ? products : [];
      if (settings && typeof settings === "object") {
        Object.assign(HERBORA.config, settings, { name: settings.storeName || HERBORA.config.name });
      }
      return { categories: HERBORA.categories, products: HERBORA.products, settings: HERBORA.config };
    },
    configure(options = {}) {
      if (options.driver !== undefined) {
        if (!["local", "http"].includes(options.driver)) throw new TypeError("API driver must be local or http.");
        state.driver = options.driver;
      }
      if (options.baseUrl !== undefined) {
        const baseUrl = String(options.baseUrl || "").trim().replace(/\/+$/, "");
        if (state.driver === "http" && !baseUrl) throw new TypeError("An API base URL is required for the HTTP driver.");
        state.baseUrl = baseUrl || "/api";
      }
      return { driver: state.driver, baseUrl: state.baseUrl };
    },
    request,
    read,
    write,

    auth: {
      current: () => run(() => Auth.user(), "GET", "/auth/me", null, null, mapOne(HerboraContracts.userViewModel)),
      login: (credentials) => run(() => Auth.login(credentials.email, credentials.password), "POST", "/auth/login", credentials, null, mapOne(HerboraContracts.userViewModel)),
      register: (details) => run(() => Auth.register(details), "POST", "/auth/register", details, null, mapOne(HerboraContracts.userViewModel)),
      logout: () => run(() => Auth.logout(), "POST", "/auth/logout", {}),
      update: (changes) => run(() => Auth.update(changes), "PATCH", "/account", changes, null, mapOne(HerboraContracts.userViewModel)),
    },

    catalogue: {
      list: (params = {}) => run(
        () => read("herbora_products", HERBORA.products).then((items) => items.filter((product) => product.status !== "archived")),
        "GET", "/products", null, params, mapList((item) => HerboraContracts.productViewModel(item, HERBORA.categories))
      ),
      product: (slug) => run(
        () => HERBORA.products.find((product) => product.slug === String(slug) && product.status !== "archived") || null,
        "GET", "/products/" + encodeURIComponent(String(slug)), null, null,
        mapOne((item) => HerboraContracts.productViewModel(item, HERBORA.categories))
      ),
      categories: () => run(() => read("herbora_categories", HERBORA.categories), "GET", "/categories", null, null, mapList(HerboraContracts.categoryViewModel)),
    },

    cart: {
      items: () => run(() => localCartItems(), "GET", "/cart"),
      add: (productId, quantity = 1, variantId = null) => run(async () => {
        const product = HERBORA.products.find((item) => String(item.id) === String(productId));
        const variant = cartVariant(product, variantId);
        const limit = cartLimit(variant);
        const amount = Number(quantity);
        if (!product || product.status === "archived" || !variant || limit < 1 || !Number.isInteger(amount) || amount < 1) {
          return { ok: false, reason: "unavailable", limit: 0 };
        }
        const items = await localCartItems();
        const line = items.find((item) => item.productId === String(product.id) && item.variantId === String(variant.id));
        const current = line ? line.qty : 0;
        if (current >= limit) return { ok: false, reason: "limit", limit, productName: product.name };
        const qty = Math.min(current + amount, limit);
        if (line) line.qty = qty;
        else items.push({ id: String(product.id), productId: String(product.id), variantId: String(variant.id), qty });
        await saveLocalCart(items);
        return { ok: true, qty, limit, productName: product.name, capped: qty < current + amount };
      }, "POST", "/cart/items", { productId, variantId, quantity }),
      update: (productId, variantId, quantity) => run(async () => {
        const items = await localCartItems();
        const line = items.find((item) => item.productId === String(productId) && item.variantId === String(variantId));
        if (!line) return false;
        const product = HERBORA.products.find((item) => String(item.id) === String(productId));
        const variant = cartVariant(product, variantId);
        const limit = cartLimit(variant);
        const qty = Number(quantity);
        if (!Number.isInteger(qty) || qty < 0 || qty > limit) return false;
        if (qty === 0) return saveLocalCart(items.filter((item) => item !== line));
        line.qty = qty;
        return saveLocalCart(items);
      }, "PATCH", "/cart/items/" + encodeURIComponent(String(productId)) + "/" + encodeURIComponent(String(variantId)), { quantity }),
      remove: (productId, variantId) => run(async () => {
        const items = await localCartItems();
        return saveLocalCart(items.filter((item) => !(item.productId === String(productId) && item.variantId === String(variantId))));
      }, "DELETE", "/cart/items/" + encodeURIComponent(String(productId)) + "/" + encodeURIComponent(String(variantId))),
      clear: () => run(async () => saveLocalCart([]), "DELETE", "/cart/items"),
      replace: (items) => run(() => saveLocalCart(Array.isArray(items) ? items : []), "PUT", "/cart", { items }),
      removeOrdered: (lines) => run(async () => {
        const items = await localCartItems();
        const remaining = items.map((item) => {
          const orderedQty = (Array.isArray(lines) ? lines : []).filter((line) =>
            String(line.productId ?? line.id ?? "") === item.productId && String(line.variantId || "") === item.variantId
          ).reduce((sum, line) => sum + (Number(line.qty) || 0), 0);
          return { ...item, qty: item.qty - orderedQty };
        }).filter((item) => item.qty > 0);
        await saveLocalCart(remaining);
        return remaining;
      }, "POST", "/cart/checkout/complete", { items: lines }),
    },

    orders: {
      quote: (lines, method, stateName) => run(
        () => Orders.quote(lines, method, stateName), "POST", "/orders/quote",
        { items: lines, method, state: stateName }, null, quoteViewModel
      ),
      create: (details) => run(() => Orders.place(Auth.user()?.id, details), "POST", "/orders", details, null, mapOne(HerboraContracts.orderViewModel)),
      get: (reference) => run(
        () => Orders.find(reference, Auth.user()?.id), "GET", "/orders/" + encodeURIComponent(String(reference)),
        null, null, mapOne(HerboraContracts.orderViewModel)
      ),
      mine: (userId) => run(
        () => Orders.forUser(userId), "GET", "/orders", null, null, mapList(HerboraContracts.orderViewModel)
      ),
      track: (reference, phone) => run(
        () => Orders.lookup(reference, phone), "POST", "/orders/track", { reference, phone },
        null, mapOne(HerboraContracts.orderViewModel)
      ),
      startPayment: (reference, userId, outcome = "paid", guestPhone = null) => run(
        () => Orders.pay(reference, userId, outcome),
        "POST", "/orders/" + encodeURIComponent(String(reference)) + "/payment",
        guestPhone ? { phone: guestPhone } : {}, null, mapOne((value) => value)
      ),
      verify: (reference, userId = null, guestPhone = null) => run(
        () => guestPhone ? Orders.lookup(reference, guestPhone) : Orders.find(reference, userId),
        "POST", "/orders/" + encodeURIComponent(String(reference)) + "/payment/verify",
        guestPhone ? { phone: guestPhone } : {}, null, mapOne(HerboraContracts.orderViewModel)
      ),
      requestCancellation: (reference, userId = null, reason = "", guestPhone = null) => run(
        () => Orders.requestCancellation(reference, userId, reason, guestPhone),
        "POST", "/orders/" + encodeURIComponent(String(reference)) + "/cancellation-request",
        { reason, ...(guestPhone ? { phone: guestPhone } : {}) }, null, mapOne(HerboraContracts.orderViewModel)
      ),
    },

    bookings: {
      slots: (date) => run(
        async () => {
          const checks = await Promise.all(Consult.times.map((time) => Bookings.available(date, time)));
          return Consult.times.filter((time, index) => checks[index]);
        }, "GET", "/consultations/slots", null, { date }
      ),
      create: (details) => run(() => Bookings.create(Auth.user()?.id, details), "POST", "/consultations", details, null, mapOne(HerboraContracts.bookingViewModel)),
      get: (reference) => run(
        () => Bookings.find(reference, Auth.user()?.id), "GET", "/consultations/" + encodeURIComponent(String(reference)),
        null, null, mapOne(HerboraContracts.bookingViewModel)
      ),
      mine: (userId) => run(() => Bookings.forUser(userId), "GET", "/consultations", null, null, mapList(HerboraContracts.bookingViewModel)),
      startPayment: (reference, userId, outcome = "paid") => run(
        () => Bookings.pay(reference, userId, outcome),
        "POST", "/consultations/" + encodeURIComponent(String(reference)) + "/payment",
        null, null, mapOne(HerboraContracts.bookingViewModel)
      ),
      cancel: (reference, userId) => run(
        () => Bookings.cancel(reference, userId),
        "POST", "/consultations/" + encodeURIComponent(String(reference)) + "/cancel", {},
        null, mapOne(HerboraContracts.bookingViewModel)
      ),
    },

    reviews: {
      listForProduct: (productId) => run(
        async () => (await read("herbora_reviews", [])).filter((review) =>
          String(review.productId) === String(productId) && review.status === "approved"
        ),
        "GET", "/products/" + encodeURIComponent(String(productId)) + "/reviews"
      ),
      report: (reviewId, reporterUserId, reason = "customer_report") => run(async () => {
        const reports = await read("herbora_reports", []);
        const list = Array.isArray(reports) ? reports.map((item) => typeof item === "string" ? {
          id: "legacy-" + item, reviewId: item, reporterUserId: null, reason: "legacy_report",
          status: "open", createdAt: null, updatedAt: null
        } : item).filter(Boolean) : [];
        if (list.some((item) => String(item.reviewId) === String(reviewId) && item.status === "open")) return false;
        const now = new Date().toISOString();
        await write("herbora_reports", [...list, {
          id: crypto.randomUUID(), reviewId: String(reviewId), reporterUserId: reporterUserId ? String(reporterUserId) : null,
          reason, status: "open", createdAt: now, updatedAt: now,
        }]);
        return true;
      }, "POST", "/reviews/" + encodeURIComponent(String(reviewId)) + "/reports", { reason }),
    },

    settings: {
      public: () => run(
        () => read("herbora_store_settings", {}),
        "GET", "/settings/public", null, null, mapOne(HerboraContracts.settingsViewModel)
      ),
    },

    admin: {
      read: (key, fallback = []) => {
        if (key === "herbora_store_settings") {
          return run(() => read(key, fallback), "GET", "/admin/settings", null, null, mapOne(HerboraContracts.settingsViewModel));
        }
        if (key === "herbora_orders") {
          return run(async () => {
            const orders = await read(key, fallback);
            const current = [];
            for (const order of orders) current.push(await Orders.expireIfNeeded(order));
            return current;
          }, "GET", "/admin/orders", null, null, mapList(HerboraContracts.orderViewModel));
        }
        return read(key, fallback);
      },
      write: (key, value) => write(key, value),
      settings: {
        get: () => run(() => read("herbora_store_settings", {}), "GET", "/admin/settings"),
        save: (value) => run(() => write("herbora_store_settings", value), "PUT", "/admin/settings", value),
      },
      orders: {
        updateStatus: (updated) => run(async () => {
          const orders = await read("herbora_orders", []);
          const current = orders.find((item) => item.ref === updated.ref);
          if (!current) throw new ApiError("Order not found.", 404, "order_not_found");
          if (updated.orderStatus === "cancelled" && current.paymentStatus === "paid") throw new ApiError("Paid orders require the cancellation and refund approval process.", 409, "paid_order_requires_review");
          if (updated.orderStatus === "cancelled" && current.paymentStatus === "processing") throw new ApiError("Wait for payment verification before cancelling this order.", 409, "payment_verification_pending");
          if (updated.orderStatus === "cancelled" && ["expired", "delivered", "collected"].includes(current.orderStatus)) throw new ApiError("This order is no longer eligible for cancellation.", 409, "order_not_cancellable");
          const next = orders.map((item) => item.ref === updated.ref ? updated : item);
          await write("herbora_orders", next);
          if (updated.orderStatus === "cancelled") await Orders.releaseReservation(updated, false);
          return updated;
        }, "PATCH", "/admin/orders/" + encodeURIComponent(String(updated.ref)) + "/status", {
          status: updated.orderStatus,
          location: updated.trackingCurrentLocation || null,
          note: updated.trackingEvents?.[updated.trackingEvents.length - 1]?.note || ""
        }, null, mapOne(HerboraContracts.orderViewModel)),
      },
    },
  };

  window.HerboraApi = Object.freeze(api);
})();
