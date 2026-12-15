/* Product reviews: verified purchase, moderation status, reporting */
(() => {
  const section = document.getElementById("reviews");
  const product = HERBORA.products.find(
    (p) => p.slug === new URLSearchParams(location.search).get("slug"),
  );
  if (!section || !product) return;

  const KEY = "herbora_reviews";
  const user = Auth.user();
  const samples = (HERBORA.productReviews[product.id] || []).map((r, i) => ({
    ...r,
    id: `sample-${product.id}-${i}`,
    sample: true,
    status: "published",
  }));
  const saved = () => Store.read(KEY, []);
  const delivered = () =>
    user &&
    Orders.forUser(user.id).some(
      (o) =>
        o.status === "Delivered" && o.items.some((i) => i.id === product.id),
    );

  const card = (r) => `
    <div class="col-md-6">
      <figure class="review bordered">
        ${starRating(r.rating)}
        <p class="mt-2">${esc(r.text)}</p>
        <figcaption class="meta">${esc(r.name)} &middot; ${r.date}
          &middot; ${r.sample ? "Sample review" : "Verified purchase (demo)"}</figcaption>
        ${
          r.status === "pending"
            ? `<p class="meta mb-0 mt-2">Awaiting approval. <button class="btn btn-sm btn-link link-herb p-0" data-approve="${r.id}">Demo: approve</button></p>`
            : `<button class="btn btn-sm btn-link link-herb p-0 mt-2" data-report="${r.id}">Report review</button>`
        }
      </figure>
    </div>`;

  function render() {
    const mine = saved().filter((r) => r.productId === product.id);
    const published = [
      ...samples,
      ...mine.filter((r) => r.status === "published"),
    ];
    const visible = [
      ...published,
      ...mine.filter((r) => r.status === "pending" && r.userId === user?.id),
    ];
    const average =
      published.reduce((sum, r) => sum + r.rating, 0) / (published.length || 1);

    document.getElementById("ratingSummary").innerHTML = published.length
      ? `${starRating(average)} <a class="link-herb" href="#reviews">${average.toFixed(1)} (${published.length} ${published.length === 1 ? "review" : "reviews"}, demo)</a>`
      : `<span class="meta">No reviews yet</span>`;

    let form = `<p class="meta">You can review this product after your order of it is delivered.</p>`;
    if (!user)
      form = `<p class="meta"><a class="link-herb" href="auth.html?next=${encodeURIComponent(`product.html?slug=${product.slug}`)}">Log in</a> to review a product you have bought.</p>`;
    else if (mine.some((r) => r.userId === user.id))
      form = `<p class="meta">You have already reviewed this product.</p>`;
    else if (delivered())
      form = `
      <form id="reviewForm" class="summary mt-3">
        <label class="form-label" for="rating">Your rating</label>
        <select class="form-select mb-3" id="rating" required>
          <option value="">Choose</option>
          ${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n} ${n === 1 ? "star" : "stars"}</option>`).join("")}
        </select>
        <label class="form-label" for="reviewText">Your review</label>
        <textarea class="form-control mb-3" id="reviewText" rows="3" required maxlength="400"></textarea>
        <button class="btn btn-herb">Submit review</button>
      </form>`;

    section.innerHTML = `
      <h2 class="h3 mb-3">Customer reviews</h2>
      <div class="row g-3">${visible.map(card).join("") || `<p class="meta">No reviews for this product yet.</p>`}</div>
      <div class="mt-3">${form}</div>`;
  }

  const thanks = (title) =>
    Swal.fire({ icon: "success", title, confirmButtonColor: "#153D2C" });

  section.addEventListener("submit", (e) => {
    e.preventDefault();
    const rating = Number(document.getElementById("rating").value);
    const text = document.getElementById("reviewText").value.trim();
    if (!delivered() || !(rating >= 1 && rating <= 5) || !text) return;
    const [first, last] = user.name.split(" ");
    Store.write(KEY, [
      ...saved(),
      {
        id: crypto.randomUUID(),
        productId: product.id,
        userId: user.id,
        rating,
        text,
        name: last ? `${first} ${last[0]}.` : first,
        date: new Date().toLocaleDateString("en-NG"),
        status: "pending",
      },
    ]);
    render();
    thanks("Review sent for approval");
  });

  section.addEventListener("click", async (e) => {
    const approve = e.target.closest("[data-approve]");
    if (approve) {
      Store.write(
        KEY,
        saved().map((r) =>
          r.id === approve.dataset.approve ? { ...r, status: "published" } : r,
        ),
      );
      render();
    }
    const report = e.target.closest("[data-report]");
    if (report) {
      const answer = await Swal.fire({
        icon: "question",
        title: "Report this review?",
        showCancelButton: true,
        confirmButtonText: "Report",
        confirmButtonColor: "#153D2C",
      });
      if (!answer.isConfirmed) return;
      Store.write("herbora_reports", [
        ...new Set([
          ...Store.read("herbora_reports", []),
          report.dataset.report,
        ]),
      ]);
      thanks("Thank you, it has been flagged");
    }
  });

  render();
})();
