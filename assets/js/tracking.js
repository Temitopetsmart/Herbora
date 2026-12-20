/* Customer-facing, read-only order tracking. Status updates will come from the admin/API later. */
const flowFor = (order) => order.method === "pickup"
  ? [
      { key: "placed", label: "Order placed" },
      { key: "confirmed", label: "Payment confirmed" },
      { key: "processing", label: "Being prepared" },
      { key: "ready", label: "Ready for pickup" },
      { key: "collected", label: "Collected" },
    ]
  : [
      { key: "placed", label: "Order placed" },
      { key: "confirmed", label: "Payment confirmed" },
      { key: "processing", label: "Being prepared" },
      { key: "packed", label: "Packed" },
      { key: "dispatched", label: "Handed to courier" },
      { key: "out", label: "Out for delivery" },
      { key: "delivered", label: "Delivered" },
    ];

const trackingStatusIndex = (order, steps) => {
  if (order.paymentStatus !== "paid") return 0;
  const status = String(order.status || "").toLowerCase();
  const keys = order.method === "pickup"
    ? {
        confirmed: "confirmed",
        processing: "processing",
        "ready for pickup": "ready",
        collected: "collected",
        delivered: "collected",
      }
    : {
        confirmed: "confirmed",
        processing: "processing",
        packed: "packed",
        shipped: "dispatched",
        dispatched: "dispatched",
        "out for delivery": "out",
        delivered: "delivered",
      };
  const key = keys[status] || "confirmed";
  return Math.max(0, steps.findIndex((step) => step.key === key));
};

const orderStatusLabel = (order) => {
  if (order.status === "Cancelled") return "Order cancelled";
  if (order.orderStatus === "cancellation_requested" || order.status === "Cancellation requested") return "Cancellation requested";
  if (order.paymentStatus !== "paid") return "Awaiting payment";
  const labels = {
    Confirmed: "Order confirmed",
    Processing: "Being prepared",
    Packed: "Packed and ready",
    Shipped: "Handed to courier",
    Dispatched: "Handed to courier",
    "Out for delivery": "Out for delivery",
    "Ready for pickup": "Ready for pickup",
    Collected: "Collected",
    Delivered: "Delivered",
  };
  return labels[order.status] || "Order confirmed";
};

const formatTrackingDate = (value) => {
  if (!value) return "Time not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Time not recorded"
    : date.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });
};

const tracking = (order, options = {}) => {
  if (!order) return "";
  if (order.status === "Cancelled") {
    return '<section class="tracking-panel"><div class="tracking-current tracking-cancelled"><span>ORDER STATUS</span><strong>Order cancelled</strong></div><p class="mb-0">This order was cancelled. Contact the business if you need assistance.</p></section>';
  }

  const steps = flowFor(order);
  const currentIndex = trackingStatusIndex(order, steps);
  const events = Array.isArray(order.tracking?.events) ? order.tracking.events : [];
  const latest = events.length ? events[events.length - 1] : null;
  const destination = order.method === "delivery" && order.address
    ? [order.address.area, order.address.state].filter(Boolean).map(esc).join(", ")
    : "Store pickup";
  const currentLocation = latest?.location || order.tracking?.currentLocation;
  const isPreview = typeof HerboraApi !== "undefined" && HerboraApi.driver === "local";
  const locationMessage = currentLocation
    ? esc(currentLocation)
    : order.status === "Shipped" || order.status === "Dispatched" || order.status === "Out for delivery"
      ? "Courier scan location has not been supplied."
      : "A precise courier location is not available yet.";
  const destinationAddress = order.address
    ? [order.address.street, order.address.area, order.address.state, "Nigeria"].filter(Boolean).join(", ")
    : "";
  const destinationMapLink = order.method === "delivery" && destinationAddress
    ? '<a class="tracking-map-link" href="https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(destinationAddress) + '" target="_blank" rel="noopener noreferrer">View delivery destination on map</a>'
    : "";

  const history = events.length
    ? '<div class="tracking-history"><h3>Order updates</h3>' +
      events.slice().reverse().map((event) =>
        '<div class="tracking-history-item"><span class="tracking-history-dot"></span><div><strong>' +
        esc(event.status || "Order update") + '</strong><p>' + esc(event.note || "") +
        '</p><small>' + formatTrackingDate(event.timestamp) +
        (event.location ? " · " + esc(event.location) : "") + '</small></div></div>'
      ).join("") + '</div>'
    : '<p class="tracking-muted">Updates will appear here as the order moves through each stage.</p>';

  const stepsMarkup = steps.map((step, index) => {
    const state = index < currentIndex ? "completed" : index === currentIndex ? "current" : "upcoming";
    return '<li class="tracking-step ' + state + '"><span class="tracking-step-icon">' +
      (state === "completed" ? '<i class="fa-solid fa-check"></i>' :
        state === "current" ? '<i class="fa-solid fa-circle"></i>' : '<i class="fa-regular fa-circle"></i>') +
      '</span><span class="tracking-step-label">' + step.label + '</span></li>';
  }).join("");

  return '<section class="tracking-panel' + (options.compact ? " tracking-panel-compact" : "") + '">' +
    '<div class="tracking-panel-heading"><div><span class="tracking-overline">ORDER STATUS</span><h2>' +
      orderStatusLabel(order) + '</h2></div><span class="tracking-status-badge">' +
      (order.paymentStatus === "paid" ? "Payment confirmed" : "Payment pending") + '</span></div>' +
    '<ol class="tracking-progress">' + stepsMarkup + '</ol>' +
    '<div class="tracking-location-grid">' +
      '<div class="tracking-location-card"><span><i class="fa-solid fa-location-dot"></i> DELIVERY DESTINATION</span><strong>' +
        destination + '</strong><small>' +
        (order.method === "pickup" ? "Collect your order at the store." : "Your selected delivery area.") +
      '</small>' + destinationMapLink + '</div>' +
      '<div class="tracking-location-card"><span><i class="fa-solid fa-truck"></i> COURIER LOCATION</span><strong>' +
        locationMessage + '</strong><small>' + (isPreview ? "Live GPS tracking is not connected in this preview." : "Live courier GPS is not available for this order.") + '</small></div>' +
    '</div>' +
    history +
    (isPreview ? '<p class="tracking-demo-note"><i class="fa-solid fa-circle-info"></i> Tracking is a customer-side preview. Order updates and courier location will become live when the admin system and delivery partner are connected.</p>' : '<p class="tracking-demo-note"><i class="fa-solid fa-circle-info"></i> Order updates are supplied by the store. Live courier GPS requires a separate delivery-partner integration.</p>') +
  '</section>';
};