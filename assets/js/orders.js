/* Browser-only order model for the Herbora preview. Replace with a server API before launch. */
const Orders = (() => {
  const KEY = "herbora_orders";
  const all = async () => {
    const records = await HerboraApi.read(KEY, []);
    return Array.isArray(records) ? records.filter((order) => order && typeof order === "object") : [];
  };
  const code = (prefix) => prefix + "-" + crypto.randomUUID().replaceAll("-", "").slice(0, 20).toUpperCase();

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

  const place = async (userId, { lines, method, address, contact, payWith }) => {
    if (!userId) throw new Error("Please log in before placing an order.");
    if (!Array.isArray(lines) || !lines.length) throw new Error("Your basket is empty.");
    if (!["delivery", "pickup"].includes(method)) throw new Error("Choose a valid fulfilment method.");
    if (!contact || String(contact.name || "").trim().length < 2 || !/^\+?[0-9\s-]{7,16}$/.test(String(contact.phone || "").trim())) {
      throw new Error("Enter a valid customer name and phone number.");
    }
    if (method === "delivery" && (!address || !Delivery.states.includes(address.state) || !String(address.area || "").trim() || !String(address.street || "").trim())) {
      throw new Error("Enter a complete delivery address.");
    }
    if (!["Card", "Bank transfer"].includes(payWith)) throw new Error("Choose a valid payment method.");
    const orders = await all();
    const unpaid = orders.find((order) => order.userId === userId && order.paymentStatus !== "paid" && order.status !== "Cancelled");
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
      userId: String(userId),
      createdAt: created,
      updatedAt: created,
      created,
      updated: created,
      fulfilmentMethod: method,
      method,
      addressSnapshot: method === "delivery" ? address : null,
      address: method === "delivery" ? address : null,
      contact,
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
      createdBy: String(userId),
      updatedBy: null,
    };
    await HerboraApi.write(KEY, [...orders.filter((item) => item.ref !== order.ref), order]);
    return order;
  };

  const forUser = async (userId) => (await all())
    .filter((order) => order.userId === userId)
    .sort((a, b) => new Date(b.created) - new Date(a.created));

  const find = async (ref, userId) =>
    (await all()).find((order) => order.ref === ref && order.userId === userId) || null;

  const normalisePhone = (value) => String(value || "").replace(/\D/g, "");
  const lookup = async (ref, phone) => {
    const requestedRef = String(ref || "").trim().toUpperCase();
    const requestedPhone = normalisePhone(phone);
    if (!requestedRef || requestedPhone.length < 7) return null;

    return (await all()).find((order) => {
      const savedPhone = normalisePhone(order.contact?.phone);
      return order.ref === requestedRef &&
        savedPhone.length >= 7 &&
        (savedPhone === requestedPhone || savedPhone.slice(-10) === requestedPhone.slice(-10));
    }) || null;
  };

  const pay = async (ref, userId, outcome) => {
    const order = await find(ref, userId);
    if (!order || order.paymentStatus === "paid" || order.status === "Cancelled") return order;
    if (!["paid", "failed", "cancelled"].includes(outcome)) return order;

    order.paymentStatus = outcome;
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
    return order;
  };

  return { quote, place, find, forUser, lookup, pay };
})();