/* Simulated payment, then confirmation */
(() => {
  const user = Auth.requireLogin();
  if (!user) return;
  const page = document.getElementById("orderPage");
  const ref = new URLSearchParams(location.search).get("ref");

  const line = (label, value) =>
    `<div class="d-flex justify-content-between gap-3"><span>${label}</span><span>${value}</span></div>`;

  function render() {
    const o = Orders.find(ref, user.id);
    if (!o) {
      page.innerHTML = `
        <div class="empty">
          <h1 class="h3">Order not found</h1>
          <a class="btn btn-herb px-4" href="account.html">My orders</a>
        </div>`;
      return;
    }

    if (o.paymentStatus !== "paid") {
      const notes = {
        pending: "Payment pending",
        failed: "Payment failed. You can try again.",
        cancelled: "Payment cancelled. Your basket is still saved.",
      };
      page.innerHTML = `
        <div class="summary narrow text-center">
          <p class="meta">Simulated payment. No money moves.</p>
          <h1 class="h3">${notes[o.paymentStatus]}</h1>
          <p>Order <strong>${o.ref}</strong> &middot; ${o.payWith}</p>
          <p class="price fs-2">${money(o.total)}</p>
          <button class="btn btn-herb w-100 mb-2" data-pay="paid">Simulate successful payment</button>
          <button class="btn btn-outline-herb w-100 mb-2" data-pay="failed">Simulate failed payment</button>
          <button class="btn btn-link link-herb" data-pay="cancelled">Cancel payment</button>
        </div>`;
      return;
    }

    page.innerHTML = `
      <div class="summary narrow">
        <div class="text-center">
          <i class="fa-solid fa-circle-check fa-3x link-herb mb-3"></i>
          <h1 class="h3">Thank you, your order is confirmed</h1>
          <p class="meta">Demo order. No real payment was taken.</p>
        </div>
        ${line("Order number", `<strong>${o.ref}</strong>`)}
        ${line("Transaction", o.txRef)}
        ${line("Order status", o.status)}
        ${line("Payment", `Paid (simulated, ${o.payWith})`)}
        ${tracking(o)}
        <hr>
        ${o.items.map((i) => line(`${i.name} &times; ${i.qty}`, money(i.price * i.qty))).join("")}
        <hr>
        ${line("Subtotal", money(o.subtotal))}
        ${line("Delivery fee", money(o.fee))}
        <div class="fw-bold fs-5">${line("Total", money(o.total))}</div>
        <hr>
        ${
          o.method === "delivery"
            ? `<h2 class="h5">Home delivery</h2>
             <p class="mb-1">${esc(o.contact.name)}, ${esc(o.contact.phone)}<br>${addressText(o.address)}</p>
             <p class="meta">Estimated: ${Delivery.zone(o.address.state).days} (sample).</p>`
            : `<h2 class="h5">Store pickup</h2>
             <p class="mb-1">${HERBORA.config.address}</p>
             <p class="meta">${Delivery.pickupNote}</p>`
        }
        <div class="d-flex flex-wrap gap-2 justify-content-center mt-3 d-print-none">
          <a class="btn btn-herb" href="shop.html">Continue shopping</a>
          <a class="btn btn-outline-herb" href="account.html">My orders</a>
          <button class="btn btn-outline-herb" data-print>Print</button>
        </div>
      </div>`;
  }

  page.addEventListener("click", (e) => {
    if (e.target.closest("[data-print]")) window.print();
    const button = e.target.closest("[data-pay]");
    if (!button) return;
    const order = Orders.pay(ref, user.id, button.dataset.pay);
    if (order?.paymentStatus === "paid") Cart.removeOrdered(order.items);
    render();
  });

  render();
})();
