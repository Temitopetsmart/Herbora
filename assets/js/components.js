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
      <div class="product-body">
        <h3>${p.name}</h3>
        <div class="meta">${p.size} &middot; ${p.inStock ? "In stock" : "Out of stock"}</div>
        <div class="price">${money(p.price)}</div>
        <button class="btn btn-herb" data-add="${p.id}" ${p.inStock ? "" : "disabled"}>${p.inStock ? "Add to cart" : "Unavailable"}</button>
        <a class="btn btn-link link-herb btn-sm mt-1" href="${productUrl(p)}">View details</a>
      </div>
    </article>
  </div>`;
