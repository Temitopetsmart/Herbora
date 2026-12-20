/* Product reviews with an accessible, tap-to-rate star picker */
(() => {
  const section = document.getElementById("reviews");
  const product = HERBORA.products.find((p) => p.slug === new URLSearchParams(location.search).get("slug"));
  if (!section || !product) return;

  const KEY = "herbora_reviews";
  const user = Auth.user();
  let selectedRating = 0;
  const ratingLabels = {1:"Poor",2:"Fair",3:"Good",4:"Very good",5:"Excellent"};
  const samples = (HERBORA.productReviews[product.id] || []).map((r,i)=>({...r,id:"sample-"+product.id+"-"+i,sample:true,status:"published"}));
  const saved = () => {
    const records = Store.read(KEY, []);
    return Array.isArray(records) ? records.filter((review) => review && typeof review === "object") : [];
  };
  const delivered = () => user && Orders.forUser(user.id).some(o=>o.paymentStatus === "paid" && ["Delivered","Collected"].includes(o.status) && Array.isArray(o.items) && o.items.some(i=>Number(i.id)===Number(product.id)));

  const card = (review) => `
    <div class="col-md-6">
      <article class="review-card">
        <div class="review-card-top">${starRating(review.rating)}<span class="review-rating-number">${review.rating}.0</span></div>
        <p class="review-card-text">${esc(review.text)}</p>
        <div class="review-card-author">
          <span class="review-avatar">${esc((review.name||"H").trim().charAt(0).toUpperCase())}</span>
          <span><strong>${esc(review.name)}</strong><small>${esc(review.date)} · ${review.sample?"Sample review":"Verified purchase (demo)"}</small></span>
        </div>
        ${review.status==="pending" ? '<p class="review-pending-note">Your review is waiting for moderation.</p>' : '<button class="review-report" type="button" data-report="'+esc(review.id)+'">Report review</button>'}
      </article>
    </div>`;

  const ratingPicker = () => `
    <div class="rating-picker">
      <span class="form-label">Your rating</span>
      <div class="rating-stars" role="group" aria-label="Rate this product from one to five stars">
        ${[1,2,3,4,5].map(rating=>`
          <button class="rating-star" type="button" data-rating="${rating}"
            aria-label="${rating} ${rating===1?"star":"stars"}" aria-pressed="false"
            title="${rating} ${rating===1?"star":"stars"}"><i class="fa-regular fa-star" aria-hidden="true"></i></button>`).join("")}
      </div>
      <p class="rating-hint" id="ratingHint" aria-live="polite">Tap a star to rate this product.</p>
      <input type="hidden" id="rating" value="0">
    </div>`;

  function render() {
    selectedRating = 0;
    const mine = saved().filter(r=>r.productId===product.id);
    const published = mine.filter(r=>r.status==="published");
    const visible = [...samples,...published,...mine.filter(r=>r.status==="pending" && r.userId===user?.id)];
    const average = published.reduce((sum,r)=>sum+r.rating,0)/(published.length||1);
    const summary = document.getElementById("ratingSummary");
    if (summary) summary.innerHTML = published.length
      ? `${starRating(average)} <a class="link-herb" href="#reviews">${average.toFixed(1)} (${published.length} ${published.length===1?"review":"reviews"})</a>`
      : '<span class="meta">Be the first to review this product.</span>';

    let form = '<div class="review-gate"><i class="fa-solid fa-bag-shopping"></i><p>You can leave a review after your paid order of this product has been delivered or collected.</p></div>';
    if (!user) form = `<div class="review-gate"><i class="fa-regular fa-user"></i><p><a class="link-herb" href="auth.html?next=${encodeURIComponent("product.html?slug="+product.slug)}">Log in</a> to review a product you have purchased.</p></div>`;
    else if (mine.some(r=>r.userId===user.id)) form = '<div class="review-gate"><i class="fa-solid fa-circle-check"></i><p>You have already submitted a review for this product.</p></div>';
    else if (delivered()) form = `
      <form id="reviewForm" class="review-compose">
        <div class="review-compose-heading"><h3>Share your experience</h3><p>Your feedback helps other shoppers make a choice.</p></div>
        ${ratingPicker()}
        <label class="form-label" for="reviewText">Your review</label>
        <textarea class="form-control review-textarea" id="reviewText" rows="4" placeholder="What did you think about this product?" required maxlength="400"></textarea>
        <div class="review-compose-footer"><small>Reviews are checked before they appear publicly.</small><button class="btn btn-herb" type="submit">Post review <i class="fa-solid fa-arrow-right ms-2"></i></button></div>
      </form>`;

    const distribution=[5,4,3,2,1].map(rating=>({rating,count:published.filter(r=>r.rating===rating).length}));
    section.innerHTML = `
      <div class="review-section-heading">
        <div><p class="eyebrow">SHOPPER FEEDBACK</p><h2>Reviews</h2><p>Notes from people who have tried the product.</p></div>
        <div class="review-overview"><strong>${published.length?average.toFixed(1):"—"}</strong><span>${starRating(average)}</span><small>${published.length} ${published.length===1?"review":"reviews"}</small></div>
      </div>
      ${published.length?`<div class="review-breakdown">${distribution.map(({rating,count})=>`
        <div class="review-breakdown-row"><span>${rating} <i class="fa-solid fa-star"></i></span><span class="review-breakdown-track"><span style="width:${published.length?count/published.length*100:0}%"></span></span><small>${count}</small></div>`).join("")}</div>`:""}
      <div class="review-compose-wrap">${form}</div>
      <div class="row g-3 review-list">${visible.map(card).join("")||'<div class="col-12"><p class="meta">There are no reviews yet. Your feedback can be the first.</p></div>'}</div>
      ${samples.length?'<p class="review-sample-note">Sample reviews are included for demonstration and are not verified customer testimonials.</p>':""}
    `;
  }

  const thanks = (title) => Swal.fire({icon:"success",title,confirmButtonColor:"#203b2d"});
  const updateRating = (rating) => {
    selectedRating=rating;
    const input=document.getElementById("rating"), hint=document.getElementById("ratingHint");
    if(input) input.value=String(rating);
    if(hint) hint.textContent=ratingLabels[rating]+" · "+rating+" out of 5";
    section.querySelectorAll("[data-rating]").forEach(button=>{
      const active=Number(button.dataset.rating)<=rating;
      button.classList.toggle("is-selected",active);
      button.setAttribute("aria-pressed",String(Number(button.dataset.rating)===rating));
      const icon=button.querySelector("i");
      if(icon) icon.className=active?"fa-solid fa-star":"fa-regular fa-star";
    });
  };

  section.addEventListener("submit",event=>{
    if(!event.target.matches("#reviewForm")) return;
    event.preventDefault();
    const text=document.getElementById("reviewText").value.trim();
    if(!delivered() || !(selectedRating>=1 && selectedRating<=5) || !text){
      if(!selectedRating){const hint=document.getElementById("ratingHint");if(hint)hint.textContent="Please tap a star to choose your rating.";}
      return;
    }
    const [first,last]=user.name.split(" ");
    Store.write(KEY,[...saved(),{
      id:crypto.randomUUID(),productId:product.id,userId:user.id,rating:selectedRating,text,
      name:last?first+" "+last[0]+".":first,date:new Date().toLocaleDateString("en-NG"),status:"pending"
    }]);
    render(); thanks("Review submitted");
  });

  section.addEventListener("click",async event=>{
    const ratingButton=event.target.closest("[data-rating]");
    if(ratingButton){updateRating(Number(ratingButton.dataset.rating));return;}
    const report=event.target.closest("[data-report]");
    if(!report)return;
    const answer=await Swal.fire({icon:"question",title:"Report this review?",showCancelButton:true,confirmButtonText:"Report",confirmButtonColor:"#203b2d"});
    if(!answer.isConfirmed)return;
    Store.write("herbora_reports",[...new Set([...Store.read("herbora_reports",[]),report.dataset.report])]);
    thanks("Thank you, this review has been flagged");
  });

  render();
})();