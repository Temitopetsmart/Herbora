/* Guest cart. Only id and quantity are stored; prices always come from the catalogue. */
const Cart = (() => {
  const MAX = 20;
  const GUEST = "herbora_cart";
  const KEY = Auth.user() ? `herbora_cart_${Auth.user().id}` : GUEST;
  const variantFor = (product, variantId) => product?.variants?.find((variant) => String(variant.id) === String(variantId)) || product?.variants?.find((variant) => variant.isAvailable) || product?.variants?.[0] || null;
  const availableQty = (variant) => !variant ? 0 : variant.stockQty == null ? (variant.isAvailable ? MAX : 0) : Math.max(0, Number(variant.stockQty) - (Number(variant.reservedQty) || 0));
  const normaliseLine = (line) => {
    if (!line || !Number.isInteger(Number(line.qty)) || Number(line.qty) < 1) return null;
    const productId = String(line.productId ?? line.id ?? "").trim();
    const product = findProduct(productId);
    const variant = variantFor(product, line.variantId);
    if (!product || product.status === "archived") return;
    const limit = Math.min(MAX, availableQty(variant));
    if (!product || product.status === "archived" || !variant || limit < 1) return null;
    return { id: productId, productId, variantId: String(variant.id), qty: Math.min(Number(line.qty), limit) };
  };

  const read = (key) => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return Array.isArray(saved) ? saved.map(normaliseLine).filter(Boolean) : [];
    } catch {
      return [];
    }
  };

  // Safety net: a basket left from before login always joins the account basket
  if (KEY !== GUEST) {
    const leftover = read(GUEST);
    if (leftover.length) {
      const own = read(KEY);
      leftover.forEach((g) => {
        const line = own.find((i) => i.id === g.id);
        if (line) line.qty = Math.max(line.qty, g.qty);
        else own.push(g);
      });
      try {
        localStorage.setItem(KEY, JSON.stringify(own.map(({ productId, variantId, qty }) => ({ productId, variantId, qty }))));
        localStorage.removeItem(GUEST);
      } catch {
        /* storage unavailable */
      }
    }
  }

  const load = () => read(KEY);

  let items = load();

  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items.map(({ productId, variantId, qty }) => ({ productId, variantId, qty }))));
      render();
      return true;
    } catch (error) {
      console.error("Herbora basket could not be saved.", error);
      Swal.fire({
        icon: "error",
        title: "Basket not saved",
        text: "Your browser could not save this change. Check available storage and try again.",
        confirmButtonColor: "#153D2C",
      });
      return false;
    }
  };

  const add = (id, qty = 1, variantId = null) => {
    const product = findProduct(id);
    const variant = variantFor(product, variantId);
    const amount = Number(qty);
    const limit = Math.min(MAX, availableQty(variant));
    if (!product || product.status === "archived" || !variant || limit < 1 || !Number.isInteger(amount) || amount < 1) return false;
    const productId = String(product.id);
    const line = items.find((item) => item.productId === productId && item.variantId === String(variant.id));
    const current = line ? line.qty : 0;
    if (current >= limit) {
      Swal.fire({ toast: true, position: "bottom-end", icon: "info", title: "Only " + limit + " available", showConfirmButton: false, timer: 1800 });
      return false;
    }
    const nextQty = Math.min(current + amount, limit);
    if (line) line.qty = nextQty;
    else items.push({ id: productId, productId, variantId: String(variant.id), qty: nextQty });
    if (!save()) return false;
    Swal.fire({
      toast: true,
      position: "bottom-end",
      icon: "success",
      text: nextQty < current + amount ? "Added " + product.name + " (maximum " + limit + ")" : product.name + " added",
      showConfirmButton: false,
      timer: 1800,
    });
    return true;
  };

  const change = (id, step, variantId) => {
    const line = items.find((item) => item.productId === String(id) && item.variantId === String(variantId));
    if (!line || ![-1, 1].includes(Number(step))) return;
    const product = findProduct(line.productId);
    const variant = variantFor(product, line.variantId);
    const limit = Math.min(MAX, availableQty(variant));
    if (Number(step) > 0 && line.qty >= limit) {
      Swal.fire({ toast: true, position: "bottom-end", icon: "info", title: "Only " + limit + " available", showConfirmButton: false, timer: 1800 });
      return;
    }
    line.qty = Math.min(line.qty + Number(step), limit);
    if (line.qty < 1) items = items.filter((item) => item !== line);
    save();
  };

  const remove = (id, variantId) => {
    items = items.filter((item) => !(item.productId === String(id) && item.variantId === String(variantId)));
    save();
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
      items = [];
      save();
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

  document.addEventListener("click", (e) => {
    const el = e.target.closest(
      "[data-add], [data-qty], [data-remove], [data-clear]",
    );
    if (!el) return;
    if (el.dataset.add) add(el.dataset.add);
    else if (el.dataset.qty)
      change(el.dataset.id, Number(el.dataset.qty), el.dataset.variantId);
    else if (el.dataset.remove) remove(el.dataset.remove, el.dataset.variantId);
    else clear();
  });

  // Keep several open tabs in sync
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      items = load();
      render();
    }
  });

  // Used by checkout and payment
  const removeOrdered = (ordered) => {
    const lines = Array.isArray(ordered) ? ordered : [];
    items = items.map((item) => {
      const orderedQty = lines.filter((line) => {
        const productId = String(line.productId ?? line.id ?? "");
        const product = findProduct(productId);
        const variant = variantFor(product, line.variantId);
        return productId === item.productId && String(variant?.id || "") === item.variantId;
      }).reduce((sum, line) => sum + (Number(line.qty) || 0), 0);
      return { ...item, qty: item.qty - orderedQty };
    }).filter((item) => item.qty > 0);
    save();
  };

  render();
  return { add, removeOrdered, items: () => items.map((i) => ({ ...i })) };
})();
