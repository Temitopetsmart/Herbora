/* Simulated payment, order confirmation and customer tracking link */
(async () => {
  const user = Auth.requireLogin();
  if (!user) return;
  const page = document.getElementById("orderPage");
  const ref = new URLSearchParams(location.search).get("ref");

  const line = (label, value) =>
    '<div class="d-flex justify-content-between gap-3"><span>' + label + '</span><span>' + value + '</span></div>';

  async function render() {
    page.innerHTML = '<p class="text-center meta py-5">Loading your order…</p>';
    const order = await HerboraApi.orders.get(ref);
    if (!order) {
      page.innerHTML = '<div class="empty"><h1 class="h3">Order not found</h1><p class="meta">We could not find this order in your account.</p><a class="btn btn-herb px-4" href="account.html">My orders</a></div>';
      return;
    }

    if (order.status === "Cancelled") {
      page.innerHTML =
        '<div class="summary narrow text-center payment-demo-panel">' +
          '<p class="eyebrow justify-content-center">ORDER UPDATE</p>' +
          '<h1 class="h3">This order has been cancelled.</h1>' +
          '<p class="meta">Order number: <strong>' + esc(order.ref) + '</strong></p>' +
          '<p class="meta">Payment status: ' + esc(order.paymentStatus || "not recorded") + '. No payment action is available for this cancelled order.</p>' +
          '<a class="btn btn-herb w-100" href="account.html">View my orders</a>' +
          '<a class="btn btn-link link-herb w-100" href="shop.html">Return to the shop</a>' +
        '</div>';
      return;
    }

    if (order.paymentStatus !== "paid") {
      const notes = {
        pending: "Payment pending",
        failed: "Payment failed. You can try again.",
        cancelled: "Payment cancelled. Your basket is still saved.",
      };
      page.innerHTML = `
        <div class="summary narrow text-center payment-demo-panel">
          <p class="eyebrow justify-content-center">CHECKOUT</p>
          <h1 class="h3">${notes[order.paymentStatus] || "Payment pending"}</h1>
          <p class="meta">Order number: <strong>${esc(order.ref)}</strong></p>
          <p class="price fs-2">${money(order.total)}</p>
          <p class="meta">This is a payment simulation. No money will be taken.</p>
          <button class="btn btn-herb w-100 mb-2" data-pay="paid">Simulate successful payment</button>
          <button class="btn btn-outline-herb w-100 mb-2" data-pay="failed">Simulate failed payment</button>
          <button class="btn btn-link link-herb" data-pay="cancelled">Cancel payment</button>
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
          <p>Thank you, ${esc(order.contact.name)}. You can follow the order progress below.</p>
          <p class="demo-payment-note">Preview only: no real payment was collected.</p>
        </div>

        <div class="order-summary-card">
          <div class="order-summary-top"><span>ORDER NUMBER</span><strong>${esc(order.ref)}</strong></div>
          ${line("Date placed", formatTrackingDate(order.created))}
          ${line("Payment", "Paid (simulated · " + esc(order.payWith) + ")")}
          ${line("Transaction reference", esc(order.txRef || "Demo transaction"))}
          <hr>
          ${order.items.map((item) => line(esc(item.name) + " × " + item.qty, money(item.price * item.qty))).join("")}
          <hr>
          ${line("Subtotal", money(order.subtotal))}
          ${line("Delivery fee", money(order.fee))}
          <div class="order-total-line">${line("Total paid", money(order.total))}</div>
          <hr>
          <h2 class="h5">${order.method === "delivery" ? "Delivery address" : "Store pickup"}</h2>
          ${order.method === "delivery"
            ? '<p class="mb-1">' + esc(order.contact.name) + '<br>' + esc(order.contact.phone) + '<br>' + addressText(order.address) + '</p>'
            : '<p class="mb-1">' + esc(HERBORA.config.address) + '</p><p class="meta">Pickup address will be confirmed by the business.</p>'}
          ${order.method === "delivery" && order.address?.state
            ? '<p class="meta">Estimated delivery window: ' + esc(Delivery.zone(order.address.state).days) + ' (sample estimate).</p>'
            : ""}
        </div>

        ${tracking(order)}
        <div class="order-next-actions d-flex flex-wrap justify-content-center gap-2">
          <a class="btn btn-herb" href="track.html?ref=${encodeURIComponent(order.ref)}">Track this order</a>
          <a class="btn btn-outline-herb" href="account.html">My orders</a>
          <a class="btn btn-outline-herb" href="shop.html">Continue shopping</a>
          <button class="btn btn-outline-herb" data-print type="button">Print receipt</button>
        </div>
      </div>`;
  }

  page.addEventListener("click", async (event) => {
    if (event.target.closest("[data-print]")) {
      window.print();
      return;
    }
    const button = event.target.closest("[data-pay]");
    if (!button) return;
    button.disabled = true;
    const originalText = button.textContent;
    button.textContent = "Processing…";
    try {
      const order = await HerboraApi.orders.startPayment(ref, user.id, button.dataset.pay);
      if (order?.paymentStatus === "paid") await Cart.removeOrdered(order.items);
      await render();
    } catch (error) {
      Swal.fire({ icon: "error", title: "Payment action failed", text: error.message || "Please try again.", confirmButtonColor: "#153D2C" });
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  });

  await render();
})();