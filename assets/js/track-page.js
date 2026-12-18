/* Customer order lookup by reference and phone number */
(() => {
  const page = document.getElementById("trackPage");
  const form = document.getElementById("trackForm");
  const result = document.getElementById("trackingResult");
  if (!page || !form || !result) return;

  const params = new URLSearchParams(location.search);
  const requestedRef = params.get("ref") || "";
  const refInput = document.getElementById("trackingReference");
  const phoneInput = document.getElementById("trackingPhone");
  refInput.value = requestedRef;

  const currentUser = Auth.user();
  if (requestedRef && currentUser) {
    const ownOrder = Orders.find(requestedRef, currentUser.id);
    if (ownOrder) {
      phoneInput.value = ownOrder.contact?.phone || currentUser.phone || "";
      showOrder(ownOrder);
    }
  }

  function showOrder(order) {
    const ownAccountOrder = currentUser && order.userId === currentUser.id;
    result.innerHTML = `
      <div class="tracking-result-heading">
        <div><span class="tracking-overline">ORDER NUMBER</span><strong>${esc(order.ref)}</strong></div>
        <span class="tracking-status-badge">${esc(orderStatusLabel(order))}</span>
      </div>
      ${tracking(order)}
      ${ownAccountOrder ? '<a class="btn btn-outline-herb mt-3" href="order.html?ref=' + encodeURIComponent(order.ref) + '">View order details</a>' : ""}
    `;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const reference = refInput.value.trim().toUpperCase();
    const phone = phoneInput.value.trim();

    if (!reference || phone.replace(/\D/g, "").length < 7) {
      result.innerHTML = '<div class="tracking-lookup-message error">Enter your order number and the phone number used at checkout.</div>';
      return;
    }

    const order = Orders.lookup(reference, phone);
    if (!order) {
      result.innerHTML = '<div class="tracking-lookup-message error">We could not find an order matching those details in this browser. Check the order number and phone number, or sign in to the account used for checkout.</div>';
      return;
    }

    showOrder(order);
  });
})();