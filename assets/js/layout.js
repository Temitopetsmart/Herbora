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
    <a class="skip-link" href="#main">Skip to content</a>
    <div class="announce">${config.announcement}</div>
    <nav class="navbar navbar-expand-lg site-nav sticky-top">
      <div class="container">
        <a class="brand" href="index.html"><i class="fa-solid fa-leaf"></i> ${config.name}</a>
        <div class="d-flex order-lg-3">
          <a class="icon-btn d-flex align-items-center justify-content-center" href="wishlist.html" aria-label="My wishlist"><i class="fa-regular fa-heart"></i></a>
          <a class="icon-btn d-flex align-items-center justify-content-center" href="account.html" aria-label="My account"><i class="${Auth.user() ? "fa-solid" : "fa-regular"} fa-user"></i></a>
          <button class="icon-btn" data-bs-toggle="offcanvas" data-bs-target="#cartDrawer" aria-label="Open cart">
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
          ])}
        </div>
        <p class="legal">Demonstration website. Products are fictional samples and make no medical claims. &copy; ${new Date().getFullYear()} ${config.name} &middot; <button class="foot-link" id="resetDemo">Reset demo data</button></p>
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

  // Skip link: point it at the page's own main element, whatever its id is
  const main = document.querySelector("main");
  if (main) {
    main.id = main.id || "main";
    main.tabIndex = -1;
    document.querySelector(".skip-link").setAttribute("href", `#${main.id}`);
  }

  // For presentations: clears every Herbora record kept in this browser
  document.addEventListener("click", async (e) => {
    if (!e.target.closest("#resetDemo")) return;
    const answer = await Swal.fire({
      icon: "warning",
      title: "Reset demo data?",
      text: "This removes accounts, baskets, orders and bookings stored in this browser.",
      showCancelButton: true,
      confirmButtonText: "Reset",
      confirmButtonColor: "#153D2C",
    });
    if (!answer.isConfirmed) return;
    Object.keys(localStorage)
      .filter((k) => k.startsWith("herbora_"))
      .forEach((k) => localStorage.removeItem(k));
    location.href = "index.html";
  });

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
