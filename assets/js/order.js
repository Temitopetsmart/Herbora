/* Order details and hosted-payment handoff. Payment truth always comes from the server in HTTP mode. */
(async () => {
  const page = document.getElementById("orderPage");
  if (!page) return;
  const ref = new URLSearchParams(location.search).get("ref");
  const paymentReturn = new URLSearchParams(location.search).get("payment") === "return";
  if (!ref) {
    page.innerHTML = '<div class="empty"><h1 class="h3">Order reference missing</h1><p class="meta">Open the order link from your checkout confirmation.</p><a class="btn btn-herb" href="shop.html">Return to shop</a></div>';
    return;
  }

  let user = null;
  try { user = await HerboraApi.auth.current(); }
  catch (error) { if (error.status !== 401) { page.textContent = error.message || "Your order could not be loaded. Please try again."; return; } }
  let guestPhone = "";
  let order = null;
  let busy = false;
  const line = (label, value) => '<div class="d-flex justify-content-between gap-3"><span>' + label + '</span><span>' + value + '</span></div>';
  const statusText = (status) => ({
    pending: "Payment pending",
    processing: "Payment is being verified",
    paid: "Payment confirmed",
    failed: "Payment failed",
    expired: "This order has expired",
    refunded: "Refunded",
    partially_refunded: "Partially refunded"
  }[status] || "Payment status unavailable");

  const verifyPayment = async () => {
    order = await HerboraApi.orders.verify(ref, user?.id || null, guestPhone || null);
    if (order?.paymentStatus === "paid") await Cart.removeOrdered(order.items || []);
    return order;
  };

  const renderGuestGate = (message = "Enter the phone number used at checkout to securely look up this guest order.") => {
    page.innerHTML = `
      <div class="summary narrow">
        <p class="eyebrow">GUEST ORDER VERIFICATION</p>
        <h1 class="h3">Verify your order</h1>
        <p class="meta">${esc(message)}</p>
        <form id="guestOrderVerify" novalidate>
          <label class="form-label" for="guestOrderPhone">Checkout phone number</label>
          <input class="form-control mb-3" id="guestOrderPhone" type="tel" required minlength="7" maxlength="16" pattern="\\+?[0-9 \\-]{7,16}" autocomplete="tel">
          <button class="btn btn-herb w-100" type="submit">Find my order</button>
        </form>
        <p class="small meta mt-3 mb-0">Keep your order reference private. Verification attempts are expected to be rate-limited by the server.</p>
      </div>`;
  };

  const render = () => {
    if (!order) return renderGuestGate();
    if (order.status === "Cancelled" || order.status === "Expired" || order.paymentStatus === "expired") {
      page.innerHTML = `
        <div class="summary narrow text-center payment-demo-panel">
          <p class="eyebrow justify-content-center">ORDER UPDATE</p>
          <h1 class="h3">${order.status === "Expired" ? "This order has expired." : "This order has been cancelled."}</h1>
          <p class="meta">Order number: <strong>${esc(order.ref)}</strong></p>
          <p class="meta">${esc(statusText(order.paymentStatus))}. Any stock reservation has been released.</p>
          <a class="btn btn-herb w-100" href="shop.html">Return to the shop</a>
        </div>`;
      return;
    }

    if (order.paymentStatus !== "paid") {
      const isLocal = HerboraApi.driver === "local";
      const isExpired = order.paymentStatus === "expired";
      const expiry = order.expiresAt ? "Payment must be completed before " + esc(formatTrackingDate(order.expiresAt)) + "." : "";
      page.innerHTML = `
        <div class="summary narrow text-center payment-demo-panel">
          <p class="eyebrow justify-content-center">CHECKOUT</p>
          <h1 class="h3">${esc(statusText(order.paymentStatus))}</h1>
          <p class="meta">Order number: <strong>${esc(order.ref)}</strong></p>
          <p class="price fs-2">${money(order.total)}</p>
          ${expiry ? '<p class="meta">' + expiry + '</p>' : ""}
${order.orderStatus === "cancellation_requested"
            ? '<p class="meta">Your cancellation request is awaiting store review. Payment actions are paused until the store responds.</p>'
            : order.paymentStatus === "processing"
              ? '<p class="meta">We are checking the payment provider response. Refresh this page to see the latest status.</p><button class="btn btn-outline-herb w-100" data-refresh-payment type="button">Refresh payment status</button>'
              : isLocal
                ? '<p class="meta">Preview only. No real money will be taken.</p><button class="btn btn-herb w-100 mb-2" data-pay="paid" type="button">Simulate successful payment</button><button class="btn btn-outline-herb w-100 mb-2" data-pay="failed" type="button">Simulate failed payment</button><button class="btn btn-link link-herb" data-pay="cancelled" type="button">Cancel payment</button>'
                : '<p class="meta">You will be redirected to the payment provider’s secure hosted checkout.</p><button class="btn btn-herb w-100" data-pay="start" type="button">Continue to secure payment</button>'}
${order.orderStatus === "cancellation_requested" || order.paymentStatus === "processing" ? "" : '<button class="btn btn-link link-herb mt-2" data-request-cancel type="button">Request order cancellation</button>'}
          <p class="small mt-3 mb-0"><a href="cart.html" class="link-herb">Return to your basket</a></p>
        </div>`;
      return;
    }

    page.innerHTML = `
      <div class="order-confirmation">
        <div class="order-confirmation-head text-center">
          <span class="order-success-icon"><i class="fa-solid fa-check"></i></span>
          <p class="eyebrow justify-content-center">ORDER RECEIVED</p>
          <h1>Your order is confirmed.</h1>
          <p>Thank you, ${esc(order.contact?.name || "Customer")}. You can follow the order progress below.</p>
          ${HerboraApi.driver === "local" ? '<p class="demo-payment-note">Preview only: no real payment was collected.</p>' : ""}
        </div>
        <div class="order-summary-card">
          <div class="order-summary-top"><span>ORDER NUMBER</span><strong>${esc(order.ref)}</strong></div>
          ${line("Date placed", esc(formatTrackingDate(order.created)))}
          ${line("Payment", esc(statusText(order.paymentStatus)))}
          ${line("Transaction reference", esc(order.txRef || order.payment?.providerReference || "Not supplied"))}
          <hr>
          ${(order.items || []).map((item) => line(esc(item.name) + " × " + item.qty, money(item.price * item.qty))).join("")}
          <hr>
          ${line("Subtotal", money(order.subtotal))}
          ${line("Delivery fee", money(order.fee))}
          <div class="order-total-line">${line("Total paid", money(order.total))}</div>
          <hr>
          <h2 class="h5">${order.method === "delivery" ? "Delivery address" : "Store pickup"}</h2>
          ${order.method === "delivery"
            ? '<p class="mb-1">' + esc(order.contact?.name || "") + '<br>' + esc(order.contact?.phone || "") + '<br>' + addressText(order.address) + '</p>'
            : '<p class="mb-1">' + esc(HERBORA.config.address) + '</p><p class="meta">Pickup address will be confirmed by the business.</p>'}
${HerboraApi.driver === "local" && order.method === "delivery" && order.address?.state
            ? '<p class="meta">Estimated delivery window: ' + esc(Delivery.zone(order.address.state).days) + ' (sample estimate).</p>'
            : ""}
        </div>
        ${tracking(order)}
        ${!["delivered", "collected", "cancelled", "expired", "cancellation_requested"].includes(order.orderStatus) ? '<p class="text-center mt-3"><button class="btn btn-link link-herb" data-request-cancel type="button">Request order cancellation</button></p>' : order.orderStatus === "cancellation_requested" ? '<p class="meta text-center mt-3">Your cancellation request is awaiting store review.</p>' : ""}
        <div class="order-next-actions d-flex flex-wrap justify-content-center gap-2">
          <a class="btn btn-herb" href="track.html?ref=${encodeURIComponent(order.ref)}">Track this order</a>
          ${order.userId ? '<a class="btn btn-outline-herb" href="account.html">My orders</a>' : ""}
          <a class="btn btn-outline-herb" href="shop.html">Continue shopping</a>
          <button class="btn btn-outline-herb" data-print type="button">Print receipt</button>
        </div>
      </div>`;
  };

  const loadOrder = async () => {
    page.innerHTML = '<p class="text-center meta py-5">Loading your order…</p>';
    if (user) order = await HerboraApi.orders.get(ref);
    if (!order && guestPhone) order = await HerboraApi.orders.track(ref, guestPhone);
    if (!order && !guestPhone) return renderGuestGate();
    if (paymentReturn && order && order.paymentStatus !== "paid") await verifyPayment();
    if (order?.paymentStatus === "paid") await Cart.removeOrdered(order.items || []);
    render();
  };

  page.addEventListener("submit", async (event) => {
    if (!event.target.matches("#guestOrderVerify")) return;
    event.preventDefault();
    const field = document.getElementById("guestOrderPhone");
    const value = field?.value.trim() || "";
    if (!field?.checkValidity()) { field?.reportValidity(); return; }
    const button = event.target.querySelector('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = "Verifying…"; }
    try {
      guestPhone = value;
      await loadOrder();
      if (!order) throw new Error("We could not verify this order. Check the reference and phone number.");
    } catch (error) {
      guestPhone = "";
      renderGuestGate(error.message || "We could not verify this order. Check your details and try again.");
    }
  });

  page.addEventListener("click", async (event) => {
    if (event.target.closest("[data-print]")) { window.print(); return; }
    const refresh = event.target.closest("[data-refresh-payment]");
    if (refresh) {
      refresh.disabled = true;
      try { await verifyPayment(); render(); }
      catch (error) { Swal.fire({ icon: "error", title: "Unable to refresh payment", text: error.message || "Please try again." }); }
      return;
    }
    const cancelRequest = event.target.closest("[data-request-cancel]");
    if (cancelRequest) {
      const answer = await Swal.fire({
        icon: "warning",
        title: "Request order cancellation?",
        input: "textarea",
        inputLabel: "Reason (optional)",
        inputPlaceholder: "Tell the store why you need to cancel this order.",
        showCancelButton: true,
        confirmButtonText: "Send request",
        confirmButtonColor: "#153D2C"
      });
      if (!answer.isConfirmed) return;
      cancelRequest.disabled = true;
      try {
        order = await HerboraApi.orders.requestCancellation(ref, user?.id || null, answer.value || "", guestPhone || null);
        render();
        Swal.fire({ icon: "success", title: "Cancellation request sent", text: "The store will review your request. A paid order is not refunded automatically.", confirmButtonColor: "#153D2C" });
      } catch (error) {
        Swal.fire({ icon: "error", title: "Unable to send request", text: error.message || "Please try again.", confirmButtonColor: "#153D2C" });
        cancelRequest.disabled = false;
      }
      return;
    }
    const button = event.target.closest("[data-pay]");
    if (!button || busy) return;
    busy = true;
    button.disabled = true;
    const originalText = button.textContent;
    button.textContent = "Processing…";
    try {
      const response = await HerboraApi.orders.startPayment(ref, user?.id || null, button.dataset.pay === "start" ? "paid" : button.dataset.pay, guestPhone || null);
      if (HerboraApi.driver === "http") {
        const rawUrl = response?.checkoutUrl || response?.authorizationUrl || response?.paymentUrl || response?.redirectUrl;
        if (!rawUrl) throw new Error("The payment provider did not return a checkout URL. Please try again.");
        const target = new URL(rawUrl);
        const host = target.hostname.toLowerCase();
        const allowed = target.protocol === "https:" && (host === "paystack.com" || host.endsWith(".paystack.com") || host === "flutterwave.com" || host.endsWith(".flutterwave.com"));
        if (!allowed) throw new Error("The payment provider returned an untrusted checkout address.");
        location.assign(target.href);
        return;
      }
      order = response;
      if (order?.paymentStatus === "paid") await Cart.removeOrdered(order.items || []);
      render();
    } catch (error) {
      Swal.fire({ icon: "error", title: "Payment action failed", text: error.message || "Please try again.", confirmButtonColor: "#153D2C" });
      if (order?.paymentStatus === "processing") render();
    } finally {
      busy = false;
      if (button.isConnected) { button.disabled = false; button.textContent = originalText; }
    }
  });

  try { await loadOrder(); }
  catch (error) { page.textContent = error.message || "Your order could not be loaded. Please refresh and try again."; }
})();