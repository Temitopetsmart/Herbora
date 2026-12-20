/* Shop: search, filter, sort and load more */
(async () => {
  const root = document.getElementById("shopGrid");
  if (!root) return;
  try { await HerboraApi.bootstrap(); }
  catch (error) { root.textContent = error.message || "The catalogue is temporarily unavailable. Please refresh and try again."; return; }
  const $ = (id) => document.getElementById(id);
  const PAGE = 8;
  let limit = PAGE;

  $("category").insertAdjacentHTML(
    "beforeend",
    HERBORA.categories
      .map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`)
      .join(""),
  );

  // Read filters from the address bar so results can be bookmarked
  const params = new URLSearchParams(location.search);
  $("search").value = params.get("q") || "";
  if (HERBORA.categories.some((c) => c.id === params.get("category")))
    $("category").value = params.get("category");

  const sorters = {
    low: (a, b) => a.price - b.price,
    high: (a, b) => b.price - a.price,
    name: (a, b) => a.name.localeCompare(b.name),
  };

  function render() {
    const q = $("search").value.trim().toLowerCase();
    const category = $("category").value;

    const list = HERBORA.products.filter(
      (p) =>
        p.status !== "archived" &&
        (!category || p.category === category) &&
        (!$("stockOnly").checked || p.inStock) &&
        `${p.name} ${categoryName(p.category)} ${p.description}`
          .toLowerCase()
          .includes(q),
    );

    if (sorters[$("sort").value]) list.sort(sorters[$("sort").value]);

    $("shopGrid").innerHTML = list.length
      ? list.slice(0, limit).map(productCard).join("")
      : `<div class="col-12 empty">
           <i class="fa-solid fa-magnifying-glass"></i>
           <p>No products match your search.</p>
           <button class="btn btn-herb px-4" id="resetFilters" type="button">Clear filters</button>
         </div>`;

    $("resultCount").textContent =
      `Showing ${Math.min(limit, list.length)} of ${list.length} products`;
    $("loadMore").classList.toggle("d-none", list.length <= limit);

    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (category) query.set("category", category);
    history.replaceState(
      null,
      "",
      query.toString() ? `?${query}` : location.pathname,
    );
  }

  const restart = () => {
    limit = PAGE;
    render();
  };

  $("filters").addEventListener("input", restart);
  $("filters").addEventListener("submit", (e) => e.preventDefault());
  $("loadMore").addEventListener("click", () => {
    limit += PAGE;
    render();
  });
  $("shopGrid").addEventListener("click", (e) => {
    if (!e.target.closest("#resetFilters")) return;
    $("filters").reset();
    $("search").value = "";
    $("category").value = "";
    restart();
  });

  render();
})();
