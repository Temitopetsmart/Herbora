/* Pieces used by more than one page */
const categoryName = (id) => HERBORA.categories.find((c) => c.id === id).name;

const productUrl = (p) => `product.html?slug=${encodeURIComponent(p.slug)}`;

const starRating = (rating) => `
  <span class="stars" role="img" aria-label="${rating.toFixed(1)} out of 5">
    ${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= Math.round(rating) ? "fa-solid" : "fa-regular"} fa-star"></i>`).join("")}
  </span>`;

const productCard = (p) => `
  <div class="col-6 col-lg-3">
    <article class="product">
      <a class="product-img" href="${productUrl(p)}" aria-label="View ${p.name}">${productArt(p)}</a>
        ${Wishlist.button(p.id)}
      <div class="product-body">
        <h3>${p.name}</h3>
        <div class="meta">${p.size} &middot; ${p.inStock ? "In stock" : "Out of stock"}</div>
        <div class="price">${money(p.price)}</div>
        <button class="btn btn-herb" data-add="${p.id}" ${p.inStock ? "" : "disabled"}>${p.inStock ? "Add to cart" : "Unavailable"}</button>
        <a class="btn btn-link link-herb btn-sm mt-1" href="${productUrl(p)}">View details</a>
      </div>
    </article>
  </div>`;

/* ===== Wishlist ===== */
const Wishlist = (() => {
  const key = () =>
    Auth.user() ? `herbora_wishlist_${Auth.user().id}` : "herbora_wishlist";
  const ids = () => Store.read(key(), []);
  const has = (id) => ids().includes(id);

  const button = (id) => `
    <button type="button" class="heart ${has(id) ? "on" : ""}" data-wish="${id}" aria-pressed="${has(id)}" aria-label="Save to wishlist">
      <i class="${has(id) ? "fa-solid" : "fa-regular"} fa-heart"></i>
    </button>`;

  function renderPage() {
    const page = document.getElementById("wishlistPage");
    if (!page) return;
    const list = ids().map(findProduct).filter(Boolean);
    page.innerHTML = list.length
      ? `<div class="row g-3 g-md-4">${list.map(productCard).join("")}</div>`
      : `<div class="empty"><i class="fa-regular fa-heart"></i><p>Your wishlist is empty.</p><a class="btn btn-herb px-4" href="shop.html">Browse products</a></div>`;
  }

  document.addEventListener("click", (e) => {
    const heart = e.target.closest("[data-wish]");
    if (!heart) return;
    const id = Number(heart.dataset.wish);
    Store.write(
      key(),
      has(id) ? ids().filter((x) => x !== id) : [...ids(), id],
    );
    document.querySelectorAll(`[data-wish="${id}"]`).forEach((b) => {
      b.outerHTML = button(id);
    });
    renderPage();
  });

  queueMicrotask(renderPage); // runs once Wishlist exists
  return { button };
})();
