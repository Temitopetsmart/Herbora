/* Stands in for the server: prices, fees and payment status are decided here only. */
const Orders = (() => {
  const KEY = "herbora_orders";
  const all = () => Store.read(KEY, []);
  const code = (prefix) =>
    `${prefix}-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 4)}`.toUpperCase();

  // Totals are always worked out from the catalogue, never taken from the page
  const quote = (lines, method, state) => {
    const items = lines.flatMap(({ id, qty }) => {
      const p = findProduct(id);
      return p && p.inStock
        ? [{ id: p.id, name: p.name, size: p.size, price: p.price, qty }]
        : [];
    });
    const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const fee =
      method === "pickup" ? 0 : state ? Delivery.fee(state, subtotal) : null;
    return { items, subtotal, fee, total: subtotal + (fee || 0) };
  };

  // The reference exists before payment. An unpaid order is updated, not duplicated.
  const place = (userId, { lines, method, address, contact, payWith }) => {
    const orders = all();
    const unpaid = orders.find(
      (o) => o.userId === userId && o.paymentStatus !== "paid",
    );
    const order = {
      ref: unpaid?.ref || code("HB"),
      userId,
      created: new Date().toISOString(),
      method,
      address: method === "delivery" ? address : null,
      contact,
      payWith,
      ...quote(lines, method, address?.state),
      status: "Awaiting payment",
      paymentStatus: "pending",
      txRef: null,
    };
    Store.write(KEY, [...orders.filter((o) => o.ref !== order.ref), order]);
    return order;
  };

  const forUser = (userId) =>
    all()
      .filter((o) => o.userId === userId)
      .reverse();
  const find = (ref, userId) =>
    all().find((o) => o.ref === ref && o.userId === userId) || null;

  // outcome: "paid", "failed" or "cancelled". A paid order can never be paid again.
  const pay = (ref, userId, outcome) => {
    const order = find(ref, userId);
    if (!order || order.paymentStatus === "paid") return order;
    const check = quote(order.items, order.method, order.address?.state);
    order.paymentStatus =
      outcome === "paid" && check.total !== order.total ? "failed" : outcome;
    order.txRef = code("TX");
    if (order.paymentStatus === "paid") order.status = "Confirmed";
    Store.write(
      KEY,
      all().map((o) => (o.ref === ref ? order : o)),
    );
    return order;
  };

  return { quote, place, find, forUser, pay };
})();
