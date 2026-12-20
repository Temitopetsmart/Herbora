/* Checkout: contact, fulfilment, address, review, payment choice */
(async () => {
  const page = document.getElementById("checkoutPage");
  if (!page) return;
  const $ = (id) => document.getElementById(id);
  let user = null;
  try { user = await HerboraApi.auth.current(); }
  catch (error) { if (error.status !== 401) { page.textContent = error.message || "Checkout is temporarily unavailable. Please try again."; return; } }
  user = user || { id: null, name: "", phone: "", email: "", addresses: [] };
  user.addresses = Array.isArray(user.addresses) ? user.addresses : [];

  let initialCartLines = [];
  try { initialCartLines = await HerboraApi.cart.items(); }
  catch (error) { page.textContent = error.message || "Your basket could not be loaded. Refresh the page and try again."; return; }
  if (!initialCartLines.length) {
    page.innerHTML = `
      <div class="empty">
        <i class="fa-solid fa-bag-shopping"></i>
        <p>Your basket is empty.</p>
        <a class="btn btn-herb px-4" href="shop.html">Go to the shop</a>
      </div>`;
    return;
  }

  const radio = (name, value, label, checked) => `
    <label class="choice">
      <input class="form-check-input" type="radio" name="${name}" value="${value}" ${checked ? "checked" : ""}> ${label}
    </label>`;
  const input = (id, label, type, value, extra = "") => `
    <div class="col-md-6">
      <label class="form-label" for="${id}">${label}</label>
      <input class="form-control" id="${id}" type="${type}" value="${esc(value)}" required ${extra}>
    </div>`;

  page.innerHTML = `
    <header class="section-head"><h1>Checkout</h1></header>
    <div class="row gy-4 gx-lg-5">
      <form class="col-lg-7" id="checkoutForm" novalidate>
        <h2 class="h4">1. Contact</h2>
        <div class="row g-3 mb-4">
          ${input("name", "Full name", "text", user.name, 'minlength="2" maxlength="60" autocomplete="name"')}
          ${input("phone", "Phone number", "tel", user.phone, 'pattern="\\+?[0-9 \\-]{7,16}" maxlength="16" autocomplete="tel"')}
          ${input("email", "Email address", "email", user.email, 'maxlength="120" autocomplete="email"')}
        </div>

        <h2 class="h4">2. Fulfilment</h2>
        <div class="d-flex flex-wrap gap-2 mb-4">
          ${radio("method", "delivery", "Home delivery", true)}
          ${radio("method", "pickup", "Store pickup", false)}
        </div>

        <fieldset id="deliveryFields" class="mb-4">
          <h2 class="h4">3. Delivery address</h2>
          ${
            user.addresses.length
              ? `
            <select class="form-select mb-3" id="saved" aria-label="Saved addresses">
              <option value="">Use a new address</option>
              ${user.addresses.map((a, i) => `<option value="${i}">${addressText(a)}</option>`).join("")}
            </select>`
              : ""
          }
          ${AddressForm.html()}
          ${user.id ? '<label class="form-check mt-2"><input class="form-check-input" type="checkbox" id="saveAddress"> Save this address</label>' : '<p class="meta mt-2">You can check out as a guest. Your phone number will be used to verify order tracking.</p>'}
        </fieldset>

        <div id="pickupInfo" class="summary mb-4 d-none">
          <h2 class="h5">Pickup location</h2>
          <p class="mb-1">${esc(HERBORA.config.address)}</p>
          <p class="meta mb-0">${Delivery.pickupNote}</p>
        </div>

        <h2 class="h4">4. Payment method</h2>
        <div class="d-flex flex-wrap gap-2">
          ${radio("payWith", "Card", "Card", true)}
          ${radio("payWith", "Bank transfer", "Bank transfer", false)}
        </div>
      </form>

      <div class="col-lg-5">
        <aside class="summary">
          <h2 class="h4">Order summary</h2>
          <div id="review" aria-live="polite"></div>
          <button class="btn btn-herb w-100" form="checkoutForm">Continue to payment</button>
          <a class="btn btn-link link-herb w-100" href="cart.html">Edit basket</a>
        </aside>
      </div>
    </div>`;

  AddressForm.bind();
  const form = $("checkoutForm");
  const method = () => form.elements.method.value;
  const submitButton = page.querySelector('button[form="checkoutForm"]');
  const clientRequestId = crypto.randomUUID();

  const line = (label, amount) =>
    `<div class="d-flex justify-content-between gap-3"><span>${esc(label)}</span><span>${esc(amount)}</span></div>`;

  const review = async () => {
    const reviewElement = $("review");
    if (submitButton) submitButton.disabled = true;
    reviewElement.textContent = "Updating your order summary…";
    try {
      const lines = await HerboraApi.cart.items();
      const q = await HerboraApi.orders.quote(lines, method(), $("state").value);
      const feeNote = HerboraApi.driver === "local"
        ? "Preview fee rules. Free delivery from " + money(Delivery.freeOver) + "."
        : "Delivery fee is calculated from your selected state.";
      reviewElement.innerHTML =
      q.items
        .map((i) => line(`${i.name} × ${i.qty}`, money(i.price * i.qty)))
        .join("") +
      "<hr>" +
      line("Subtotal", money(q.subtotal)) +
      line("Delivery fee", q.fee === null ? "Choose a state" : money(q.fee)) +
      `<div class="fs-5 fw-bold my-2">${line("Total", money(q.total))}</div>` +
      `<p class="meta">${esc(feeNote)}</p>`;
      if (submitButton) submitButton.disabled = !lines.length || q.items.length !== lines.length;
    } catch (error) {
      reviewElement.innerHTML = `<p class="text-danger mb-0">${esc(error.message || "Unable to refresh the order summary. Please try again.")}</p>`;
      if (submitButton) submitButton.disabled = true;
    }
  };

  form.addEventListener("change", async (e) => {
    if (e.target.id === "saved")
      AddressForm.fill(user.addresses[e.target.value]);
    const pickup = method() === "pickup";
    $("deliveryFields").classList.toggle("d-none", pickup);
    $("deliveryFields").disabled = pickup; // disabled fields are not validated
    $("pickupInfo").classList.toggle("d-none", !pickup);
    await review();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const address = method() === "delivery" ? AddressForm.read() : null;
    if (
      !form.checkValidity() ||
      (address && (!address.area || !address.street)) ||
      !$("name").value.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($("email").value.trim())
    ) {
      form.classList.add("was-validated");
      Swal.fire({
        icon: "error",
        title: "Some details are missing",
        text: "Check the highlighted fields.",
        confirmButtonColor: "#153D2C",
      });
      return;
    }
    if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Creating order…"; }
    try {
      if (user.id && address && $("saveAddress")?.checked && !user.addresses.some((a) => a.street === address.street && a.state === address.state)) {
        user = await HerboraApi.auth.update({ addresses: [...user.addresses, address] });
      }
      const lines = await HerboraApi.cart.items();
      const quote = await HerboraApi.orders.quote(lines, method(), address?.state || "");
      if (!lines.length || quote.items.length !== lines.length || !Number.isFinite(Number(quote.total)) || quote.total <= 0 || quote.fee === null) {
        throw new Error("Your basket, stock or delivery details have changed. Review your order and try again.");
      }
      const order = await HerboraApi.orders.create({
        lines,
        method: method(),
        address,
        payWith: form.elements.payWith.value,
        clientRequestId,
        contact: {
          name: $("name").value.trim(),
          phone: $("phone").value.trim(),
          email: $("email").value.trim().toLowerCase(),
        },
      });
      if (!order?.ref) throw new Error("The order could not be created. Please try again.");
      location.href = `order.html?ref=${encodeURIComponent(order.ref)}`;
    } catch (error) {
      if (submitButton) { submitButton.disabled = false; submitButton.textContent = "Continue to payment"; }
      const existingRef = error.orderRef || error.details?.orderRef;
      if (existingRef) {
        const result = await Swal.fire({ icon: "warning", title: "Unpaid order found", text: error.message || "You already have an unpaid order.", showCancelButton: true, confirmButtonText: "Continue payment", confirmButtonColor: "#153D2C" });
        if (result.isConfirmed) location.href = "order.html?ref=" + encodeURIComponent(existingRef);
      } else {
        Swal.fire({ icon: "error", title: "Unable to create your order", text: error.message || "Please review your basket and try again.", confirmButtonColor: "#153D2C" });
      }
    }
  });

  await review();
})();
