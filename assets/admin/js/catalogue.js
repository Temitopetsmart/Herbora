/* Herbora Phase 2: browser-preview catalogue management. Replace this storage layer with PHP/MySQL APIs before launch. */
(() => {
  "use strict";

  const PREVIEW_SESSION = "herbora_admin_preview_session";
  if (sessionStorage.getItem(PREVIEW_SESSION) !== "active") {
    location.replace("login.html");
    return;
  }

  const isProducts = document.body.classList.contains("admin-products-view");
  const isCategories = document.body.classList.contains("admin-categories-view");
  if (!isProducts && !isCategories) return;

  const PRODUCT_KEY = "herbora_products";
  const CATEGORY_KEY = "herbora_categories";
  const get = (id) => document.getElementById(id);
  const read = (key, fallback) => {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      const result = value == null ? fallback : value;
      if (key === "herbora_orders" && Array.isArray(result)) return result.map((order) => HerboraContracts.orderViewModel(order));
      if (key === "herbora_categories" && Array.isArray(result)) return result.map((category) => HerboraContracts.categoryViewModel(category));
      if (key === "herbora_products" && Array.isArray(result)) return result.map((product) => HerboraContracts.productViewModel(product, HERBORA.categories));
      return result;
    } catch {
      return fallback;
    }
  };
  const safeArray = (value) => Array.isArray(value) ? value : [];
  const write = (key, value) => {
    try {
      let persisted = value;
      if (key === "herbora_categories" && Array.isArray(value)) persisted = value.map((category) => HerboraContracts.normaliseCategoryDto(category));
      if (key === "herbora_products" && Array.isArray(value)) persisted = value.map((product) => HerboraContracts.normaliseProductDto(product));
      localStorage.setItem(key, JSON.stringify(persisted));
      return true;
    } catch {
      notify("Your browser could not save this change. Check available storage space.");
      return false;
    }
  };
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
  const money = (value) => new Intl.NumberFormat("en-NG", {
    style: "currency", currency: "NGN", maximumFractionDigits: 0
  }).format(Number(value) || 0);
  const slugify = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const safeImageUrl = (value) => {
    const url = String(value || "").trim();
    if (!url) return "";
    try {
      const parsed = new URL(url, location.href);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
      return parsed.href;
    } catch {
      return "";
    }
  };
  const notify = (message) => {
    const element = get("adminToast");
    if (!element) return;
    element.textContent = message;
    element.classList.add("is-visible");
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(() => element.classList.remove("is-visible"), 3000);
  };

  let categories = Array.isArray(HERBORA.categories) ? HERBORA.categories.map((item) => ({ ...item })) : [];
  let products = Array.isArray(HERBORA.products) ? HERBORA.products.map((item) => ({ ...item })) : [];

  const persistProducts = () => {
    if (!write(PRODUCT_KEY, products)) return false;
    products = products.map((product) => HerboraContracts.productViewModel(product, categories));
    HERBORA.products = products;
    return true;
  };
  const persistCategories = () => {
    if (!write(CATEGORY_KEY, categories)) return false;
    categories = categories.map((category) => HerboraContracts.categoryViewModel(category));
    HERBORA.categories = categories;
    return true;
  };

  const closeDialog = (id) => {
    const dialog = get(id);
    if (dialog?.open) dialog.close();
  };
  document.addEventListener("click", (event) => {
    const closeButton = event.target.closest("[data-close-dialog]");
    if (closeButton) closeDialog(closeButton.dataset.closeDialog);
  });

  setText("adminYear", String(new Date().getFullYear()));
  function setText(id, value) {
    const element = get(id);
    if (element) element.textContent = value;
  }

  /* ===== Products ===== */
  const productImage = (product) => {
    if (product.image) return product.image;
    if (typeof productGallery === "function") {
      const gallery = productGallery(product);
      if (gallery[0]?.src) return gallery[0].src;
    }
    return "";
  };

  const fillCategorySelects = () => {
    const options = categories.map((category) =>
      '<option value="' + escapeHtml(category.id) + '">' + escapeHtml(category.name) + '</option>'
    ).join("");
    const productCategory = get("productCategory");
    const categoryFilter = get("productCategoryFilter");
    if (productCategory) productCategory.innerHTML = '<option value="">Choose a category</option>' + options;
    if (categoryFilter) {
      const previous = categoryFilter.value;
      categoryFilter.innerHTML = '<option value="">All categories</option>' + options;
      if (categories.some((category) => category.id === previous)) categoryFilter.value = previous;
    }
  };

  const renderProducts = () => {
    fillCategorySelects();
    const total = products.length;
    const available = products.filter((product) => product.inStock).length;
    const unavailable = total - available;
    const featured = products.filter((product) => product.featured).length;
    setText("productTotal", total);
    setText("productAvailable", available);
    setText("productUnavailable", unavailable);
    setText("productFeatured", featured);
    setText("productTableCount", total + (total === 1 ? " item" : " items"));

    const query = (get("productSearch")?.value || "").trim().toLowerCase();
    const categoryFilter = get("productCategoryFilter")?.value || "";
    const stockFilter = get("productStockFilter")?.value || "";
    const sorter = get("productSort")?.value || "newest";

    let filtered = products.filter((product) => {
      const category = categories.find((item) => item.id === product.category);
      const searchText = [product.name, product.slug, category?.name, product.description]
        .join(" ").toLowerCase();
      return (!query || searchText.includes(query)) &&
        (!categoryFilter || product.category === categoryFilter) &&
        (!stockFilter || (stockFilter === "available" ? product.inStock : !product.inStock));
    });

    if (sorter === "name") filtered.sort((a, b) => a.name.localeCompare(b.name));
    if (sorter === "price-low") filtered.sort((a, b) => Number(a.price) - Number(b.price));
    if (sorter === "price-high") filtered.sort((a, b) => Number(b.price) - Number(a.price));
    if (sorter === "newest") filtered.sort((a, b) => Number(b.id) - Number(a.id));

    const target = get("productsTableBody");
    if (!target) return;
    target.innerHTML = filtered.length ? filtered.map((product) => {
      const category = categories.find((item) => item.id === product.category);
      const image = productImage(product);
      const variants = product.variants || [];
      const availableVariants = variants.filter((variant) => variant.isAvailable && (variant.stockQty == null || variant.stockQty - variant.reservedQty > 0));
      const primaryVariant = variants[0] || null;
      const stockQty = Number.isSafeInteger(primaryVariant?.stockQty) ? primaryVariant.stockQty : null;
      const reservedQty = variants.reduce((sum, variant) => sum + (Number(variant.reservedQty) || 0), 0);
      const sellableQty = stockQty === null ? null : Math.max(0, stockQty - (Number(primaryVariant?.reservedQty) || 0));
      const stockClass = availableVariants.length ? "catalogue-stock-available" : "catalogue-stock-unavailable";
      const stockLabel = variants.length > 1 ? availableVariants.length + " of " + variants.length + " pack sizes available" : stockQty === null ? (product.inStock ? "Available" : "Out of stock") : sellableQty + " available";
      const stockToggle = variants.length === 1 && stockQty === null ? '<button type="button" class="admin-icon-action" data-stock-product="' + escapeHtml(product.id) + '" aria-label="' + (product.inStock ? "Mark out of stock" : "Mark available") + '" title="' + (product.inStock ? "Mark out of stock" : "Mark available") + '"><i class="fa-solid ' + (product.inStock ? "fa-box" : "fa-box-open") + '"></i></button>' : "";
      return `
        <tr>
          <td>
            <div class="admin-product-cell">
              <span class="admin-product-thumb">${image ? '<img src="' + escapeHtml(image) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<i class="fa-solid fa-leaf" aria-hidden="true"></i>'}</span>
              <span><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.slug)}</small></span>
            </div>
          </td>
          <td>${escapeHtml(category?.name || "Unassigned")}</td>
          <td class="admin-product-price">${escapeHtml(money(product.price))}</td>
          <td>${escapeHtml(product.size || "—")}</td>
          <td><span class="catalogue-stock-badge ${stockClass}">${escapeHtml(stockLabel)}</span>${reservedQty ? '<small class="admin-order-subref">Reserved: ' + reservedQty + '</small>' : ""}</td>
          <td><button class="admin-feature-toggle ${product.featured ? "is-featured" : ""}" type="button" data-feature-product="${product.id}" aria-pressed="${Boolean(product.featured)}" aria-label="${product.featured ? "Remove featured status" : "Mark as featured"}"><i class="fa-${product.featured ? "solid" : "regular"} fa-star"></i></button></td>
          <td><div class="admin-row-actions">
            <button type="button" class="admin-icon-action" data-edit-product="${product.id}" aria-label="Edit ${escapeHtml(product.name)}" title="Edit"><i class="fa-solid fa-pen"></i></button>
            ${stockToggle}
            <button type="button" class="admin-icon-action is-danger" data-delete-product="${product.id}" aria-label="Delete ${escapeHtml(product.name)}" title="Delete"><i class="fa-regular fa-trash-can"></i></button>
          </div></td>
        </tr>`;
    }).join("") : '<tr><td colspan="7"><div class="admin-table-empty"><span><i class="fa-solid fa-box-open"></i></span><strong>No products found</strong><p>Try changing the search or filters, or add a new product.</p></div></td></tr>';
    setText("productResultsLabel", "Showing " + filtered.length + " of " + total + " products");
  };

  const variantRowMarkup = (variant = {}) => {
    const price = HerboraContracts.fromMinorUnits(variant.priceMinor) ?? variant.price ?? "";
    const stock = variant.stockQty == null ? "" : String(variant.stockQty);
    const threshold = variant.lowStockThreshold == null ? "" : String(variant.lowStockThreshold);
    const reserved = Number(variant.reservedQty) || 0;
    const available = variant.isAvailable !== false;
    return `<div class="row g-2 align-items-end border rounded p-3 mb-2" data-product-variant-row data-variant-id="${escapeHtml(variant.id || "")}" data-reserved-qty="${reserved}">
      <div class="col-12 col-md-3"><label class="form-label">Pack size</label><input class="form-control" data-variant-size maxlength="40" required value="${escapeHtml(variant.sizeLabel || variant.name || "")}" placeholder="e.g. 750 ml"></div>
      <div class="col-6 col-md-2"><label class="form-label">Price (₦)</label><input class="form-control" data-variant-price type="number" min="1" step="1" required value="${escapeHtml(price)}"></div>
      <div class="col-6 col-md-2"><label class="form-label">Stock quantity</label><input class="form-control" data-variant-stock type="number" min="0" step="1" value="${escapeHtml(stock)}" placeholder="Not set"></div>
      <div class="col-6 col-md-2"><label class="form-label">Low-stock threshold</label><input class="form-control" data-variant-threshold type="number" min="0" step="1" value="${escapeHtml(threshold)}" placeholder="Optional"></div>
      <div class="col-6 col-md-2"><label class="form-label">SKU (optional)</label><input class="form-control" data-variant-sku maxlength="80" value="${escapeHtml(variant.sku || "")}"></div>
      <div class="col-12 col-md-1 d-flex justify-content-end"><button type="button" class="btn btn-outline-danger btn-sm" data-remove-product-variant aria-label="Remove pack size"><i class="fa-solid fa-trash"></i></button></div>
      <div class="col-12"><label class="small"><input type="checkbox" data-variant-available ${available ? "checked" : ""} ${stock !== "" ? "disabled" : ""}> Available when stock quantity is not configured</label><small class="d-block text-muted">Reserved: ${reserved}</small></div>
    </div>`;
  };
  const renderAdditionalVariants = (variants = []) => {
    const container = get("additionalProductVariants");
    if (container) container.innerHTML = variants.map(variantRowMarkup).join("");
  };
  const collectAdditionalVariants = () => {
    const container = get("additionalProductVariants");
    if (!container) return [];
    return Array.from(container.querySelectorAll("[data-product-variant-row]")).map((row) => {
      const size = row.querySelector("[data-variant-size]").value.trim();
      const price = Number(row.querySelector("[data-variant-price]").value);
      const stockText = row.querySelector("[data-variant-stock]").value.trim();
      const thresholdText = row.querySelector("[data-variant-threshold]").value.trim();
      const stockQty = stockText === "" ? null : Number(stockText);
      const lowStockThreshold = thresholdText === "" ? null : Number(thresholdText);
      const reservedQty = Number(row.dataset.reservedQty) || 0;
      if (!size || size.length > 40 || !Number.isFinite(price) || price <= 0) throw new Error("Each additional variant needs a pack size and a valid price.");
      if (stockQty !== null && (!Number.isSafeInteger(stockQty) || stockQty < reservedQty)) throw new Error("Variant stock must be a whole number and cannot be lower than its reserved quantity.");
      if (lowStockThreshold !== null && (!Number.isSafeInteger(lowStockThreshold) || lowStockThreshold < 0)) throw new Error("Variant low-stock threshold must be a whole number of zero or more.");
      const available = stockQty === null ? Boolean(row.querySelector("[data-variant-available]").checked) : stockQty - reservedQty > 0;
      return {
        id: row.dataset.variantId || "var_" + crypto.randomUUID().replaceAll("-", ""),
        sku: row.querySelector("[data-variant-sku]").value.trim() || null,
        name: size,
        sizeLabel: size,
        priceMinor: HerboraContracts.toMinorUnits(Math.round(price)),
        stockQty,
        reservedQty,
        lowStockThreshold,
        isAvailable: available
      };
    });
  };
  get("addProductVariant")?.addEventListener("click", () => {
    const container = get("additionalProductVariants");
    if (container) container.insertAdjacentHTML("beforeend", variantRowMarkup({ isAvailable: true }));
  });
  get("additionalProductVariants")?.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-remove-product-variant]");
    if (remove) remove.closest("[data-product-variant-row]")?.remove();
  });
  get("additionalProductVariants")?.addEventListener("input", (event) => {
    if (!event.target.matches("[data-variant-stock]")) return;
    const row = event.target.closest("[data-product-variant-row]");
    const available = row?.querySelector("[data-variant-available]");
    if (!available) return;
    const hasQuantity = event.target.value.trim() !== "";
    available.disabled = hasQuantity;
    if (hasQuantity) available.checked = Number(event.target.value) > (Number(row.dataset.reservedQty) || 0);
  });

  const openProductDialog = (product = null) => {
    const form = get("productForm");
    if (!form) return;
    fillCategorySelects();
    form.reset();
    get("productId").value = product ? String(product.id) : "";
    get("productDialogTitle").textContent = product ? "Edit product" : "Add a product";
    get("productName").value = product?.name || "";
    get("productCategory").value = product?.category || "";
    const primaryVariant = product?.variants?.[0] || null;
    get("productPrice").value = product ? String(HerboraContracts.fromMinorUnits(primaryVariant?.priceMinor) ?? product.price) : "";
    get("productSize").value = primaryVariant?.sizeLabel || product?.size || "";
    get("productStockQty").value = primaryVariant?.stockQty == null ? "" : String(primaryVariant.stockQty);
    get("productLowStockThreshold").value = primaryVariant?.lowStockThreshold == null ? "" : String(primaryVariant.lowStockThreshold);
    get("productImage").value = product?.image || "";
    get("productDescription").value = product?.description || "";
    get("productInStock").checked = primaryVariant ? Boolean(primaryVariant.isAvailable) : true;
    get("productInStock").disabled = primaryVariant?.stockQty != null;
    renderAdditionalVariants(product?.variants?.slice(1) || []);
    get("productIsFeatured").checked = Boolean(product?.featured);
    get("productBest").checked = Boolean(product?.best);
    get("productDialog").showModal();
    get("productName").focus();
  };

  get("productStockQty")?.addEventListener("input", () => {
    const hasQuantity = get("productStockQty").value.trim() !== "";
    get("productInStock").disabled = hasQuantity;
    if (hasQuantity) get("productInStock").checked = Number(get("productStockQty").value) > 0;
  });

  const makeProduct = (formValues, current) => {
    const name = formValues.name.trim();
    const category = categories.find((item) => item.id === formValues.category);
    const price = Number(formValues.price);
    const size = formValues.size.trim();
    const stockText = String(formValues.stockQty ?? "").trim();
    const thresholdText = String(formValues.lowStockThreshold ?? "").trim();
    const stockQty = stockText === "" ? null : Number(stockText);
    const lowStockThreshold = thresholdText === "" ? null : Number(thresholdText);
    if (!name || !category || !Number.isFinite(price) || price <= 0 || !size) {
      throw new Error("Enter a product name, category, valid price and pack size.");
    }
    if (stockQty !== null && (!Number.isSafeInteger(stockQty) || stockQty < 0)) throw new Error("Stock quantity must be a whole number of zero or more.");
    if (lowStockThreshold !== null && (!Number.isSafeInteger(lowStockThreshold) || lowStockThreshold < 0)) throw new Error("Low-stock threshold must be a whole number of zero or more.");
    const image = safeImageUrl(formValues.image);
    if (formValues.image.trim() && !image) throw new Error("Use a valid HTTP or HTTPS image URL.");
    let slug = slugify(name);
    if (!slug) throw new Error("Enter a product name that can form a valid product link.");
    const slugUsed = (candidate) => products.some((product) =>
      product.id !== current?.id && product.slug === candidate
    );
    if (slugUsed(slug)) slug += "-" + (current?.id || (Math.max(0, ...products.map((p) => Number(p.id) || 0)) + 1));
    const id = String(current?.id || (Math.max(0, ...products.map((product) => Number(product.id) || 0)) + 1));
    const currentVariant = current?.variants?.[0] || {};
    const reservedQty = Number.isSafeInteger(currentVariant.reservedQty) ? currentVariant.reservedQty : 0;
    if (stockQty !== null && stockQty < reservedQty) throw new Error("Stock quantity cannot be lower than units already reserved.");
    const available = stockQty === null ? Boolean(formValues.inStock) : stockQty - reservedQty > 0;
    const additionalVariants = Array.isArray(formValues.additionalVariants) ? formValues.additionalVariants : [];
    const sizeKeys = [size, ...additionalVariants.map((variant) => variant.sizeLabel)].map((value) => value.trim().toLowerCase());
    if (new Set(sizeKeys).size !== sizeKeys.length) throw new Error("Each product pack size must be unique.");
    const primaryVariant = {
      id: currentVariant.id || "var_" + String(id) + "_default",
      sku: currentVariant.sku || null,
      name: size,
      sizeLabel: size,
      priceMinor: HerboraContracts.toMinorUnits(Math.round(price)),
      stockQty,
      reservedQty,
      lowStockThreshold,
      isAvailable: available
    };
    return {
      ...(current || {}),
      id,
      slug,
      name,
      category: category.id,
      categoryId: category.id,
      price: Math.round(price),
      size,
      variants: [primaryVariant, ...additionalVariants],
      description: formValues.description.trim(),
      image,
      inStock: available,
      featured: Boolean(formValues.featured),
      best: Boolean(formValues.best),
      tone: current?.tone || "#355b40",
      createdAt: current?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  };

  get("addProduct")?.addEventListener("click", () => {
    if (!categories.length) {
      notify("Create a category before adding products.");
      return;
    }
    openProductDialog();
  });

  get("productForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const id = get("productId").value;
    const current = id ? products.find((product) => String(product.id) === id) : null;
    try {
      const product = makeProduct({
        name: get("productName").value,
        category: get("productCategory").value,
        price: get("productPrice").value,
        size: get("productSize").value,
        stockQty: get("productStockQty").value,
        lowStockThreshold: get("productLowStockThreshold").value,
        additionalVariants: collectAdditionalVariants(),
        image: get("productImage").value,
        description: get("productDescription").value,
        inStock: get("productInStock").checked,
        featured: get("productIsFeatured").checked,
        best: get("productBest").checked
      }, current);
      products = current
        ? products.map((item) => item.id === current.id ? product : item)
        : [...products, product];
      if (!persistProducts()) return;
      closeDialog("productDialog");
      renderProducts();
      notify(current ? "Product details updated." : "Product added to the catalogue.");
    } catch (error) {
      notify(error.message || "Please check the product details.");
    }
  });

  const findOrderReference = (id) => safeArray(read("herbora_orders", [])).some((order) =>
    safeArray(order.items).some((item) => String(item.productId ?? item.id) === String(id))
  );
  const hasReviewRecords = (id) => safeArray(read("herbora_reviews", [])).some((review) =>
    String(review.productId) === String(id)
  );

  get("productsTableBody")?.addEventListener("click", (event) => {
    const edit = event.target.closest("[data-edit-product]");
    const stock = event.target.closest("[data-stock-product]");
    const feature = event.target.closest("[data-feature-product]");
    const remove = event.target.closest("[data-delete-product]");
    if (edit) {
      const product = products.find((item) => String(item.id) === String(edit.dataset.editProduct));
      if (product) openProductDialog(product);
      return;
    }
    if (stock || feature) {
      const id = String((stock || feature).dataset.stockProduct || (feature || stock).dataset.featureProduct);
      products = products.map((product) => {
        if (String(product.id) !== id) return product;
        if (!stock) return { ...product, featured: !product.featured };
        const available = !product.inStock;
        const variants = [...(product.variants || [])];
        if (variants[0]) variants[0] = { ...variants[0], stockQty: available ? null : 0, reservedQty: 0, isAvailable: available };
        return { ...product, variants, inStock: available };
      });
      if (persistProducts()) {
        renderProducts();
        notify(stock ? "Product availability updated." : "Featured status updated.");
      }
      return;
    }
    if (remove) {
      const id = String(remove.dataset.deleteProduct);
      const product = products.find((item) => String(item.id) === id);
      if (!product) return;
      if (findOrderReference(id) || hasReviewRecords(id)) {
        notify("This product has order or review history. Mark it out of stock instead to preserve those records.");
        return;
      }
      const accepted = window.confirm('Delete "' + product.name + '" from the catalogue?');
      if (!accepted) return;
      products = products.filter((item) => String(item.id) !== id);
      if (persistProducts()) {
        renderProducts();
        notify("Product removed from the catalogue.");
      }
    }
  });

  ["productSearch", "productCategoryFilter", "productStockFilter", "productSort"].forEach((id) => {
    get(id)?.addEventListener(id === "productSearch" ? "input" : "change", renderProducts);
  });

  /* ===== Categories ===== */
  const iconClass = (category) => String(category.icon || "fa-seedling").replace(/[^a-z0-9-]/gi, "");
  const categoryPhoto = (category) => {
    if (category.image) return category.image;
    if (typeof categoryPhotos !== "undefined" && categoryPhotos[category.id]) return categoryPhotos[category.id];
    return typeof categoryPhotos !== "undefined" ? categoryPhotos.blends : "";
  };
  const renderCategories = () => {
    const totalProducts = products.length;
    const assigned = products.filter((product) => categories.some((category) => category.id === product.category)).length;
    setText("categoryTotal", categories.length);
    setText("categoryAssigned", assigned);
    setText("categoryEmpty", categories.filter((category) => !products.some((product) => product.category === category.id)).length);
    setText("categoryTableCount", categories.length + (categories.length === 1 ? " category" : " categories"));
    const target = get("categoryGrid");
    if (!target) return;
    target.innerHTML = categories.length ? categories.map((category) => {
      const count = products.filter((product) => product.category === category.id).length;
      const photo = categoryPhoto(category);
      return `
        <article class="admin-category-card">
          <div class="admin-category-cover" ${photo ? 'style="background-image:url(&quot;' + escapeHtml(photo) + '&quot;)"' : ""}>
            <span class="admin-category-cover-icon"><i class="fa-solid ${iconClass(category)}" aria-hidden="true"></i></span>
            <span class="admin-category-product-count">${count} ${count === 1 ? "product" : "products"}</span>
          </div>
          <div class="admin-category-card-body">
            <div><h3>${escapeHtml(category.name)}</h3><small>Category ID · ${escapeHtml(category.id)}</small></div>
            <div class="admin-category-card-actions">
              <button class="admin-icon-action" type="button" data-edit-category="${escapeHtml(category.id)}" aria-label="Edit ${escapeHtml(category.name)}" title="Edit"><i class="fa-solid fa-pen"></i></button>
              <button class="admin-icon-action is-danger" type="button" data-delete-category="${escapeHtml(category.id)}" aria-label="Delete ${escapeHtml(category.name)}" title="Delete"><i class="fa-regular fa-trash-can"></i></button>
            </div>
          </div>
        </article>`;
    }).join("") : '<div class="admin-table-empty"><span><i class="fa-solid fa-layer-group"></i></span><strong>No categories yet</strong><p>Add a category to begin organising the catalogue.</p></div>';
  };

  const openCategoryDialog = (category = null) => {
    const form = get("categoryForm");
    if (!form) return;
    form.reset();
    get("categoryId").value = category?.id || "";
    get("categoryDialogTitle").textContent = category ? "Edit category" : "Add a category";
    get("categoryName").value = category?.name || "";
    get("categoryIcon").value = category?.icon || "fa-seedling";
    get("categoryImage").value = category?.image || "";
    get("categoryDialog").showModal();
    get("categoryName").focus();
  };

  get("addCategory")?.addEventListener("click", () => openCategoryDialog());
  get("categoryForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const id = get("categoryId").value;
    const current = id ? categories.find((category) => category.id === id) : null;
    const name = get("categoryName").value.trim();
    const icon = get("categoryIcon").value;
    const rawImage = get("categoryImage").value.trim();
    const image = safeImageUrl(rawImage);
    if (!name) return notify("Enter a category name.");
    if (rawImage && !image) return notify("Use a valid HTTP or HTTPS image URL.");
    if (categories.some((category) => category.id !== id && category.name.toLowerCase() === name.toLowerCase())) {
      return notify("A category with that name already exists.");
    }
    let categoryId = current?.id || slugify(name);
    if (!categoryId) return notify("Enter a category name that can form a valid ID.");
    if (!current && categories.some((category) => category.id === categoryId)) {
      categoryId += "-" + (categories.length + 1);
    }
    const updated = { ...(current || {}), id: categoryId, name, icon, image, updatedAt: new Date().toISOString() };
    categories = current
      ? categories.map((category) => category.id === current.id ? updated : category)
      : [...categories, updated];
    if (persistCategories()) {
      closeDialog("categoryDialog");
      renderCategories();
      notify(current ? "Category updated." : "Category added.");
    }
  });

  get("categoryGrid")?.addEventListener("click", (event) => {
    const edit = event.target.closest("[data-edit-category]");
    const remove = event.target.closest("[data-delete-category]");
    if (edit) {
      const category = categories.find((item) => item.id === edit.dataset.editCategory);
      if (category) openCategoryDialog(category);
      return;
    }
    if (remove) {
      const id = remove.dataset.deleteCategory;
      const category = categories.find((item) => item.id === id);
      if (!category) return;
      const inUse = products.filter((product) => product.category === id).length;
      if (inUse) {
        notify("This category has " + inUse + " assigned product(s). Reassign them before deleting it.");
        return;
      }
      if (!window.confirm('Delete the "' + category.name + '" category?')) return;
      categories = categories.filter((item) => item.id !== id);
      if (persistCategories()) {
        renderCategories();
        notify("Category deleted.");
      }
    }
  });

  if (isProducts) renderProducts();
  if (isCategories) renderCategories();
})();
