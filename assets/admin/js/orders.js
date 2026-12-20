/* Herbora Phase 3: order review and fulfilment controls for the browser preview.
   Payment status is deliberately read-only. Replace this storage layer with server APIs before launch. */
(async () => {
  "use strict";

  const SESSION_KEY = "herbora_admin_preview_session";
  const ORDER_KEY = "herbora_orders";
  if (sessionStorage.getItem(SESSION_KEY) !== "active") {
    location.replace("login.html");
    return;
  }
  if (!document.body.classList.contains("admin-orders-view")) return;
  try { await HerboraApi.bootstrap(); }
  catch(error) { const main=document.querySelector("main")||document.body;main.textContent=error.message||"Order data is temporarily unavailable. Please refresh and try again.";return; }

  const get = (id) => document.getElementById(id);
  let orderRecords = [];
  let userRecords = [];
  try {
    [orderRecords, userRecords] = await Promise.all([
      HerboraApi.admin.read(ORDER_KEY, []),
      HerboraApi.admin.read("herbora_users", []),
    ]);
  } catch (error) {
    const main = document.querySelector("main") || document.body;
    main.textContent = error.message || "Order records could not be loaded. Please refresh and try again.";
    return;
  }
  const readOrders = () => Array.isArray(orderRecords) ? orderRecords : [];
  const readUsers = () => Array.isArray(userRecords) ? userRecords : [];
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
  const safeArray = (value) => Array.isArray(value) ? value : [];
  const money = (value) => new Intl.NumberFormat("en-NG", {
    style: "currency", currency: "NGN", maximumFractionDigits: 0
  }).format(Number(value) || 0);
  const dateTime = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("en-NG", {
      day: "numeric", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos"
    }).format(date) + " WAT";
  };
  const dateShort = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("en-NG", {
      day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos"
    }).format(date);
  };
  let activeOrderRef = "";

  const notify = (message) => {
    const element = get("adminToast");
    if (!element) return;
    element.textContent = message;
    element.classList.add("is-visible");
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(() => element.classList.remove("is-visible"), 3000);
  };

  const usersById = () => new Map(readUsers().map((user) => [user.id, user]));
  const customerDetails = (order) => {
    const user = usersById().get(order.userId) || {};
    return {
      name: order.contact?.name || user.name || order.customerName || "Customer",
      phone: order.contact?.phone || user.phone || "Not supplied",
      email: order.contact?.email || user.email || "Not supplied"
    };
  };

  const fulfilmentLabel = (method) => method === "pickup" ? "Store pickup" : "Home delivery";
  const paymentLabel = (status) => {
    const labels = { paid: "Paid (simulated)", pending: "Pending", failed: "Failed", cancelled: "Cancelled" };
    return labels[status] || "Not recorded";
  };
  const paymentClass = (status) => ({
    paid: "payment-paid",
    pending: "payment-pending",
    failed: "payment-failed",
    cancelled: "payment-cancelled"
  }[status] || "payment-cancelled");

  const statusLabel = (order) => {
    if (order.status === "Cancelled") return "Cancelled";
    if (order.orderStatus === "cancellation_requested" || order.status === "Cancellation requested") return "Cancellation requested";
    if (order.paymentStatus !== "paid") return "Awaiting payment";
    const labels = {
      Confirmed: "Confirmed",
      Processing: "Processing",
      Packed: "Packed",
      Dispatched: "Dispatched",
      Shipped: "Dispatched",
      "Out for delivery": "Out for delivery",
      "Ready for pickup": "Ready for pickup",
      Collected: "Collected",
      Delivered: "Delivered"
    };
    return labels[order.status] || "Confirmed";
  };

  const statusCategory = (order) => {
    if (order.status === "Cancelled") return "cancelled";
    if (order.orderStatus === "cancellation_requested" || order.status === "Cancellation requested") return "awaiting";
    if (order.paymentStatus !== "paid") return "awaiting";
    const status = String(order.status || "").toLowerCase();
    if (status === "confirmed") return "confirmed";
    if (status === "processing") return "processing";
    if (status === "ready for pickup") return "ready";
    if (["packed", "dispatched", "shipped", "out for delivery"].includes(status)) return "in-transit";
    if (["delivered", "collected"].includes(status)) return "completed";
    return "confirmed";
  };

  const statusBadge = (order) => {
    const category = statusCategory(order);
    return '<span class="admin-order-status-badge status-' + category + '">' +
      escapeHtml(statusLabel(order)) + '</span>';
  };

  const paymentBadge = (status) =>
    '<span class="admin-payment-badge ' + paymentClass(status) + '">' +
    escapeHtml(paymentLabel(status)) + '</span>';

  const nextMilestone = (order) => {
    if (!order || order.paymentStatus !== "paid" || order.status === "Cancelled" || order.orderStatus === "cancellation_requested") return "";
    const pickupSteps = ["Confirmed", "Processing", "Ready for pickup", "Collected"];
    const deliverySteps = ["Confirmed", "Processing", "Packed", "Dispatched", "Out for delivery", "Delivered"];
    const steps = order.method === "pickup" ? pickupSteps : deliverySteps;
    const current = String(order.status || "Confirmed");
    const index = steps.indexOf(current === "Shipped" ? "Dispatched" : current);
    if (index < 0) return "";
    return steps[index + 1] || "";
  };

  const customerSearchValue = (order) => {
    const customer = customerDetails(order);
    return [order.ref, customer.name, customer.phone, customer.email]
      .join(" ").toLowerCase();
  };

  const filteredOrders = () => {
    const query = (get("orderSearch")?.value || "").trim().toLowerCase();
    const statusFilter = get("orderStatusFilter")?.value || "";
    const paymentFilter = get("orderPaymentFilter")?.value || "";
    const fulfilmentFilter = get("orderFulfilmentFilter")?.value || "";
    const sort = get("orderSort")?.value || "newest";
    let orders = readOrders().filter((order) =>
      (!query || customerSearchValue(order).includes(query)) &&
      (!statusFilter || statusCategory(order) === statusFilter) &&
      (!paymentFilter || order.paymentStatus === paymentFilter) &&
      (!fulfilmentFilter || (order.method || "delivery") === fulfilmentFilter)
    );
    orders.sort((a, b) => {
      if (sort === "oldest") return new Date(a.created || 0) - new Date(b.created || 0);
      if (sort === "amount-high") return Number(b.total || 0) - Number(a.total || 0);
      if (sort === "amount-low") return Number(a.total || 0) - Number(b.total || 0);
      return new Date(b.created || 0) - new Date(a.created || 0);
    });
    return orders;
  };

  const renderStats = (orders) => {
    const paid = orders.filter((order) => order.paymentStatus === "paid");
    const unpaid = orders.filter((order) => order.paymentStatus === "pending");
    const revenue = paid.reduce((total, order) => total + (Number(order.total) || 0), 0);
    get("ordersTotal").textContent = String(orders.length);
    get("ordersPaid").textContent = String(paid.length);
    get("ordersUnpaid").textContent = String(unpaid.length);
    get("ordersRevenue").textContent = money(revenue);
    get("ordersListCount").textContent = orders.length + (orders.length === 1 ? " record" : " records");
  };

  const renderOrders = () => {
    const all = readOrders();
    renderStats(all);
    const orders = filteredOrders();
    const target = get("ordersTableBody");
    target.innerHTML = orders.length ? orders.map((order) => {
      const customer = customerDetails(order);
      const ref = escapeHtml(order.ref || "—");
      const method = order.method === "pickup" ? "pickup" : "delivery";
      return `
        <tr>
          <td><span class="admin-order-ref">${ref}</span><small class="admin-order-subref">${escapeHtml(order.payWith || "Payment method not set")}</small></td>
          <td><span class="admin-order-customer">${escapeHtml(customer.name)}</span><small class="admin-order-subref">${escapeHtml(customer.phone)}</small></td>
          <td>${escapeHtml(dateShort(order.created))}</td>
          <td><span class="admin-fulfilment-label"><i class="fa-solid ${method === "pickup" ? "fa-store" : "fa-truck"}"></i>${escapeHtml(fulfilmentLabel(method))}</span></td>
          <td>${statusBadge(order)}</td>
          <td>${paymentBadge(order.paymentStatus)}</td>
          <td class="text-end admin-order-total">${escapeHtml(money(order.total))}</td>
          <td class="text-end"><button class="admin-order-view-btn" type="button" data-view-order="${ref}">View order</button></td>
        </tr>`;
    }).join("") : '<tr><td colspan="8"><div class="admin-table-empty"><span><i class="fa-solid fa-bag-shopping"></i></span><strong>No matching orders</strong><p>Orders placed through the storefront in this browser will appear here. Change your filters or clear the search.</p></div></td></tr>';
    get("ordersResultsLabel").textContent = "Showing " + orders.length + " of " + all.length + " orders";
  };

  const timelineMarkup = (order) => {
    const events = safeArray(order.tracking?.events).slice().reverse();
    if (!events.length) return '<p class="admin-order-empty-note">No tracking updates have been recorded.</p>';
    return '<div class="admin-order-timeline">' + events.map((event) => `
      <div class="admin-order-timeline-item">
        <span class="admin-order-timeline-dot"></span>
        <div><strong>${escapeHtml(event.status || "Order update")}</strong>
          <p>${escapeHtml(event.note || "")}</p>
          <small>${escapeHtml(dateTime(event.timestamp))}${event.location ? " · " + escapeHtml(event.location) : ""}</small>
        </div>
      </div>`).join("") + '</div>';
  };

  const renderOrderDetails = (order) => {
    const customer = customerDetails(order);
    const address = order.method === "delivery" && order.address
      ? [order.address.street, order.address.area, order.address.state, "Nigeria"].filter(Boolean).join(", ")
      : (typeof HERBORA !== "undefined" ? HERBORA.config.address : "Store pickup location to be confirmed");
    const next = nextMilestone(order);
    const items = safeArray(order.items);
    const canCancel = !["paid", "processing"].includes(order.paymentStatus) && !["Cancelled", "Expired"].includes(order.status);
    get("orderDialogTitle").textContent = order.ref || "Order details";
    get("orderDialogSubtitle").textContent = "Placed " + dateTime(order.created);
    get("orderDetailContent").innerHTML = `
      <div class="admin-order-detail-status">
        <div><small>ORDER STATUS</small>${statusBadge(order)}</div>
        <div><small>PAYMENT STATUS · READ ONLY</small>${paymentBadge(order.paymentStatus)}</div>
      </div>
      <div class="admin-order-detail-grid">
        <section class="admin-order-info-card">
          <h3><i class="fa-regular fa-user me-2"></i>Customer</h3>
          <strong>${escapeHtml(customer.name)}</strong>
          <p>${escapeHtml(customer.phone)}<br>${escapeHtml(customer.email)}</p>
        </section>
        <section class="admin-order-info-card">
          <h3><i class="fa-solid ${order.method === "pickup" ? "fa-store" : "fa-truck"} me-2"></i>${escapeHtml(fulfilmentLabel(order.method))}</h3>
          <strong>${order.method === "pickup" ? "Pickup location" : "Delivery address"}</strong>
          <p>${escapeHtml(address || "Address not recorded")}</p>
        </section>
      </div>
      <section class="admin-order-items-section">
        <h3>Items ordered</h3>
        <div class="admin-order-items">
          ${items.length ? items.map((item) => `
            <div class="admin-order-item">
              <span class="admin-order-item-copy"><strong>${escapeHtml(item.name || "Product")}</strong><small>${escapeHtml(item.size || "—")} · Qty ${Number(item.qty) || 0}</small></span>
              <strong>${escapeHtml(money((Number(item.price) || 0) * (Number(item.qty) || 0)))}</strong>
            </div>`).join("") : '<p class="admin-order-empty-note">No item details were recorded.</p>'}
        </div>
        <div class="admin-order-totals">
          <div><span>Subtotal</span><strong>${escapeHtml(money(order.subtotal))}</strong></div>
          <div><span>${order.method === "pickup" ? "Pickup fee" : "Delivery fee"}</span><strong>${escapeHtml(money(order.fee))}</strong></div>
          <div class="admin-order-grand-total"><span>Order total</span><strong>${escapeHtml(money(order.total))}</strong></div>
        </div>
      </section>
      ${order.orderStatus === "cancellation_requested" ? '<section class="admin-order-payment-summary"><strong>Customer cancellation request</strong><p>' + escapeHtml(order.trackingEvents?.[order.trackingEvents.length - 1]?.note || "The customer requested cancellation.") + '</p><p class="mb-0">' + (order.paymentStatus === "paid" ? "This order is paid. A refund must be approved and verified through the payment provider; do not mark it cancelled here." : "Review the request. Cancelling this unpaid order will release its stock reservation.") + '</p></section>' : ""}
      <section class="admin-order-payment-summary">
        <div><small>PAYMENT METHOD</small><strong>${escapeHtml(order.payWith || "Not recorded")}</strong></div>
        <div><small>TRANSACTION REFERENCE</small><strong>${escapeHtml(order.txRef || "Not supplied")}</strong></div>
        <p><i class="fa-solid fa-lock me-1"></i> The payment record is displayed exactly as stored. This admin preview does not process refunds or change payment status.</p>
      </section>
      <section class="admin-order-history-section"><h3>Customer tracking history</h3>${timelineMarkup(order)}</section>
    `;

    const panel = get("orderUpdatePanel");
    const select = get("orderNextStatus");
    const apply = get("applyOrderStatus");
    const help = get("orderNextStepHelp");
    const cancelWrap = get("orderCancelWrap");
    if (next) {
      select.innerHTML = '<option value="' + escapeHtml(next) + '">' + escapeHtml(next) + '</option>';
      select.disabled = false;
      apply.disabled = false;
      help.textContent = "The next valid milestone for this " + (order.method === "pickup" ? "pickup" : "delivery") + " order is " + next + ".";
    } else {
      select.innerHTML = '<option value="">No further status updates</option>';
      select.disabled = true;
      apply.disabled = true;
      help.textContent = order.paymentStatus !== "paid"
        ? "Fulfilment is locked until the payment record is marked paid by the checkout flow."
        : order.status === "Cancelled" ? "This order has been cancelled."
        : "This order has reached its final fulfilment milestone.";
    }
    get("orderUpdateLocation").value = "";
    get("orderUpdateNote").value = "";
    cancelWrap.classList.toggle("d-none", !canCancel);
    panel.classList.toggle("is-locked", !next);
  };

  const openOrder = (ref) => {
    const order = readOrders().find((item) => item.ref === ref);
    if (!order) {
      notify("That order could not be found. Refresh the list and try again.");
      return;
    }
    activeOrderRef = ref;
    renderOrderDetails(order);
    get("orderDialog").showModal();
  };

  const closeDialog = () => {
    const dialog = get("orderDialog");
    if (dialog?.open) dialog.close();
    activeOrderRef = "";
  };

  const saveUpdatedOrder = async (updated) => {
    try {
      const saved = await HerboraApi.admin.orders.updateStatus(updated);
      if (!saved) return false;
      orderRecords = readOrders().map((item) => item.ref === saved.ref ? saved : item);
      return true;
    } catch (error) {
      notify(error.message || "The order update could not be saved. Please refresh and try again.");
      return false;
    }
  };

  const applyMilestone = async () => {
    if (!activeOrderRef) return;
    const orders = readOrders();
    const order = orders.find((item) => item.ref === activeOrderRef);
    if (!order) return notify("Order not found.");
    if (order.paymentStatus !== "paid") {
      return notify("Fulfilment cannot begin until payment is recorded as paid.");
    }
    const allowedNext = nextMilestone(order);
    const requested = get("orderNextStatus").value;
    if (!allowedNext || requested !== allowedNext) {
      return notify("That status is not the next valid milestone for this order.");
    }
    const now = new Date().toISOString();
    const locationText = get("orderUpdateLocation").value.trim();
    const noteText = get("orderUpdateNote").value.trim();
    const defaultNotes = {
      Processing: "The store has started preparing your order.",
      Packed: "Your order has been packed and is awaiting courier handover.",
      Dispatched: "Your order has been handed to the delivery courier.",
      "Out for delivery": "Your order is out for delivery.",
      Delivered: "Your order has been marked as delivered.",
      "Ready for pickup": "Your order is ready for collection at the store.",
      Collected: "Your order has been collected."
    };
    order.status = requested;
    order.orderStatus = HerboraContracts.normaliseOrderStatus(requested);
    order.updated = now;
    order.updatedAt = now;
    order.tracking = order.tracking && typeof order.tracking === "object"
      ? order.tracking : { currentLocation: null, events: [] };
    order.tracking.events = safeArray(order.tracking.events);
    if (locationText) order.tracking.currentLocation = locationText;
    order.trackingCurrentLocation = order.tracking.currentLocation || null;
    const eventNote = noteText || defaultNotes[requested] || "Your order status has been updated.";
    order.tracking.events.push({ status: requested, note: eventNote, location: locationText || null, timestamp: now });
    order.trackingEvents = Array.isArray(order.trackingEvents) ? order.trackingEvents : [];
    order.trackingEvents.push({
      status: HerboraContracts.normaliseTrackingStatus(requested),
      note: eventNote,
      location: locationText || null,
      occurredAt: now,
      actorId: null
    });
    if (!await saveUpdatedOrder(order)) return;
    renderOrders();
    renderOrderDetails(order);
    notify("Order status updated to " + requested + ".");
  };

  const cancelUnpaid = async () => {
    if (!activeOrderRef) return;
    const order = readOrders().find((item) => item.ref === activeOrderRef);
    if (!order) return;
    if (order.paymentStatus === "paid") {
      return notify("Paid orders cannot be cancelled here because this preview does not process refunds.");
    }
    if (order.paymentStatus === "processing") return notify("Wait for payment verification before cancelling this order.");
    if (order.status === "Cancelled" || order.status === "Expired") return;
    if (!window.confirm("Cancel order " + order.ref + "? This will add a cancellation update to its tracking history.")) return;
    const now = new Date().toISOString();
    order.status = "Cancelled";
    order.orderStatus = "cancelled";
    order.updated = now;
    order.updatedAt = now;
    order.tracking = order.tracking && typeof order.tracking === "object"
      ? order.tracking : { currentLocation: null, events: [] };
    order.tracking.events = safeArray(order.tracking.events);
    const eventNote = "The store cancelled this unpaid order.";
    order.tracking.events.push({ status: "Order cancelled", note: eventNote, location: null, timestamp: now });
    order.trackingEvents = Array.isArray(order.trackingEvents) ? order.trackingEvents : [];
    order.trackingEvents.push({ status: "cancelled", note: eventNote, location: null, occurredAt: now, actorId: null });
    if (!await saveUpdatedOrder(order)) return;
    renderOrders();
    renderOrderDetails(order);
    notify("Unpaid order cancelled.");
  };

  get("ordersTableBody").addEventListener("click", (event) => {
    const button = event.target.closest("[data-view-order]");
    if (button) openOrder(button.dataset.viewOrder);
  });
  get("refreshOrders").addEventListener("click", async () => {
    try {
      orderRecords = await HerboraApi.admin.read(ORDER_KEY, []);
      renderOrders();
      notify("Order records refreshed.");
    } catch (error) {
      notify(error.message || "Order records could not be refreshed.");
    }
  });
  get("orderSearch").addEventListener("input", renderOrders);
  ["orderStatusFilter", "orderPaymentFilter", "orderFulfilmentFilter", "orderSort"].forEach((id) => {
    get(id).addEventListener("change", renderOrders);
  });
  get("applyOrderStatus").addEventListener("click", applyMilestone);
  get("cancelUnpaidOrder").addEventListener("click", cancelUnpaid);
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-close-order-dialog]")) closeDialog();
  });
  get("orderDialog").addEventListener("click", (event) => {
    if (event.target === get("orderDialog")) closeDialog();
  });

  get("adminYear").textContent = String(new Date().getFullYear());
  renderOrders();
})();
