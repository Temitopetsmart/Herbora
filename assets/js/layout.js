/* Shared header, footer and cart drawer. Every page reuses this file. */
(() => {
  const { config } = HERBORA;
  const links = [
    ["Shop", "shop.html"],
    ["Categories", "index.html#categories"],
    ["About", "info.html?p=about"],
    ["Consultation", "consultation.html"],
  ];

  document.getElementById("site-header").outerHTML = `
    <div class="announce">${config.announcement}</div>
    <nav class="navbar navbar-expand-lg site-nav sticky-top">
      <div class="container">
        <a class="brand" href="index.html"><i class="fa-solid fa-leaf"></i> ${config.name}</a>
        <div class="d-flex order-lg-3">
          <a class="icon-btn d-flex align-items-center justify-content-center" href="wishlist.html" aria-label="My wishlist"><i class="fa-regular fa-heart"></i></a>
            <i class="fa-solid fa-bag-shopping"></i><span class="cart-count" id="cartCount">0</span>
          </button>
          <button class="icon-btn d-lg-none" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-controls="mainNav" aria-expanded="false" aria-label="Menu">
            <i class="fa-solid fa-bars"></i>
          </button>
        </div>
        <div class="collapse navbar-collapse justify-content-center" id="mainNav">
          <ul class="navbar-nav gap-lg-4">
            ${links.map(([text, href]) => `<li class="nav-item"><a class="nav-link" href="${href}">${text}</a></li>`).join("")}
          </ul>
        </div>
      </div>
    </nav>`;

  const column = (title, pages) => `
    <div class="col-6 col-lg-3">
      <h3>${title}</h3>
      <ul>${pages.map(([text, p]) => `<li><a href="info.html?p=${p}">${text}</a></li>`).join("")}</ul>
    </div>`;

  document.getElementById("site-footer").outerHTML = `
    <footer class="site-footer">
      <div class="container">
        <div class="row g-4">
          <div class="col-lg-6">
            <a class="brand" href="index.html">${config.name}</a>
            <p class="mt-2">Branded herbal products for customers across Nigeria.<br>${config.address}</p>
          </div>
          ${column("Help", [
            ["Contact", "contact"],
            ["FAQ", "faq"],
            ["Delivery and returns", "delivery"],
          ])}
          ${column("Company", [
            ["About the business", "about"],
            ["Privacy policy", "privacy"],
            ["Terms and conditions", "terms"],
          ])}        </div>
        <p class="legal">Demonstration website. Products are fictional samples and make no medical claims. &copy; ${new Date().getFullYear()} ${config.name}</p>
      </div>
    </footer>`;

  document.body.insertAdjacentHTML(
    "beforeend",
    `
    <div class="offcanvas offcanvas-end" tabindex="-1" id="cartDrawer" aria-labelledby="cartTitle">
      <div class="offcanvas-header">
        <h2 class="h4 mb-0" id="cartTitle">Your basket</h2>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
      </div>
      <div class="offcanvas-body" id="cartBody"></div>
    </div>`,
  );

  // Pages not built yet say so instead of doing nothing
  document.addEventListener("click", (e) => {
    const soon = e.target.closest("[data-soon]");
    if (soon) {
      Swal.fire({
        icon: "info",
        title: soon.dataset.soon,
        text: "This comes in a later stage of the demo.",
        confirmButtonColor: "#153D2C",
      });
    }
    // Close the mobile menu after choosing a link
    const menu = document.getElementById("mainNav");
    if (
      e.target.closest("#mainNav .nav-link") &&
      menu.classList.contains("show")
    ) {
      bootstrap.Collapse.getOrCreateInstance(menu).hide();
    }
  });
})();
