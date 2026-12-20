/* Shared catalogue components */
const categoryName = (id) => {
  const category = HERBORA.categories.find((item) => item.id === id);
  return category ? category.name : "Herbora collection";
};

const productUrl = (product) =>
  "product.html?slug=" + encodeURIComponent(product.slug);

const starRating = (rating) =>
  '<span class="stars" role="img" aria-label="' + Number(rating).toFixed(1) + ' out of 5">' +
    [1, 2, 3, 4, 5].map((n) =>
      '<i class="' + (n <= Math.round(rating) ? "fa-solid" : "fa-regular") + ' fa-star"></i>'
    ).join("") +
  '</span>';

const productCard = (product) =>
  '<div class="col-6 col-lg-3">' +
    '<article class="product">' +
      '<div class="product-media">' +
        '<a class="product-img" href="' + productUrl(product) + '" aria-label="' + esc("View " + product.name) + '">' +
          productArt(product) +
        '</a>' +
        Wishlist.button(product.id) +
      '</div>' +
      '<div class="product-body">' +
        '<div class="product-card-meta">' +
          '<span class="product-category">' + esc(categoryName(product.category)) + '</span>' +
          '<span class="stock-label ' + (product.inStock ? "is-available" : "is-unavailable") + '">' +
            (product.inStock ? "In stock" : "Unavailable") +
          '</span>' +
        '</div>' +
        '<h3><a href="' + productUrl(product) + '">' + esc(product.name) + '</a></h3>' +
        '<div class="product-card-foot">' +
          '<div><span class="meta product-size">' + esc(product.size) + '</span>' +
          '<strong class="price">' + money(product.price) + '</strong></div>' +
          '<button type="button" class="btn btn-herb product-add" data-add="' + product.id + '"' +
            (product.inStock ? "" : " disabled") +
            ' aria-label="' + esc(product.inStock ? "Add " + product.name + " to basket" : product.name + " is unavailable") + '">' +
            '<i class="fa-solid fa-plus" aria-hidden="true"></i>' +
          '</button>' +
        '</div>' +
      '</div>' +
    '</article>' +
  '</div>';

/* ===== Wishlist ===== */
const Wishlist = (() => {
  const key = () =>
    Auth.user() ? "herbora_wishlist_" + Auth.user().id : "herbora_wishlist";
  const ids = () => {
    const saved = Store.read(key(), []);
    return Array.isArray(saved) ? [...new Set(saved.map((id) => String(id).trim()).filter(Boolean))] : [];
  };
  const has = (id) => ids().includes(String(id));

  const button = (id) =>
    '<button type="button" class="heart ' + (has(id) ? "on" : "") +
      '" data-wish="' + id + '" aria-pressed="' + has(id) +
      '" aria-label="' + (has(id) ? "Remove from wishlist" : "Save to wishlist") + '">' +
      '<i class="' + (has(id) ? "fa-solid" : "fa-regular") + ' fa-heart" aria-hidden="true"></i>' +
    '</button>';

  function renderPage() {
    const page = document.getElementById("wishlistPage");
    if (!page) return;
    const list = ids().map(findProduct).filter(Boolean);
    page.innerHTML = list.length
      ? '<div class="row g-3 g-md-4">' + list.map(productCard).join("") + '</div>'
      : '<div class="empty"><i class="fa-regular fa-heart"></i><p>Your wishlist is empty.</p><a class="btn btn-herb px-4" href="shop.html">Browse products</a></div>';
  }

  document.addEventListener("click", (event) => {
    const heart = event.target.closest("[data-wish]");
    if (!heart) return;
    const id = String(heart.dataset.wish);
    try {
      Store.write(key(), has(id) ? ids().filter((item) => item !== id) : [...ids(), id]);
    } catch (error) {
      Swal.fire({ icon: "error", title: "Wishlist not saved", text: error.message || "Please try again.", confirmButtonColor: "#153D2C" });
      return;
    }
    document.querySelectorAll('[data-wish="' + id + '"]').forEach((buttonElement) => {
      buttonElement.outerHTML = button(id);
    });
    renderPage();
  });

  queueMicrotask(renderPage);
  return { button };
})();
