/* Homepage only */
(() => {
  const $ = (id) => document.getElementById(id);
  const show = (el, list) => {
    el.innerHTML = list.map(productCard).join("");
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

  document.addEventListener("click", (e) => {
    const category = e.target.closest("[data-category]");
    if (!category) return;
    filter(category.dataset.category);
    $("featured").scrollIntoView();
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
