/* Browser-only order model for the Herbora preview. Replace with a server API before launch. */
const Orders = (() => {
  const KEY = "herbora_orders";
  const all = () => Store.read(KEY, []);
  const code = (prefix) => {
    const random = crypto.randomUUID ? crypto.randomUUID().slice(0, 4) : Math.random().toString(36).slice(2, 6);
    return (prefix + "-" + Date.now().toString(36) + "-" + random).toUpperCase();
  };

  const quote = (lines, method, state) => {
    const items = lines.flatMap(({ id, qty }) => {
      const product = findProduct(id);
      return product && product.inStock && Number.isInteger(qty) && qty > 0
        ? [{ id: product.id, name: product.name, size: product.size, price: product.price, qty }]
        : [];
    });
    const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
    const fee = method === "pickup" ? 0 : state ? Delivery.fee(state, subtotal) : null;
    return { items, subtotal, fee, total: subtotal + (fee || 0) };
  };

  const place = (userId, { lines, method, address, contact, payWith }) => {
    const orders = all();
    const unpaid = orders.find((order) => order.userId === userId && order.paymentStatus !== "paid" && order.status !== "Cancelled");
    const created = new Date().toISOString();
    const order = {
      ref: unpaid?.ref || code("HB"),
      userId,
      created,
      updated: created,
      method,
      address: method === "delivery" ? address : null,
      contact,
      payWith,
      ...quote(lines, method, address?.state),
      status: "Awaiting payment",
      paymentStatus: "pending",
      txRef: null,
      tracking: {
        currentLocation: null,
        events: [{
          status: "Order placed",
          note: "Your order has been recorded. Payment is still pending.",
          location: null,
          timestamp: created,
        }],
      },
    };
    Store.write(KEY, [...orders.filter((item) => item.ref !== order.ref), order]);
    return order;
  };

  const forUser = (userId) => all()
    .filter((order) => order.userId === userId)
    .sort((a, b) => new Date(b.created) - new Date(a.created));

  const find = (ref, userId) =>
    all().find((order) => order.ref === ref && order.userId === userId) || null;

  const normalisePhone = (value) => String(value || "").replace(/\D/g, "");
  const lookup = (ref, phone) => {
    const requestedRef = String(ref || "").trim().toUpperCase();
    const requestedPhone = normalisePhone(phone);
    if (!requestedRef || requestedPhone.length < 7) return null;

    return all().find((order) => {
      const savedPhone = normalisePhone(order.contact?.phone);
      return order.ref === requestedRef &&
        savedPhone.length >= 7 &&
        (savedPhone === requestedPhone || savedPhone.slice(-10) === requestedPhone.slice(-10));
    }) || null;
  };

  const pay = (ref, userId, outcome) => {
    const order = find(ref, userId);
    if (!order || order.paymentStatus === "paid" || order.status === "Cancelled") return order;
    if (!["paid", "failed", "cancelled"].includes(outcome)) return order;

    const check = quote(order.items, order.method, order.address?.state);
    order.paymentStatus = outcome === "paid" && check.total !== order.total ? "failed" : outcome;
    order.txRef = code("TX");
    order.updated = new Date().toISOString();

    if (order.paymentStatus === "paid") {
      order.status = "Confirmed";
      order.tracking = order.tracking || { currentLocation: null, events: [] };
      order.tracking.events = Array.isArray(order.tracking.events) ? order.tracking.events : [];
      order.tracking.events.push({
        status: "Confirmed",
        note: "Payment was confirmed in this browser demo. The order is awaiting fulfilment.",
        location: null,
        timestamp: order.updated,
      });
    }

    Store.write(KEY, all().map((item) => item.ref === ref ? order : item));
    return order;
  };

  return { quote, place, find, forUser, lookup, pay };
})();