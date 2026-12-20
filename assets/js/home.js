/* Homepage category filters and merchandising */
(() => {
  const byId = (id) => document.getElementById(id);
  const categoryGrid = byId("categoryGrid");
  const featuredGrid = byId("featuredGrid");
  const featuredTitle = byId("featuredTitle");
  const clearFilter = byId("clearFilter");

  byId("heroArt").innerHTML = heroArt();
  byId("aboutArt").innerHTML = aboutArt();

  categoryGrid.innerHTML = HERBORA.categories.map((category) => {
    const photo = category.image || categoryPhotos[category.id] || categoryPhotos.blends;
    return (
      '<div class="col-6 col-lg-3">' +
        '<button type="button" class="category-card" data-category="' + category.id + '"' +
          ' style="--category-image:url(&quot;' + esc(photo) + '&quot;)" aria-label="Browse ' + esc(category.name) + '">' +
          '<span class="category-card-name">' + esc(category.name) + '</span>' +
          '<span class="category-card-arrow"><i class="fa-solid fa-arrow-right"></i></span>' +
        '</button>' +
      '</div>'
    );
  }).join("");

  const renderProducts = (categoryId) => {
    const products = HERBORA.products.filter((product) =>
      product.status !== "archived" && (categoryId ? product.category === categoryId : product.featured)
    );

    featuredGrid.innerHTML = products.length
      ? products.map(productCard).join("")
      : '<div class="col-12"><div class="empty"><p>No products are listed in this category yet.</p><a class="btn btn-outline-herb" href="shop.html">Browse all products</a></div></div>';

    featuredTitle.textContent = categoryId ? categoryName(categoryId) : "Featured products";
    clearFilter.classList.toggle("d-none", !categoryId);

    document.querySelectorAll(".category-card").forEach((button) => {
      button.classList.toggle("active", button.dataset.category === categoryId);
    });
  };

  renderProducts(null);
  clearFilter.addEventListener("click", () => renderProducts(null));

  document.addEventListener("click", (event) => {
    const categoryButton = event.target.closest("[data-category]");
    if (!categoryButton) return;
    renderProducts(categoryButton.dataset.category);
    byId("featured").scrollIntoView({ behavior: "smooth", block: "start" });
  });
})();
