/* Browser-only order model for the Herbora preview. Replace with a server API before launch. */
const Orders = (() => {
  const KEY = "herbora_orders";
  const all = async () => {
    const records = await HerboraApi.read(KEY, []);
    return Array.isArray(records) ? records.filter((order) => order && typeof order === "object") : [];
  };
  const code = (prefix) => prefix + "-" + crypto.randomUUID().replaceAll("-", "").slice(0, 20).toUpperCase();
  const reserveStock = async (lines) => {
    const products = await HerboraApi.read("herbora_products", HERBORA.products);
    const next = products.map((product) => ({ ...product, variants: (product.variants || []).map((variant) => ({ ...variant })) }));
    for (const line of lines) {
      const product = next.find((item) => String(item.id) === String(line.productId));
      const variant = product?.variants.find((item) => String(item.id) === String(line.variantId));
      if (!variant || variant.stockQty == null) continue;
      const available = Number(variant.stockQty) - (Number(variant.reservedQty) || 0);
      if (!Number.isSafeInteger(available) || available < line.qty) throw new Error("Stock changed while creating your order. Please review your basket.");
      variant.reservedQty = (Number(variant.reservedQty) || 0) + line.qty;
    }
    await HerboraApi.write("herbora_products", next);
    HERBORA.products = next;
  };
  const releaseStock = async (order, commit = false) => {
    const products = await HerboraApi.read("herbora_products", HERBORA.products);
    const next = products.map((product) => {
      const variants = (product.variants || []).map((variant) => {
        const qty = (order.items || []).filter((line) => String(line.productId ?? line.id) === String(product.id) && String(line.variantId) === String(variant.id)).reduce((sum, line) => sum + (Number(line.qty) || 0), 0);
        if (!qty || variant.stockQty == null) return variant;
        const reservedQty = Math.max(0, (Number(variant.reservedQty) || 0) - qty);
        return { ...variant, reservedQty, stockQty: commit ? Math.max(0, Number(variant.stockQty) - qty) : variant.stockQty };
      });
      return { ...product, variants };
    });
    await HerboraApi.write("herbora_products", next);
    HERBORA.products = next;
  };

  const quote = (lines, method, state) => {
    const items = lines.flatMap((line) => {
      const productId = String(line.productId ?? line.id ?? "");
      const product = findProduct(productId);
      const variant = product?.variants?.find((item) => String(item.id) === String(line.variantId)) || product?.variants?.find((item) => item.isAvailable) || product?.variants?.[0];
      const qty = Number(line.qty);
      const availableQty = !variant ? 0 : variant.stockQty == null ? (variant.isAvailable ? 20 : 0) : Math.max(0, Number(variant.stockQty) - (Number(variant.reservedQty) || 0));
      if (!product || product.status === "archived" || !variant || !variant.isAvailable || !Number.isInteger(qty) || qty < 1 || qty > availableQty) return [];
      const price = HerboraContracts.fromMinorUnits(variant.priceMinor) ?? product.price;
      return [{ id: String(product.id), productId: String(product.id), variantId: String(variant.id), name: product.name, size: variant.sizeLabel || product.size, variantLabel: variant.sizeLabel || product.size, price, unitPriceMinor: variant.priceMinor, qty }];
    });
    const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
    const fee = method === "pickup" ? 0 : state ? Delivery.fee(state, subtotal) : null;
    return { items, subtotal, fee, total: subtotal + (fee || 0) };
  };

  const place = async (userId, { lines, method, address, contact, payWith, clientRequestId }) => {
    if (!Array.isArray(lines) || !lines.length) throw new Error("Your basket is empty.");
    if (!["delivery", "pickup"].includes(method)) throw new Error("Choose a valid fulfilment method.");
    if (!contact || String(contact.name || "").trim().length < 2 || !/^\+?[0-9\s-]{7,16}$/.test(String(contact.phone || "").trim()) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(contact.email || "").trim())) {
      throw new Error("Enter a valid customer name, phone number and email address.");
    }
    if (method === "delivery" && (!address || !Delivery.states.includes(address.state) || !String(address.area || "").trim() || !String(address.street || "").trim())) {
      throw new Error("Enter a complete delivery address.");
    }
    if (!["Card", "Bank transfer"].includes(payWith)) throw new Error("Choose a valid payment method.");
    const orders = await all();
    const customerId = userId == null ? null : String(userId);
    const duplicate = clientRequestId && orders.find((order) => order.clientRequestId === clientRequestId);
    if (duplicate) return duplicate;
    const phoneKey = (value) => String(value || "").replace(/\D/g, "");
    const unpaid = orders.find((order) => (customerId ? order.userId === customerId : !order.userId && phoneKey(order.contact?.phone) === phoneKey(contact.phone)) && !["paid", "expired", "refunded"].includes(order.paymentStatus) && order.orderStatus !== "cancelled" && Date.parse(order.expiresAt || "") > Date.now());
    if (unpaid) {
      const error = new Error("You already have an unpaid order. Continue payment or wait for it to expire before creating another.");
      error.code = "unpaid_order_exists";
      error.orderRef = unpaid.ref;
      throw error;
    }
    const created = new Date().toISOString();
    const quoteData = quote(lines, method, address?.state);
    if (!quoteData.items.length || quoteData.items.length !== lines.length || quoteData.items.some((item) => item.qty > 20) || !Number.isFinite(quoteData.total) || quoteData.total <= 0 || quoteData.fee === null) {
      throw new Error("Your basket or delivery details are no longer valid. Review your order and try again.");
    }
    const publicRef = unpaid?.publicRef || unpaid?.ref || code("HB");
    const orderId = unpaid?.id || crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const orderNote = "Your order has been recorded. Payment is still pending.";
    const order = {
      id: orderId,
      publicRef,
      ref: publicRef,
      userId: customerId,
      createdAt: created,
      updatedAt: created,
      created,
      updated: created,
      fulfilmentMethod: method,
      method,
      addressSnapshot: method === "delivery" ? address : null,
      address: method === "delivery" ? address : null,
      contact: { name: String(contact.name).trim(), phone: String(contact.phone).trim(), email: String(contact.email || "").trim().toLowerCase() },
      clientRequestId: clientRequestId || null,
      paymentMethod: payWith,
      payWith,
      ...quoteData,
      currency: "NGN",
      subtotalMinor: HerboraContracts.toMinorUnits(quoteData.subtotal),
      deliveryFeeMinor: HerboraContracts.toMinorUnits(quoteData.fee),
      discountTotalMinor: 0,
      taxTotalMinor: 0,
      totalMinor: HerboraContracts.toMinorUnits(quoteData.total),
      orderStatus: "pending_payment",
      status: "Awaiting payment",
      paymentStatus: "pending",
      payment: { provider: null, providerReference: null, amountMinor: HerboraContracts.toMinorUnits(quoteData.total), currency: "NGN", status: "pending", paidAt: null },
      txRef: null,
      expiresAt,
      trackingCurrentLocation: null,
      trackingEvents: [{ status: "order_placed", note: orderNote, location: null, occurredAt: created, actorId: null }],
      tracking: { currentLocation: null, events: [{ status: "Order placed", note: orderNote, location: null, timestamp: created }] },
      createdBy: customerId,
      updatedBy: null,
    };
    await reserveStock(order.items);
    try {
      await HerboraApi.write(KEY, [...orders, order]);
    } catch (error) {
      await releaseStock(order, false).catch(() => {});
      throw error;
    }
    return order;
  };

  const expireIfNeeded = async (order) => {
    const expiry = Date.parse(order?.expiresAt || "");
    if (!order || !["pending", "processing", "failed"].includes(order.paymentStatus) || !Number.isFinite(expiry) || expiry > Date.now()) return order;
    order.paymentStatus = "expired";
    order.orderStatus = "expired";
    order.status = "Expired";
    order.updated = new Date().toISOString();
    order.updatedAt = order.updated;
    order.trackingEvents = [...(order.trackingEvents || []), { status: "expired", note: "The unpaid order expired. Reserved stock was released.", location: null, occurredAt: order.updated, actorId: null }];
    const records = await all();
    await HerboraApi.write(KEY, records.map((item) => item.ref === order.ref ? order : item));
    await releaseStock(order, false);
    return order;
  };
  const forUser = async (userId) => {
    const owned = (await all()).filter((order) => order.userId === userId);
    const current = [];
    for (const order of owned) current.push(await expireIfNeeded(order));
    return current.sort((a, b) => new Date(b.created) - new Date(a.created));
  };

  const find = async (ref, userId) => expireIfNeeded((await all()).find((order) => order.ref === ref && order.userId === userId) || null);

  const normalisePhone = (value) => String(value || "").replace(/\D/g, "");
  const lookup = async (ref, phone) => {
    const requestedRef = String(ref || "").trim().toUpperCase();
    const requestedPhone = normalisePhone(phone);
    if (!requestedRef || requestedPhone.length < 7) return null;

    return expireIfNeeded((await all()).find((order) => {
      const savedPhone = normalisePhone(order.contact?.phone);
      return order.ref === requestedRef && savedPhone.length >= 7 &&
        (savedPhone === requestedPhone || savedPhone.slice(-10) === requestedPhone.slice(-10));
    }) || null);
  };

  const requestCancellation = async (ref, userId, reason = "", guestPhone = null) => {
    const order = guestPhone ? await lookup(ref, guestPhone) : await find(ref, userId);
    if (!order) throw new Error("We could not verify this order.");
    if (order.paymentStatus === "processing") throw new Error("Wait for payment verification before requesting cancellation.");
    if (["delivered", "collected", "cancelled", "expired"].includes(order.orderStatus)) {
      throw new Error("This order is no longer eligible for a cancellation request.");
    }
    if (order.orderStatus === "cancellation_requested") return order;
    order.orderStatus = "cancellation_requested";
    order.status = "Cancellation requested";
    order.updated = new Date().toISOString();
    order.updatedAt = order.updated;
    order.trackingEvents = [...(order.trackingEvents || []), {
      status: "cancellation_requested",
      note: String(reason || "The customer requested order cancellation. The request is awaiting store review."),
      location: null,
      occurredAt: order.updated,
      actorId: order.userId || null
    }];
    const records = await all();
    await HerboraApi.write(KEY, records.map((item) => item.ref === ref ? order : item));
    return order;
  };

  const pay = async (ref, userId, outcome) => {
    const order = await find(ref, userId);
    if (!order || order.paymentStatus === "paid" || ["Cancelled", "Expired"].includes(order.status)) return order;
    if (!["paid", "failed", "cancelled"].includes(outcome)) return order;

    order.paymentStatus = HerboraContracts.normalisePaymentStatus(outcome);
    order.txRef = code("TX");
    order.updated = new Date().toISOString();
    order.updatedAt = order.updated;
    order.payment = {
      ...(order.payment || {}),
      providerReference: order.txRef,
      status: HerboraContracts.normalisePaymentStatus(outcome),
      paidAt: outcome === "paid" ? order.updated : null,
    };

    if (order.paymentStatus === "paid") {
      order.status = "Confirmed";
      order.orderStatus = "confirmed";
      const note = "Payment was confirmed in this browser demo. The order is awaiting fulfilment.";
      order.trackingEvents = Array.isArray(order.trackingEvents) ? order.trackingEvents : [];
      order.trackingEvents.push({
        status: "payment_confirmed",
        note,
        location: null,
        occurredAt: order.updated,
        actorId: null,
      });
      order.tracking = order.tracking || { currentLocation: null, events: [] };
      order.tracking.events = Array.isArray(order.tracking.events) ? order.tracking.events : [];
      order.tracking.events.push({ status: "Confirmed", note, location: null, timestamp: order.updated });
    }

    const orders = await all();
    await HerboraApi.write(KEY, orders.map((item) => item.ref === ref ? order : item));
    if (order.paymentStatus === "paid") await releaseStock(order, true);
    return order;
  };

  return { quote, place, find, forUser, lookup, pay, requestCancellation, expireIfNeeded, releaseReservation: releaseStock };
})();