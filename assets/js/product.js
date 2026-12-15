/* Product details, related and recently viewed */
(() => {
  const page = document.getElementById("productPage");
  const slug = new URLSearchParams(location.search).get("slug");
  const product = HERBORA.products.find((p) => p.slug === slug);

  if (!product) {
    page.innerHTML = `
      <div class="empty">
        <i class="fa-solid fa-leaf"></i>
        <h1 class="h3">Product not found</h1>
        <a class="btn btn-herb px-4" href="shop.html">Back to the shop</a>
      </div>`;
    return;
  }

  document.title = `${product.name} | ${HERBORA.config.name}`;

  // Real photos: add gallery: ["assets/images/a.jpg", "assets/images/b.jpg"] to the product
  const views = product.gallery?.length
    ? product.gallery.map((src) => `<img src="${src}" alt="${product.name}">`)
    : [
        productArt(product),
        productArt(product).replace(
          'viewBox="0 0 320 400"',
          'viewBox="90 170 140 175"',
        ),
      ];

  const reviews = HERBORA.productReviews[product.id] || [];
  const average =
    reviews.reduce((sum, r) => sum + r.rating, 0) / (reviews.length || 1);

  // Recently viewed (stored in this browser only)
  const KEY = "herbora_recent";
  let recent = [];
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) recent = saved;
    localStorage.setItem(
      KEY,
      JSON.stringify(
        [product.id, ...recent.filter((id) => id !== product.id)].slice(0, 5),
      ),
    );
  } catch {
    /* storage unavailable */
  }

  const row = (title, list) =>
    list.length
      ? `<section class="pt-5">
         <h2 class="h3 mb-4">${title}</h2>
         <div class="row g-3 g-md-4">${list.map(productCard).join("")}</div>
       </section>`
      : "";

  const related = HERBORA.products
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 4);
  const viewed = recent
    .filter((id) => id !== product.id)
    .map(findProduct)
    .filter(Boolean)
    .slice(0, 4);

  page.innerHTML = `
    <nav aria-label="breadcrumb">
      <ol class="breadcrumb">
        <li class="breadcrumb-item"><a class="link-herb" href="shop.html">Shop</a></li>
        <li class="breadcrumb-item"><a class="link-herb" href="shop.html?category=${product.category}">${categoryName(product.category)}</a></li>
        <li class="breadcrumb-item active" aria-current="page">${product.name}</li>
      </ol>
    </nav>

    <div class="row gy-4 gx-lg-5">
      <div class="col-lg-5">
        <div class="gallery-main" id="mainView">${views[0]}</div>
        <div class="d-flex gap-2 mt-2">
          ${views.map((v, i) => `<button class="thumb ${i ? "" : "active"}" data-thumb="${i}" aria-label="Show image ${i + 1}">${v}</button>`).join("")}
        </div>
      </div>

      <div class="col-lg-7">
        <h1 class="h2">${product.name}</h1>
        <p id="ratingSummary">${
          reviews.length
            ? `${starRating(average)} <a class="link-herb" href="#reviews">${average.toFixed(1)} (${reviews.length} sample ${reviews.length === 1 ? "review" : "reviews"})</a>`
            : `<span class="meta">No reviews yet</span>`
        }</p>
        <p class="price fs-3">${money(product.price)} ${Wishlist.button(product.id)}</p>

            <p id="ratingSummary">${product.description}</p>
        <p class="meta">${product.size} &middot; ${product.inStock ? "In stock" : "Out of stock"}</p>

        ${
          product.inStock
            ? `
          <div class="d-flex flex-wrap gap-3 align-items-center my-4">
            <div class="qty">
              <button type="button" data-step="-1" aria-label="Decrease quantity">&minus;</button>
              <span id="quantity" aria-live="polite">1</span>
              <button type="button" data-step="1" aria-label="Increase quantity">+</button>
            </div>
            <button class="btn btn-herb btn-lg" id="addToCart">Add to cart</button>
          </div>`
            : `<button class="btn btn-herb btn-lg my-3" disabled>Unavailable</button>`
        }

        <dl class="details">
          <dt>Category</dt><dd>${categoryName(product.category)}</dd>
          <dt>Pack size</dt><dd>${product.size}</dd>
          <dt>Ingredients</dt><dd>To be added once verified by the business.</dd>
          <dt>Label and registration</dt><dd>Approved label details to be supplied.</dd>
        </dl>
      </div>
    </div>

    <section class="pt-5" id="reviews">
      <h2 class="h3 mb-3">Customer reviews</h2>
      ${
        reviews.length
          ? `<p class="meta">Sample reviews. These are not real customers.</p>
           <div class="row g-3">${reviews
             .map(
               (r) => `
             <div class="col-md-6">
               <figure class="review bordered">
                 ${starRating(r.rating)}
                 <p class="mt-2">${r.text}</p>
                 <figcaption class="meta">${r.name} &middot; ${r.date}</figcaption>
               </figure>
             </div>`,
             )
             .join("")}</div>`
          : `<p class="meta">No reviews for this product yet.</p>`
      }
    </section>

    ${row("More in this category", related)}
    ${row("Recently viewed", viewed)}`;

  let quantity = 1;
  page.addEventListener("click", (e) => {
    const thumb = e.target.closest("[data-thumb]");
    if (thumb) {
      document.getElementById("mainView").innerHTML =
        views[thumb.dataset.thumb];
      page
        .querySelectorAll(".thumb")
        .forEach((t) => t.classList.toggle("active", t === thumb));
    }

    const step = e.target.closest("[data-step]");
    if (step) {
      quantity = Math.min(
        20,
        Math.max(1, quantity + Number(step.dataset.step)),
      );
      document.getElementById("quantity").textContent = quantity;
    }

    if (e.target.closest("#addToCart")) Cart.add(product.id, quantity);
  });
})();
