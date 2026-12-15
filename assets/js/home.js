/* Homepage only */
(() => {
  const $ = (id) => document.getElementById(id);
  const categoryName = (id) => HERBORA.categories.find((c) => c.id === id).name;

  const card = (p) => `
    <div class="col-6 col-lg-3">
      <article class="product">
        <button class="product-img" data-view="${p.id}" aria-label="View ${p.name}">${productArt(p)}</button>
        <div class="product-body">
          <h3>${p.name}</h3>
          <div class="meta">${p.size} &middot; ${p.inStock ? "In stock" : "Out of stock"}</div>
          <div class="price">${money(p.price)}</div>
          <button class="btn btn-herb" data-add="${p.id}" ${p.inStock ? "" : "disabled"}>${p.inStock ? "Add to cart" : "Unavailable"}</button>
          <button class="btn btn-link link-herb btn-sm mt-1" data-view="${p.id}">View details</button>
        </div>
      </article>
    </div>`;

  const show = (el, list) => {
    el.innerHTML = list.map(card).join("");
  };

  $("heroArt").innerHTML = heroArt();
  $("aboutArt").innerHTML = aboutArt();

  $("categoryGrid").innerHTML = HERBORA.categories
    .map(
      (c) => `
    <div class="col-6 col-lg-3">
      <button class="category" data-category="${c.id}"><i class="fa-solid ${c.icon}"></i><span>${c.name}</span></button>
    </div>`,
    )
    .join("");

  const filter = (categoryId) => {
    const list = HERBORA.products.filter((p) =>
      categoryId ? p.category === categoryId : p.featured,
    );
    show($("featuredGrid"), list);
    $("featuredTitle").textContent = categoryId
      ? categoryName(categoryId)
      : "Featured products";
    $("clearFilter").classList.toggle("d-none", !categoryId);
    document
      .querySelectorAll(".category")
      .forEach((b) =>
        b.classList.toggle("active", b.dataset.category === categoryId),
      );
  };

  filter(null);
  show(
    $("bestGrid"),
    HERBORA.products.filter((p) => p.best),
  );

  $("reviewGrid").innerHTML = HERBORA.reviews
    .map(
      (r) => `
    <div class="col-md-4">
      <figure class="review">
        <div class="stars" role="img" aria-label="${r.rating} out of 5">
          ${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= r.rating ? "fa-solid" : "fa-regular"} fa-star"></i>`).join("")}
        </div>
        <blockquote><p>${r.text}</p></blockquote>
        <figcaption class="meta">${r.name} &middot; ${r.date}</figcaption>
      </figure>
    </div>`,
    )
    .join("");

  $("clearFilter").addEventListener("click", () => filter(null));

  document.addEventListener("click", async (e) => {
    const category = e.target.closest("[data-category]");
    if (category) {
      filter(category.dataset.category);
      $("featured").scrollIntoView();
      return;
    }

    const view = e.target.closest("[data-view]");
    if (!view) return;
    const p = findProduct(view.dataset.view);
    const result = await Swal.fire({
      title: p.name,
      html: `<p>${categoryName(p.category)} &middot; ${p.size}</p>
             <p><strong>${money(p.price)}</strong> &middot; ${p.inStock ? "In stock" : "Out of stock"}</p>
             <p class="small text-muted">Sample product. Ingredients and label information will be added once verified.</p>`,
      showCancelButton: true,
      showConfirmButton: p.inStock,
      confirmButtonText: "Add to cart",
      cancelButtonText: "Close",
      confirmButtonColor: "#153D2C",
    });
    if (result.isConfirmed) Cart.add(p.id);
  });

  $("newsletterForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("newsletterEmail");
    if (!input.value.trim() || !input.checkValidity()) {
      Swal.fire({
        icon: "error",
        title: "Check your email",
        text: "Enter a valid email address.",
        confirmButtonColor: "#153D2C",
      });
      return;
    }
    e.target.reset();
    Swal.fire({
      icon: "success",
      title: "Thank you",
      text: "Demo only: your email was not saved or sent.",
      confirmButtonColor: "#153D2C",
    });
  });
})();
