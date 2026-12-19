/* Shared navigation, footer and basket drawer */
(() => {
  const config = HERBORA.config;
  const escapeHtml = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));

  const links = [
    ["Shop", "shop.html"],
    ["Categories", "index.html#categories"],
    ["About", "info.html?p=about"],
    ["Consultation", "consultation.html"],
    ["Track order", "track.html"],
  ];

  const navLinks = links.map(([label, href]) =>
    '<li class="nav-item"><a class="nav-link" href="' + href + '">' + label + '</a></li>'
  ).join("");

  document.getElementById("site-header").outerHTML =
    '<a class="skip-link" href="#main">Skip to content</a>' +
    '<div class="announce">' + escapeHtml(String(config.name).toUpperCase()) + ' PREVIEW <span>·</span> Product photography is illustrative</div>' +
    '<nav class="navbar navbar-expand-lg site-nav sticky-top" aria-label="Main navigation">' +
      '<div class="container">' +
        '<a class="brand" href="index.html" aria-label="' + escapeHtml(config.name) + ' home">' +
          '<span class="brand-mark"><i class="fa-solid fa-leaf"></i></span>' +
          '<span class="brand-name">' + escapeHtml(config.name) + '<small>HERBAL WELLNESS</small></span>' +
        '</a>' +
        '<div class="nav-actions d-flex align-items-center order-lg-3">' +
          '<a class="icon-btn" href="wishlist.html" aria-label="My wishlist" title="Wishlist"><i class="fa-regular fa-heart"></i></a>' +
          '<a class="icon-btn" href="account.html" aria-label="My account" title="My account"><i class="' +
            (Auth.user() ? "fa-solid" : "fa-regular") + ' fa-user"></i></a>' +
          '<button class="icon-btn basket-trigger" type="button" data-bs-toggle="offcanvas" data-bs-target="#cartDrawer" aria-label="Open basket" title="Basket">' +
            '<i class="fa-solid fa-bag-shopping"></i><span class="cart-count" id="cartCount">0</span>' +
          '</button>' +
          '<button class="navbar-toggler nav-toggle" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-controls="mainNav" aria-expanded="false" aria-label="Toggle navigation">' +
            '<span class="navbar-toggler-icon"></span>' +
          '</button>' +
        '</div>' +
        '<div class="collapse navbar-collapse" id="mainNav">' +
          '<ul class="navbar-nav align-items-lg-center">' + navLinks + '</ul>' +
          '<form class="nav-search ms-lg-auto" action="shop.html" method="get" role="search">' +
            '<label class="visually-hidden" for="navSearch">Search products</label>' +
            '<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>' +
            '<input type="search" id="navSearch" name="q" placeholder="Search products" autocomplete="off">' +
          '</form>' +
        '</div>' +
      '</div>' +
    '</nav>';

  const footerColumn = (title, pages) =>
    '<div class="col-6 col-lg-3"><h3>' + title + '</h3><ul>' +
      pages.map(([label, href]) => '<li><a href="' + href + '">' + label + '</a></li>').join("") +
    '</ul></div>';

  document.getElementById("site-footer").outerHTML =
    '<footer class="site-footer">' +
      '<div class="container">' +
        '<div class="row g-4 footer-main">' +
          '<div class="col-lg-5">' +
            '<a class="brand footer-brand" href="index.html">' +
              '<span class="brand-mark"><i class="fa-solid fa-leaf"></i></span>' +
              '<span class="brand-name">' + escapeHtml(config.name) + '<small>HERBAL WELLNESS</small></span>' +
            '</a>' +
            '<p class="footer-intro">Explore the Herbora product collection and discover a simpler way to shop online.</p>' +
          '</div>' +
          footerColumn("Explore", [["Shop all", "shop.html"], ["Categories", "index.html#categories"], ["Consultation", "consultation.html"], ["Track an order", "track.html"]]) +
          footerColumn("Customer care", [["Contact", "info.html?p=contact"], ["FAQs", "info.html?p=faq"], ["Delivery", "info.html?p=delivery"]]) +
          footerColumn("Information", [["About Herbora", "info.html?p=about"], ["Privacy", "info.html?p=privacy"], ["Terms", "info.html?p=terms"]]) +
        '</div>' +
        '<div class="footer-bottom">' +
          '<span>© ' + new Date().getFullYear() + ' ' + escapeHtml(config.name) + '. Website preview.</span>' +
          '<span>Sample products, images and payment flow are for demonstration.</span>' +
          '<button class="foot-link" id="resetDemo" type="button">Reset demo data</button>' +
        '</div>' +
      '</div>' +
    '</footer>';

  document.body.insertAdjacentHTML("beforeend",
    '<div class="offcanvas offcanvas-end" tabindex="-1" id="cartDrawer" aria-labelledby="cartTitle">' +
      '<div class="offcanvas-header"><h2 class="h4 mb-0" id="cartTitle">Your basket</h2>' +
        '<button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button></div>' +
      '<div class="offcanvas-body" id="cartBody"></div>' +
    '</div>'
  );

  const main = document.querySelector("main");
  if (main) {
    main.id = main.id || "main";
    main.tabIndex = -1;
    const skipLink = document.querySelector(".skip-link");
    if (skipLink) skipLink.setAttribute("href", "#" + main.id);
  }

  document.addEventListener("click", async (event) => {
    if (!event.target.closest("#resetDemo")) return;
    const answer = await Swal.fire({
      icon: "warning",
      title: "Reset demo data?",
      text: "This removes accounts, baskets, orders and bookings stored in this browser.",
      showCancelButton: true,
      confirmButtonText: "Reset",
      confirmButtonColor: "#203b2d",
    });
    if (!answer.isConfirmed) return;
    Auth.logout();
    Object.keys(localStorage)
      .filter((key) => key.startsWith("herbora_"))
      .forEach((key) => localStorage.removeItem(key));
    location.href = "index.html";
  });

  document.addEventListener("click", (event) => {
    const soon = event.target.closest("[data-soon]");
    if (soon) {
      Swal.fire({
        icon: "info",
        title: soon.dataset.soon,
        text: "This comes in a later stage of the demo.",
        confirmButtonColor: "#203b2d",
      });
    }

    const menu = document.getElementById("mainNav");
    if (menu && event.target.closest("#mainNav .nav-link") && menu.classList.contains("show")) {
      bootstrap.Collapse.getOrCreateInstance(menu).hide();
    }
  });
})();
