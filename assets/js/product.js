/* Product detail page: image gallery, quantity, basket and related products */
(async () => {
  const page = document.getElementById("productPage");
  if (!page) return;
  try {
    await HerboraApi.bootstrap();
  } catch (error) {
    page.textContent = error.message || "The product catalogue is temporarily unavailable. Please refresh and try again.";
    return;
  }
  const slug = new URLSearchParams(location.search).get("slug");
  const product = HERBORA.products.find((item) => item.slug === slug && item.status !== "archived");

  if (!product) {
    page.innerHTML = `
      <div class="empty">
        <i class="fa-solid fa-leaf"></i>
        <h1 class="h3">We could not find that product</h1>
        <p class="meta">It may have been moved or is no longer available.</p>
        <a class="btn btn-herb px-4" href="shop.html">Back to the shop</a>
      </div>`;
    return;
  }

  document.title = `${product.name} | ${HERBORA.config.name}`;

  const gallery = productGallery(product);
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const variantLimit = (variant) => !variant ? 0 : variant.stockQty == null ? (variant.isAvailable ? 20 : 0) : Math.max(0, Number(variant.stockQty) - (Number(variant.reservedQty) || 0));
  let selectedVariant = variants.find((variant) => variant.isAvailable && variantLimit(variant) > 0) || variants[0] || null;
  const variantPrice = (variant) => HerboraContracts.fromMinorUnits(variant?.priceMinor) ?? product.price;
  const hasAvailableVariant = variants.some((variant) => variant.isAvailable && variantLimit(variant) > 0);
  let activeImage = 0;
  let quantity = 1;

  const imageMarkup = (image, large = false) =>
    `<img src="${esc(image.src)}" alt="${esc(image.alt)}" loading="${large ? "eager" : "lazy"}" decoding="async" referrerpolicy="no-referrer">` +
    (image.illustrative ? '<span class="gallery-disclaimer">Illustrative preview</span>' : "");

  const related = HERBORA.products
    .filter((item) => item.status !== "archived" && item.category === product.category && item.id !== product.id)
    .slice(0, 4);

  let recent = [];
  try {
    const saved = await HerboraApi.read("herbora_recent", []);
    if (Array.isArray(saved)) recent = saved;
    await HerboraApi.write("herbora_recent", [product.id, ...recent.filter((id) => String(id) !== String(product.id))].slice(0, 5));
  } catch (error) {
    console.warn("Recently viewed products could not be saved.", error);
  }

  const recentlyViewed = recent
    .filter((id) => id !== product.id)
    .map(findProduct)
    .filter(Boolean)
    .slice(0, 4);

  const productRow = (title, items) => items.length
    ? `<section class="product-related-section">
        <div class="d-flex justify-content-between align-items-end gap-3 mb-3">
          <h2 class="h3 mb-0">${title}</h2>
          <a class="section-link" href="shop.html">Shop all <i class="fa-solid fa-arrow-right"></i></a>
        </div>
        <div class="row g-3 g-md-4">${items.map(productCard).join("")}</div>
      </section>`
    : "";

  page.innerHTML = `
    <nav aria-label="breadcrumb">
      <ol class="breadcrumb">
        <li class="breadcrumb-item"><a class="link-herb" href="shop.html">Shop</a></li>
        <li class="breadcrumb-item"><a class="link-herb" href="shop.html?category=${encodeURIComponent(product.category)}">${esc(categoryName(product.category))}</a></li>
        <li class="breadcrumb-item active" aria-current="page">${esc(product.name)}</li>
      </ol>
    </nav>

    <div class="row gy-4 gx-lg-5 product-detail-layout">
      <div class="col-lg-6">
        <div class="product-gallery">
          <button type="button" class="gallery-main" id="zoomImage" aria-label="Open large product image">
            <span id="mainView">${imageMarkup(gallery[0], true)}</span>
            <span class="gallery-zoom-icon"><i class="fa-solid fa-magnifying-glass-plus"></i> Zoom</span>
          </button>
          ${gallery.length > 1 ? `
            <div class="gallery-thumbnails" role="group" aria-label="Product image previews">
              ${gallery.map((image, index) => `
                <button type="button" class="thumb ${index === 0 ? "active" : ""}"
                  data-thumb="${index}" aria-label="${esc(image.label)}" aria-pressed="${index === 0}">
                  <img src="${esc(image.src)}" alt="" loading="lazy" decoding="async">
                </button>
              `).join("")}
            </div>
            <p class="gallery-help">Select a picture to preview it.</p>
          ` : ""}
          ${gallery.some((image) => image.illustrative) ? `
            <p class="photo-disclaimer">These are illustrative stock photographs, not confirmed photographs of the actual Herbora packaging. The business's product images will replace them.</p>
          ` : ""}
        </div>
      </div>

      <div class="col-lg-6">
        <div class="product-information">
          <p class="product-detail-category">${esc(categoryName(product.category))}</p>
          <h1 class="product-detail-title">${esc(product.name)}</h1>
          <div class="product-detail-rating" id="ratingSummary">
            <span class="meta">Customer reviews will appear here.</span>
            <a class="link-herb" href="#reviews">Read reviews</a>
          </div>
          ${variants.length > 1 ? '<div class="mb-3"><label class="form-label" for="productVariant">Choose pack size</label><select class="form-select" id="productVariant">' + variants.map((variant) => '<option value="' + esc(variant.id) + '" ' + (String(variant.id) === String(selectedVariant?.id) ? "selected" : "") + ' ' + (variant.isAvailable && variantLimit(variant) > 0 ? "" : "disabled") + '>' + esc(variant.sizeLabel) + " — " + money(variantPrice(variant)) + (variant.isAvailable ? "" : " — Out of stock") + '</option>').join("") + '</select></div>' : ""}
          <p class="product-detail-price" id="productPrice">${money(variantPrice(selectedVariant))}</p>
          <p class="product-detail-description" id="productDescription">${esc(product.description || "Product information will be added soon.")}</p>
          <div class="product-availability ${selectedVariant?.isAvailable ? "available" : "unavailable"}" id="productAvailability">
            <i class="fa-solid ${selectedVariant?.isAvailable ? "fa-circle-check" : "fa-circle-xmark"}" id="productAvailabilityIcon"></i>
            <span id="productAvailabilityText">${selectedVariant?.isAvailable ? "Available to order" : "Currently unavailable"}</span>
            <span id="productSizeLabel">${esc(selectedVariant?.sizeLabel || product.size)}</span>
          </div>

          ${hasAvailableVariant ? `
            <div class="product-buy-panel">
              <div class="quantity-control" aria-label="Choose quantity">
                <button type="button" data-step="-1" aria-label="Decrease quantity" disabled>−</button>
                <output id="quantity" aria-live="polite">1</output>
                <button type="button" data-step="1" aria-label="Increase quantity">+</button>
              </div>
              <button class="btn btn-herb btn-lg add-detail-cart" id="addToCart" type="button">
                <i class="fa-solid fa-bag-shopping me-2"></i> Add to basket
              </button>
              ${Wishlist.button(product.id)}
            </div>
            <p class="product-buy-hint"><i class="fa-solid fa-check"></i> You can review your basket before checkout.</p>
          ` : `
            <button class="btn btn-herb btn-lg" type="button" disabled>Currently unavailable</button>
          `}

          <div class="product-service-notes">
            <a href="info.html?p=delivery"><i class="fa-solid fa-truck"></i><span><strong>Delivery or store pickup</strong><small>See available delivery information</small></span><i class="fa-solid fa-chevron-right"></i></a>
            <a href="consultation.html"><i class="fa-regular fa-message"></i><span><strong>Need help choosing?</strong><small>Ask us about this product</small></span><i class="fa-solid fa-chevron-right"></i></a>
          </div>

          <div class="accordion product-accordion mt-4" id="productInfoAccordion">
            <div class="accordion-item">
              <h2 class="accordion-header"><button class="accordion-button" type="button" data-bs-toggle="collapse" data-bs-target="#productDescriptionPanel" aria-expanded="true">Product information</button></h2>
              <div id="productDescriptionPanel" class="accordion-collapse collapse show" data-bs-parent="#productInfoAccordion">
                <div class="accordion-body">
                  <p>${esc(product.description || "Product information will be added soon.")}</p>
                  <p class="mb-0"><strong>Pack size:</strong> <span id="productInfoSize">${esc(selectedVariant?.sizeLabel || product.size)}</span><br><strong>Category:</strong> ${esc(categoryName(product.category))}</p>
                </div>
              </div>
            </div>
            <div class="accordion-item">
              <h2 class="accordion-header"><button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#productLabelPanel">Ingredients and label information</button></h2>
              <div id="productLabelPanel" class="accordion-collapse collapse" data-bs-parent="#productInfoAccordion">
                <div class="accordion-body">Verified ingredients, usage directions, warnings and registration details will be supplied by the business before launch. No medical or treatment claims are made here.</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <section class="product-reviews-section" id="reviews" aria-live="polite"></section>
    ${productRow("More from this category", related)}
    ${productRow("Recently viewed", recentlyViewed)}
  `;

  const updateQuantity = () => {
    const output = document.getElementById("quantity");
    const max = variantLimit(selectedVariant);
    if (max > 0) quantity = Math.min(quantity, max);
    if (output) output.textContent = String(quantity);
    const decrease = page.querySelector('[data-step="-1"]');
    const increase = page.querySelector('[data-step="1"]');
    if (decrease) decrease.disabled = quantity <= 1;
    if (increase) increase.disabled = max < 1 || quantity >= max;
  };

  const updateVariantUI = () => {
    const available = Boolean(selectedVariant?.isAvailable && variantLimit(selectedVariant) > 0);
    const price = document.getElementById("productPrice");
    const size = document.getElementById("productSizeLabel");
    const infoSize = document.getElementById("productInfoSize");
    const availability = document.getElementById("productAvailability");
    const availabilityText = document.getElementById("productAvailabilityText");
    const availabilityIcon = document.getElementById("productAvailabilityIcon");
    const addButton = document.getElementById("addToCart");
    if (price) price.textContent = money(variantPrice(selectedVariant));
    if (size) size.textContent = selectedVariant?.sizeLabel || product.size;
    if (infoSize) infoSize.textContent = selectedVariant?.sizeLabel || product.size;
    if (availability) {
      availability.classList.toggle("available", available);
      availability.classList.toggle("unavailable", !available);
    }
    if (availabilityText) availabilityText.textContent = available ? "Available to order" : "Currently unavailable";
    if (availabilityIcon) availabilityIcon.className = "fa-solid " + (available ? "fa-circle-check" : "fa-circle-xmark");
    if (addButton) {
      addButton.disabled = !available;
      addButton.innerHTML = available ? '<i class="fa-solid fa-bag-shopping me-2"></i> Add to basket' : "Currently unavailable";
    }
    updateQuantity();
  };

  const showImage = (index) => {
    if (!gallery[index]) return;
    activeImage = index;
    document.getElementById("mainView").innerHTML = imageMarkup(gallery[index], true);
    page.querySelectorAll("[data-thumb]").forEach((button) => {
      const active = Number(button.dataset.thumb) === activeImage;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  };

  page.addEventListener("change", (event) => {
    if (event.target.id === "productVariant") {
      selectedVariant = variants.find((variant) => String(variant.id) === String(event.target.value)) || selectedVariant;
      quantity = 1;
      updateVariantUI();
    }
  });

  page.addEventListener("click", async (event) => {
    const thumb = event.target.closest("[data-thumb]");
    if (thumb) {
      showImage(Number(thumb.dataset.thumb));
      return;
    }

    const step = event.target.closest("[data-step]");
    if (step) {
      quantity = Math.min(variantLimit(selectedVariant), Math.max(1, quantity + Number(step.dataset.step)));
      updateQuantity();
      return;
    }

    const addButton = event.target.closest("#addToCart");
    if (addButton && selectedVariant) {
      addButton.disabled = true;
      const originalText = addButton.textContent;
      addButton.textContent = "Adding…";
      try {
        await Cart.add(product.id, quantity, selectedVariant.id);
      } catch (error) {
        Swal.fire({ icon: "error", title: "Could not add this item", text: error.message || "Please try again.", confirmButtonColor: "#153D2C" });
      } finally {
        addButton.disabled = false;
        addButton.textContent = originalText;
      }
    }

    if (event.target.closest("#zoomImage")) {
      const image = gallery[activeImage];
      const modal = document.getElementById("productImageModal");
      document.getElementById("productImageModalImage").src = image.src;
      document.getElementById("productImageModalImage").alt = image.alt;
      bootstrap.Modal.getOrCreateInstance(modal).show();
    }
  });

  document.body.insertAdjacentHTML("beforeend", `
    <div class="modal fade product-image-modal" id="productImageModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered modal-lg">
        <div class="modal-content">
          <div class="modal-header">
            <h2 class="modal-title h6">${esc(product.name)}</h2>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body"><img id="productImageModalImage" src="${esc(gallery[0].src)}" alt="${esc(gallery[0].alt)}"></div>
        </div>
      </div>
    </div>
  `);

  updateVariantUI();
})();