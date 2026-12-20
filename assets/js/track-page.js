/* Customer order lookup by reference and phone number */
(async () => {
  const page = document.getElementById("trackPage");
  const form = document.getElementById("trackForm");
  const result = document.getElementById("trackingResult");
  if (!page || !form || !result) return;

  const params = new URLSearchParams(location.search);
  const requestedRef = params.get("ref") || "";
  const refInput = document.getElementById("trackingReference");
  const phoneInput = document.getElementById("trackingPhone");
  refInput.value = requestedRef;

  let currentUser = null;
  try { currentUser = await HerboraApi.auth.current(); }
  catch (error) {
    if (error.status !== 401) { result.innerHTML = '<div class="tracking-lookup-message error">' + esc(error.message || "Order tracking is temporarily unavailable.") + '</div>'; return; }
  }
  if (requestedRef && currentUser) {
    const ownOrder = await HerboraApi.orders.get(requestedRef);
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

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const reference = refInput.value.trim().toUpperCase();
    const phone = phoneInput.value.trim();

    if (!reference || phone.replace(/\D/g, "").length < 7) {
      result.innerHTML = '<div class="tracking-lookup-message error">Enter your order number and the phone number used at checkout.</div>';
      return;
    }

    const submitButton = form.querySelector('[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    result.innerHTML = '<div class="tracking-lookup-message">Looking up your order…</div>';
    try {
      const order = await HerboraApi.orders.track(reference, phone);
      if (!order) {
        result.innerHTML = '<div class="tracking-lookup-message error">We could not find an order matching those details. Check the order number and phone number, then try again.</div>';
        return;
      }
      showOrder(order);
    } catch (error) {
      result.innerHTML = '<div class="tracking-lookup-message error">' + esc(error.message || "We could not look up this order. Please try again.") + '</div>';
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
})();