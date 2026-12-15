/* Guest cart. Only id and quantity are stored; prices always come from the catalogue. */
const Cart = (() => {
  const KEY = "herbora_cart";
  const MAX = 20;

  const load = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(saved)
        ? saved.filter((i) => i && findProduct(i.id)?.inStock && Number.isInteger(i.qty) && i.qty > 0)
        : [];
    } catch { return []; }
  };

  let items = load();

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* storage unavailable */ }
    render();
  };

  const add = (id) => {
    const product = findProduct(id);
    if (!product || !product.inStock) return;
    const line = items.find((i) => i.id === product.id);
    if (line) line.qty = Math.min(line.qty + 1, MAX);
    else items.push({ id: product.id, qty: 1 });
    save();
    Swal.fire({ toast: true, position: "bottom-end", icon: "success", title: `${product.name} added`, showConfirmButton: false, timer: 1800 });
  };

  const change = (id, step) => {
    const line = items.find((i) => i.id === id);
    if (!line) return;
    line.qty = Math.min(line.qty + step, MAX);
    if (line.qty < 1) items = items.filter((i) => i !== line);
    save();
  };

  const remove = (id) => { items = items.filter((i) => i.id !== id); save(); };

  function render() {
    document.getElementById("cartCount").textContent = items.reduce((n, i) => n + i.qty, 0);
    const body = document.getElementById("cartBody");

    if (!items.length) {
      body.innerHTML = `
        <div class="text-center py-5">
          <i class="fa-solid fa-bag-shopping fa-2x mb-3 link-herb"></i>
          <p>Your basket is empty.</p>
          <button class="btn btn-herb px-4" data-bs-dismiss="offcanvas">Continue shopping</button>
        </div>`;
      return;
    }

    const subtotal = items.reduce((sum, i) => sum + findProduct(i.id).price * i.qty, 0);

    body.innerHTML = items.map((i) => {
      const p = findProduct(i.id);
      return `
        <div class="cart-item">
          <div class="cart-thumb">${productArt(p)}</div>
          <div class="flex-grow-1">
            <strong>${p.name}</strong>
            <div class="meta">${p.size} &middot; ${money(p.price)}</div>
            <div class="qty mt-2">
              <button data-qty="-1" data-id="${p.id}" aria-label="Decrease quantity">&minus;</button>
              <span>${i.qty}</span>
              <button data-qty="1" data-id="${p.id}" aria-label="Increase quantity">+</button>
              <button class="ms-2" data-remove="${p.id}" aria-label="Remove ${p.name}"><i class="fa-regular fa-trash-can"></i></button>
            </div>
          </div>
        </div>`;
    }).join("") + `
      <div class="d-flex justify-content-between my-3"><span>Subtotal</span><strong>${money(subtotal)}</strong></div>
      <p class="meta">Delivery fee is calculated at checkout.</p>
      <button class="btn btn-herb w-100 mb-2" data-soon="Checkout">Proceed to checkout</button>
      <button class="btn btn-outline-herb w-100" data-bs-dismiss="offcanvas">Continue shopping</button>`;
  }

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-add], [data-qty], [data-remove]");
    if (!el) return;
    if (el.dataset.add) add(el.dataset.add);
    else if (el.dataset.qty) change(Number(el.dataset.id), Number(el.dataset.qty));
    else remove(Number(el.dataset.remove));
  });

  // Keep several open tabs in sync
  window.addEventListener("storage", (e) => { if (e.key === KEY) { items = load(); render(); } });

  render();
  return { add };
})();