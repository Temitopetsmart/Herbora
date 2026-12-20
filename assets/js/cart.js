/* Guest cart. Only id and quantity are stored; prices always come from the catalogue. */
const Cart = (() => {
  const MAX = 20;
  const variantFor = (product, variantId) => product?.variants?.find((variant) => String(variant.id) === String(variantId)) || product?.variants?.find((variant) => variant.isAvailable) || product?.variants?.[0] || null;
  const availableQty = (variant) => !variant ? 0 : variant.stockQty == null ? (variant.isAvailable ? MAX : 0) : Math.max(0, Number(variant.stockQty) - (Number(variant.reservedQty) || 0));
  const normaliseLine = (line) => {
    if (!line || !Number.isInteger(Number(line.qty)) || Number(line.qty) < 1) return null;
    const productId = String(line.productId ?? line.id ?? "").trim();
    const product = findProduct(productId);
    const variant = variantFor(product, line.variantId);
    const limit = Math.min(MAX, availableQty(variant));
    if (!product || product.status === "archived" || !variant || limit < 1) return null;
    return { id: productId, productId, variantId: String(variant.id), qty: Math.min(Number(line.qty), limit) };
  };

  let items = [];
  const refresh = async () => {
    const records = await HerboraApi.cart.items();
    items = Array.isArray(records) ? records.map(normaliseLine).filter(Boolean) : [];
    render();
    return items;
  };
  const ready = refresh().catch((error) => {
    const body = document.getElementById("cartBody");
    if (body) body.textContent = error.message || "Your basket could not be loaded. Please refresh and try again.";
    return [];
  });
  const add = async (id, qty = 1, variantId = null) => {
    await ready;
    const product = findProduct(id);
    const variant = variantFor(product, variantId);
    const amount = Number(qty);
    if (!product || product.status === "archived" || !variant || !Number.isInteger(amount) || amount < 1) return false;
    try {
      const result = await HerboraApi.cart.add(product.id, amount, variant.id);
      await refresh();
      if (result === false || result?.ok === false) {
        Swal.fire({ toast: true, position: "bottom-end", icon: "info", title: "Only " + (result?.limit || availableQty(variant)) + " available", showConfirmButton: false, timer: 1800 });
        return false;
      }
      Swal.fire({
        toast: true,
        position: "bottom-end",
        icon: "success",
        text: result?.capped ? "Added " + product.name + " (maximum " + result.limit + ")" : product.name + " added",
        showConfirmButton: false,
        timer: 1800,
      });
      return true;
    } catch (error) {
      Swal.fire({ icon: "error", title: "Basket not updated", text: error.message || "Please try again.", confirmButtonColor: "#153D2C" });
      return false;
    }
  };

  const change = async (id, step, variantId) => {
    await ready;
    const line = items.find((item) => item.productId === String(id) && item.variantId === String(variantId));
    if (!line || ![-1, 1].includes(Number(step))) return;
    const product = findProduct(line.productId);
    const variant = variantFor(product, line.variantId);
    const limit = Math.min(MAX, availableQty(variant));
    if (Number(step) > 0 && line.qty >= limit) {
      Swal.fire({ toast: true, position: "bottom-end", icon: "info", title: "Only " + limit + " available", showConfirmButton: false, timer: 1800 });
      return;
    }
    try {
      await HerboraApi.cart.update(line.productId, line.variantId, Math.max(0, Math.min(line.qty + Number(step), limit)));
      await refresh();
    } catch (error) {
      Swal.fire({ icon: "error", title: "Basket not updated", text: error.message || "Please try again.", confirmButtonColor: "#153D2C" });
    }
  };

  const remove = async (id, variantId) => {
    await ready;
    try {
      await HerboraApi.cart.remove(String(id), String(variantId));
      await refresh();
    } catch (error) {
      Swal.fire({ icon: "error", title: "Item could not be removed", text: error.message || "Please try again.", confirmButtonColor: "#153D2C" });
    }
  };

  const clear = async () => {
    const answer = await Swal.fire({
      icon: "warning",
      title: "Empty your basket?",
      showCancelButton: true,
      confirmButtonText: "Yes, empty it",
      cancelButtonText: "Keep items",
      confirmButtonColor: "#153D2C",
    });
    if (answer.isConfirmed) {
      await ready;
      await HerboraApi.cart.clear();
      await refresh();
    }
  };

  const subtotal = () =>
    items.reduce((sum, item) => {
      const product = findProduct(item.productId);
      const variant = variantFor(product, item.variantId);
      const price = variant ? HerboraContracts.fromMinorUnits(variant.priceMinor) ?? product.price : 0;
      return sum + price * item.qty;
    }, 0);

  const lines = () =>
    items
      .map((i) => {
        const p = findProduct(i.productId);
        const variant = variantFor(p, i.variantId);
        const price = HerboraContracts.fromMinorUnits(variant.priceMinor) ?? p.price;
        return `
      <div class="cart-item">
        <a class="cart-thumb" href="product.html?slug=${encodeURIComponent(p.slug)}" aria-label="View ${esc(p.name)}">${productArt(p)}</a>
        <div class="flex-grow-1">
          <strong>${esc(p.name)}</strong>
          <div class="meta">${esc(variant.sizeLabel || p.size)} &middot; ${money(price)}</div>
          <div class="qty mt-2">
            <button data-qty="-1" data-id="${p.id}" data-variant-id="${variant.id}" aria-label="Decrease quantity">&minus;</button>
            <span>${i.qty}</span>
            <button data-qty="1" data-id="${p.id}" data-variant-id="${variant.id}" aria-label="Increase quantity">+</button>
            <button class="ms-2" data-remove="${p.id}" data-variant-id="${variant.id}" aria-label="Remove ${esc(p.name)}"><i class="fa-regular fa-trash-can"></i></button>
          </div>
        </div>
        <strong class="text-nowrap">${money(price * i.qty)}</strong>
      </div>`;
      })
      .join("");

  const emptyState = () => `
    <div class="empty">
      <i class="fa-solid fa-bag-shopping"></i>
      <p>Your basket is empty.</p>
      <a class="btn btn-herb px-4" href="shop.html">Continue shopping</a>
    </div>`;

  const totals = () => `
    <div class="d-flex justify-content-between my-3"><span>Subtotal</span><strong>${money(subtotal())}</strong></div>
    <p class="meta">Delivery fee is calculated at checkout.</p>
    <a class="btn btn-herb w-100 mb-2" href="checkout.html">Proceed to checkout</a>`;

  function render() {
    document.getElementById("cartCount").textContent = items.reduce(
      (n, i) => n + i.qty,
      0,
    );

    // Side drawer (every page)
    document.getElementById("cartBody").innerHTML = items.length
      ? `${lines()}${totals()}
         <a class="btn btn-outline-herb w-100" href="cart.html">View full basket</a>`
      : emptyState();

    // Full basket page (cart.html only)
    const page = document.getElementById("cartPage");
    if (!page) return;
    page.innerHTML = items.length
      ? `<div class="row gy-4 gx-lg-5">
           <div class="col-lg-8">
             ${lines()}
             <div class="d-flex justify-content-between mt-3">
               <a class="btn btn-link link-herb px-0" href="shop.html">Continue shopping</a>
               <button class="btn btn-link link-herb px-0" data-clear>Empty basket</button>
             </div>
           </div>
           <div class="col-lg-4"><aside class="summary"><h2 class="h4">Order summary</h2>${totals()}</aside></div>
         </div>`
      : emptyState();
  }

  document.addEventListener("click", async (e) => {
    const el = e.target.closest(
      "[data-add], [data-qty], [data-remove], [data-clear]",
    );
    if (!el) return;
    if (el.dataset.add) await add(el.dataset.add);
    else if (el.dataset.qty)
      await change(el.dataset.id, Number(el.dataset.qty), el.dataset.variantId);
    else if (el.dataset.remove) await remove(el.dataset.remove, el.dataset.variantId);
    else await clear();
  });

  // Keep several open tabs in sync when using the local preview driver.
  window.addEventListener("storage", (event) => {
    if (event.key && event.key.startsWith("herbora_cart")) refresh().catch(() => {});
  });

  // Used by checkout and payment
  const removeOrdered = async (ordered) => {
    await ready;
    try {
      await HerboraApi.cart.removeOrdered(ordered);
      await refresh();
      return true;
    } catch (error) {
      Swal.fire({ icon: "error", title: "Basket could not be updated", text: error.message || "Please try again.", confirmButtonColor: "#153D2C" });
      return false;
    }
  };

  return { add, removeOrdered, items: () => items.map((i) => ({ ...i })), ready, refresh };
})();
