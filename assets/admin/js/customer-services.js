/* Herbora Phase 4 customer services preview. Replace local storage with authenticated APIs before launch. */
(async () => {
  "use strict";
  if (sessionStorage.getItem("herbora_admin_preview_session") !== "active") {
    location.replace("login.html"); return;
  }
  const body=document.body, customersPage=body.classList.contains("admin-customers-view"),
    bookingsPage=body.classList.contains("admin-consultations-view"), reviewsPage=body.classList.contains("admin-reviews-view");
  if (!customersPage && !bookingsPage && !reviewsPage) return;
  try { await HerboraApi.bootstrap(); }
  catch(error) { const main=document.querySelector("main")||document.body;main.textContent=error.message||"Admin data is temporarily unavailable. Please refresh and try again.";return; }
  const $=id=>document.getElementById(id);
  const arr=value=>Array.isArray(value)?value:[];
  const cache = new Map();
  const keys = ["herbora_users","herbora_orders","herbora_bookings","herbora_reviews","herbora_reports"];
  try {
    const values = await Promise.all(keys.map((key) => HerboraApi.admin.read(key, [])));
    keys.forEach((key, index) => cache.set(key, values[index]));
  } catch (error) {
    const main = document.querySelector("main") || document.body;
    main.textContent = error.message || "Customer service records could not be loaded. Please refresh and try again.";
    return;
  }
  const read=key=>cache.get(key) ?? [];
  const save=async(key,value)=>{
    try { const saved=await HerboraApi.admin.write(key,value); cache.set(key,saved); return true; }
    catch(error) { toast(error.message || "The browser could not save this update."); return false; }
  };
  const refreshRecords=async()=>{
    const values=await Promise.all(keys.map((key)=>HerboraApi.admin.read(key,[])));
    keys.forEach((key,index)=>cache.set(key,values[index]));
  };
  const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=value=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(Number(value)||0);
  const date=value=>{if(!value)return "—";const d=new Date(value);return Number.isNaN(d.getTime())?String(value):new Intl.DateTimeFormat("en-NG",{day:"numeric",month:"short",year:"numeric",timeZone:"Africa/Lagos"}).format(d);};
  const apptDate=b=>{const d=new Date((b.date||"")+"T00:00:00Z");return Number.isNaN(d.getTime())?"—":new Intl.DateTimeFormat("en-NG",{weekday:"short",day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(d);};
  const apptTime=b=>Date.parse((b.date||"")+"T"+(b.time||"00:00")+":00+01:00");
  function toast(message){const el=$("adminToast");if(!el)return;el.textContent=message;el.classList.add("is-visible");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("is-visible"),3000);}
  const open=id=>$(id)?.showModal?.();
  const close=id=>{if($(id)?.open)$(id).close();};
  const payLabel=s=>({paid:"Paid (simulated)",pending:"Pending",failed:"Failed",cancelled:"Cancelled","not required":"Not required",not_required:"Not required"}[String(s||"").toLowerCase()]||"Not recorded");
  const payBadge=s=>'<span class="admin-payment-badge '+(s==="paid"||s==="not required"||s==="not_required"?"payment-paid":s==="pending"?"payment-pending":"payment-cancelled")+'">'+esc(payLabel(s))+"</span>";
  const badge=s=>{const v=String(s||"Not recorded"),c=["Confirmed","published"].includes(v)?"service-good":v==="Completed"?"service-complete":["Cancelled","rejected"].includes(v)?"service-muted":["Awaiting payment","pending"].includes(v)?"service-pending":"service-muted";return '<span class="admin-service-badge '+c+'">'+esc(({pending:"Awaiting review",published:"Published",rejected:"Rejected"}[v]||v))+"</span>";};
  const productName=id=>arr(typeof HERBORA!=="undefined"?HERBORA.products:[]).find(p=>String(p.id)===String(id))?.name||"Product no longer in catalogue";
  const bookingKind=b=>b.type==="paid"?"Paid consultation":"Free consultation";

  /* Customers */
  function customerRows(){
    const users=arr(read("herbora_users")),orders=arr(read("herbora_orders")),bookings=arr(read("herbora_bookings")),reviews=arr(read("herbora_reviews"));
    return users.map(user=>{
      const userOrders=orders.filter(x=>x.userId===user.id),userBookings=bookings.filter(x=>x.userId===user.id),userReviews=reviews.filter(x=>x.userId===user.id);
      return {user,orders:userOrders,bookings:userBookings,reviews:userReviews,spend:userOrders.filter(x=>x.paymentStatus==="paid").reduce((s,x)=>s+(Number(x.total)||0),0)};
    });
  }
  function renderCustomers(){
    const all=customerRows(),q=$("customerSearch").value.trim().toLowerCase(),activity=$("customerActivityFilter").value,sort=$("customerSort").value;
    $("customerTotal").textContent=all.length;$("customerBuyers").textContent=all.filter(x=>x.orders.length).length;
    $("customerRepeat").textContent=all.filter(x=>x.orders.length>1).length;$("customerBookings").textContent=arr(read("herbora_bookings")).length;
    $("customerCount").textContent=all.length+" records";
    let list=all.filter(r=>[r.user.name,r.user.email,r.user.phone].join(" ").toLowerCase().includes(q)&&
      (!activity||(activity==="buyers"&&r.orders.length>0)||(activity==="repeat"&&r.orders.length>1)||(activity==="bookings"&&r.bookings.length>0)));
    list.sort((a,b)=>sort==="orders"?b.orders.length-a.orders.length:sort==="spend"?b.spend-a.spend:String(a.user.name||"").localeCompare(String(b.user.name||"")));
    $("customersTableBody").innerHTML=list.length?list.map(r=>{
      const u=r.user,initials=String(u.name||"C").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
      return '<tr><td><span class="admin-service-person"><span class="admin-service-avatar">'+esc(initials)+'</span><span><strong>'+esc(u.name||"Customer")+'</strong><small>Customer account</small></span></span></td>'+
      '<td><span class="admin-service-contact">'+esc(u.email||"No email")+'<small>'+esc(u.phone||"No phone")+'</small></span></td><td>'+r.orders.length+'</td><td>'+r.bookings.length+'</td><td>'+r.reviews.length+'</td>'+
      '<td class="text-end">'+esc(money(r.spend))+'</td><td class="text-end"><button class="admin-order-view-btn" type="button" data-view-customer="'+esc(u.id)+'">View profile</button></td></tr>';
    }).join(""):'<tr><td colspan="7"><div class="admin-table-empty"><strong>No matching customers</strong><p>Try another search or filter.</p></div></td></tr>';
    $("customerResultsLabel").textContent="Showing "+list.length+" of "+all.length+" customers";
  }
  function viewCustomer(id){
    const r=customerRows().find(x=>x.user.id===id);if(!r)return toast("Customer record not found.");
    const u=r.user,addresses=arr(u.addresses).map(a=>"<li>"+esc(Object.values(a||{}).filter(Boolean).join(", "))+"</li>").join("")||"<li>No saved addresses.</li>";
    const orders=r.orders.map(o=>"<tr><td><strong>"+esc(o.ref||"—")+"</strong><small>"+esc(date(o.created))+"</small></td><td>"+esc(o.status||"—")+"</td><td>"+payBadge(o.paymentStatus)+"</td><td class=\"text-end\">"+esc(money(o.total))+"</td></tr>").join("")||'<tr><td colspan="4" class="admin-empty-cell">No orders recorded.</td></tr>';
    const bookings=r.bookings.slice(0,5).map(b=>"<li><strong>"+esc(b.ref)+"</strong> · "+esc(apptDate(b))+" · "+esc(b.status)+"</li>").join("")||"<li>No consultations.</li>";
    $("customerDialogTitle").textContent=u.name||"Customer details";
    $("customerDialogBody").innerHTML='<div class="admin-detail-profile"><span class="admin-detail-avatar">'+esc(String(u.name||"C").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase())+'</span><div><h3>'+esc(u.name||"Customer")+'</h3><p>'+esc(u.email||"No email")+' · '+esc(u.phone||"No phone")+'</p></div></div>'+
      '<div class="admin-detail-stat-grid"><div><small>Orders</small><strong>'+r.orders.length+'</strong></div><div><small>Consultations</small><strong>'+r.bookings.length+'</strong></div><div><small>Reviews</small><strong>'+r.reviews.length+'</strong></div><div><small>Paid spend</small><strong>'+esc(money(r.spend))+'</strong></div></div>'+
      '<section class="admin-detail-section"><h3>Saved addresses</h3><ul class="admin-detail-list">'+addresses+'</ul></section>'+
      '<section class="admin-detail-section"><h3>Order history</h3><div class="admin-table-wrap"><table class="admin-table admin-detail-table"><thead><tr><th>Order</th><th>Status</th><th>Payment</th><th class="text-end">Total</th></tr></thead><tbody>'+orders+'</tbody></table></div></section>'+
      '<section class="admin-detail-section"><h3>Recent consultations</h3><ul class="admin-detail-list">'+bookings+'</ul></section>'+
      '<p class="admin-detail-footnote">Account creation date is not stored in this demo. Password and authentication details are not displayed.</p>';
    open("customerDialog");
  }

  /* Consultations. Payment status is never written here. */
  const bookings=()=>arr(read("herbora_bookings"));
  function renderBookings(){
    const all=bookings(),q=$("bookingSearch").value.trim().toLowerCase(),status=$("bookingStatusFilter").value,type=$("bookingTypeFilter").value,payment=$("bookingPaymentFilter").value,users=arr(read("herbora_users"));
    $("bookingTotal").textContent=all.length;$("bookingAwaiting").textContent=all.filter(x=>x.status==="Awaiting payment").length;
    $("bookingConfirmed").textContent=all.filter(x=>x.status==="Confirmed").length;$("bookingCompleted").textContent=all.filter(x=>x.status==="Completed").length;
    $("bookingCount").textContent=all.length+" records";
    let list=all.filter(b=>{const u=users.find(x=>x.id===b.userId),match=[b.ref,b.name,b.phone,b.reason,u?.email].join(" ").toLowerCase().includes(q);
      return match&&(!status||b.status===status)&&(!type||b.type===type)&&(!payment||String(b.paymentStatus||"").toLowerCase()===payment);});
    list.sort((a,b)=>(apptTime(a)||0)-(apptTime(b)||0));
    $("bookingsTableBody").innerHTML=list.length?list.map(b=>'<tr><td><strong class="admin-order-ref">'+esc(b.ref||"—")+'</strong><small class="admin-order-subref">'+esc(b.reason||"No reason supplied")+'</small></td>'+
      '<td><span class="admin-order-customer">'+esc(b.name||"Customer")+'</span><small class="admin-order-subref">'+esc(b.phone||"No phone")+'</small></td>'+
      '<td>'+esc(bookingKind(b))+'<small class="admin-order-subref">'+(Number(b.minutes)||(b.type==="paid"?30:15))+' minutes · '+esc(money(b.fee))+'</small></td>'+
      '<td>'+esc(apptDate(b))+'<small class="admin-order-subref">'+esc(b.time||"—")+' WAT</small></td><td>'+payBadge(b.paymentStatus)+'</td><td>'+badge(b.status)+'</td>'+
      '<td class="text-end"><button class="admin-order-view-btn" type="button" data-view-booking="'+esc(b.ref)+'">View booking</button></td></tr>').join(""):'<tr><td colspan="7"><div class="admin-table-empty"><strong>No matching bookings</strong><p>Change your filters or refresh the page.</p></div></td></tr>';
    $("bookingResultsLabel").textContent="Showing "+list.length+" of "+all.length+" bookings";
  }
  function viewBooking(ref){
    const b=bookings().find(x=>x.ref===ref);if(!b)return toast("Booking not found.");
    const u=arr(read("herbora_users")).find(x=>x.id===b.userId),due=apptTime(b),canComplete=b.status==="Confirmed"&&Number.isFinite(due)&&due<=Date.now(),canCancel=!["Cancelled","Completed"].includes(b.status);
    $("bookingDialogTitle").textContent=b.ref||"Booking details";
    $("bookingDialogBody").innerHTML='<div class="admin-detail-profile"><span class="admin-detail-avatar"><i class="fa-regular fa-calendar-check"></i></span><div><h3>'+esc(b.name||u?.name||"Customer")+'</h3><p>'+esc(b.ref)+' · '+esc(bookingKind(b))+'</p></div></div>'+
      '<div class="admin-detail-stat-grid"><div><small>Booking status</small><strong>'+esc(b.status)+'</strong></div><div><small>Payment status</small><strong>'+esc(payLabel(b.paymentStatus))+'</strong></div><div><small>Fee</small><strong>'+esc(money(b.fee))+'</strong></div><div><small>Duration</small><strong>'+(Number(b.minutes)||15)+' min</strong></div></div>'+
      '<section class="admin-detail-section"><h3>Customer contact</h3><div class="admin-detail-kv"><span><small>Email</small><strong>'+esc(u?.email||"Not recorded")+'</strong></span><span><small>Phone / WhatsApp</small><strong>'+esc(b.phone||u?.phone||"Not recorded")+'</strong></span></div></section>'+
      '<section class="admin-detail-section"><h3>Appointment</h3><div class="admin-detail-kv"><span><small>Date</small><strong>'+esc(apptDate(b))+'</strong></span><span><small>Time</small><strong>'+esc(b.time||"—")+' WAT</strong></span></div></section>'+
      '<section class="admin-detail-section"><h3>Customer reason</h3><p class="admin-detail-quote">'+esc(b.reason||"No reason supplied.")+'</p></section>'+
      '<section class="admin-detail-section"><h3>Payment record</h3><p>'+payBadge(b.paymentStatus)+' <span class="admin-detail-muted">Read-only. No payment or refund action is available here.</span></p></section>'+
      '<p class="admin-detail-footnote">Changing the booking status does not change payment status or issue a refund.</p>';
    $("bookingDialogActions").innerHTML='<button class="btn admin-secondary-btn" type="button" data-close-dialog="bookingDialog">Close</button>'+
      (canComplete?'<button class="btn admin-primary-btn" type="button" data-complete-booking="'+esc(ref)+'">Mark completed</button>':b.status==="Confirmed"?'<button class="btn admin-secondary-btn" type="button" disabled>Complete after appointment</button>':"")+
      (canCancel?'<button class="btn admin-danger-btn" type="button" data-cancel-booking="'+esc(ref)+'">Cancel booking</button>':"");
    open("bookingDialog");
  }
  async function changeBooking(ref,next){
    const all=bookings(),current=all.find(x=>x.ref===ref);if(!current)return toast("Booking not found.");
    if(next==="Completed"&&(current.status!=="Confirmed"||!Number.isFinite(apptTime(current))||apptTime(current)>Date.now()))return toast("A confirmed booking can be completed after its scheduled appointment.");
    if(next==="Cancelled"&&["Cancelled","Completed"].includes(current.status))return toast("This booking is already closed.");
    const now=new Date().toISOString(),statusCode=HerboraContracts.normaliseConsultationStatus(next);
    if(await save("herbora_bookings",all.map(x=>x.ref===ref?{...x,status:HerboraContracts.consultationStatusLabel(statusCode),statusCode,holdExpiresAt:statusCode==="cancelled"?null:x.holdExpiresAt,holdUntil:statusCode==="cancelled"?0:x.holdUntil,updatedAt:now,updated:now,updatedBy:null}:x))){
      close("bookingDialog");renderBookings();toast(next==="Completed"?"Consultation marked as completed.":"Booking cancelled. Payment status was not changed.");
    }
  }

  /* Review moderation. Rejected reviews are retained but hidden from storefront output. */
  const reviews=()=>arr(read("herbora_reviews")).filter(item=>item&&typeof item==="object").map(item=>({
    ...item,id:String(item.id||""),productId:String(item.productId??""),userId:String(item.userId??""),
    status:HerboraContracts.normaliseReviewStatus(item.status),
    createdAt:HerboraContracts.toIsoUtc(item.createdAt)||HerboraContracts.legacyDateToIso(item.date),
    updatedAt:HerboraContracts.toIsoUtc(item.updatedAt)||HerboraContracts.toIsoUtc(item.createdAt)||HerboraContracts.legacyDateToIso(item.date)
  }));
  const reportRows=()=>arr(read("herbora_reports")).map(item=>typeof item==="string"?{
    id:"legacy-"+item,reviewId:String(item),reporterUserId:null,reason:"legacy_report",status:"open",createdAt:null,updatedAt:null
  }:item).filter(item=>item&&typeof item==="object");
  const reports=()=>reportRows().filter(item=>item.status==="open").map(item=>String(item.reviewId));
  function renderReviews(){
    const all=reviews(),flags=reports(),q=$("reviewSearch").value.trim().toLowerCase(),status=$("reviewStatusFilter").value,product=$("reviewProductFilter").value,sort=$("reviewSort").value;
    $("reviewTotal").textContent=all.length;$("reviewPending").textContent=all.filter(x=>(x.status||"pending")==="pending").length;
    $("reviewPublished").textContent=all.filter(x=>x.status==="published").length;$("reviewReported").textContent=all.filter(x=>flags.includes(String(x.id))).length;
    $("reviewCount").textContent=all.length+" records";
    let list=all.filter(r=>[r.name,r.text,productName(r.productId),r.createdAt||r.date].join(" ").toLowerCase().includes(q)&&(!status||(r.status||"pending")===status)&&(!product||String(r.productId)===product));
    list.sort((a,b)=>sort==="rating-high"?Number(b.rating)-Number(a.rating):sort==="rating-low"?Number(a.rating)-Number(b.rating):
      sort==="oldest"?(Date.parse(a.createdAt||a.date||"")||0)-(Date.parse(b.createdAt||b.date||"")||0):(Date.parse(b.createdAt||b.date||"")||0)-(Date.parse(a.createdAt||a.date||"")||0));
    $("reviewsTableBody").innerHTML=list.length?list.map(r=>{
      const flagged=flags.includes(String(r.id)),rating=Math.max(0,Math.min(5,Number(r.rating)||0)),short=String(r.text||"No text supplied");
      return '<tr><td><button class="admin-review-preview" type="button" data-view-review="'+esc(r.id)+'">'+esc(short.length>95?short.slice(0,95)+"…":short)+'</button><small class="admin-order-subref">'+esc(date(r.createdAt||r.date))+'</small></td>'+
        '<td>'+esc(r.name||"Customer")+'</td><td>'+esc(productName(r.productId))+'</td><td><span class="admin-review-stars">'+ "★".repeat(rating)+"☆".repeat(5-rating)+'</span></td>'+
        '<td>'+badge(r.status||"pending")+'</td><td>'+(flagged?'<span class="admin-review-reported"><i class="fa-regular fa-flag"></i> Reported</span>':"—")+'</td>'+
        '<td class="text-end"><button class="admin-order-view-btn" type="button" data-view-review="'+esc(r.id)+'">Review</button></td></tr>';
    }).join(""):'<tr><td colspan="7"><div class="admin-table-empty"><strong>No matching reviews</strong><p>Submitted reviews appear here. Sample catalogue reviews are not part of the moderation queue.</p></div></td></tr>';
    $("reviewResultsLabel").textContent="Showing "+list.length+" of "+all.length+" reviews";
  }
  function viewReview(id){
    const r=reviews().find(x=>String(x.id)===String(id));if(!r)return toast("Review not found.");
    const flagged=reports().includes(String(r.id)),rating=Math.max(0,Math.min(5,Number(r.rating)||0)),state=r.status||"pending";
    $("reviewDialogTitle").textContent="Review · "+productName(r.productId);
    $("reviewDialogBody").innerHTML='<div class="admin-detail-profile"><span class="admin-detail-avatar"><i class="fa-regular fa-star"></i></span><div><h3>'+esc(r.name||"Customer")+'</h3><p>'+esc(date(r.createdAt||r.date))+' · '+esc(productName(r.productId))+'</p></div></div>'+
      '<div class="admin-review-rating-large"><span>'+"★".repeat(rating)+"☆".repeat(5-rating)+'</span><strong>'+rating+'.0 / 5</strong></div>'+
      '<section class="admin-detail-section"><h3>Customer review</h3><p class="admin-detail-quote">'+esc(r.text||"No review text supplied.")+'</p></section>'+
      '<section class="admin-detail-section"><h3>Moderation status</h3><p>'+badge(state)+(flagged?' <span class="admin-review-reported ms-2"><i class="fa-regular fa-flag"></i> Reported by a shopper</span>':"")+'</p></section>'+
      '<p class="admin-detail-footnote">Approval publishes the review. Rejection hides it from the product page and keeps its record.</p>';
    let buttons='<button class="btn admin-secondary-btn" type="button" data-close-dialog="reviewDialog">Close</button>';
    if(state==="published"){
      if(flagged)buttons+='<button class="btn admin-secondary-btn" type="button" data-keep-review="'+esc(r.id)+'">Keep published</button>';
      buttons+='<button class="btn admin-danger-btn" type="button" data-reject-review="'+esc(r.id)+'">Hide review</button>';
    }else{
      buttons+='<button class="btn admin-primary-btn" type="button" data-approve-review="'+esc(r.id)+'">Approve & publish</button>';
      if(state!=="rejected")buttons+='<button class="btn admin-danger-btn" type="button" data-reject-review="'+esc(r.id)+'">Reject review</button>';
    }
    $("reviewDialogActions").innerHTML=buttons;open("reviewDialog");
  }
  async function moderateReview(id,next){
    const all=reviews();if(!all.some(x=>String(x.id)===String(id)))return toast("Review not found.");
    const now=new Date().toISOString();
    if(!await save("herbora_reviews",all.map(x=>String(x.id)===String(id)?{...x,status:next,moderatedAt:now,moderatedBy:null,updatedAt:now,updatedBy:null}:x)))return;
    if(next==="rejected")await save("herbora_reports",reportRows().map(item=>String(item.reviewId)===String(id)&&item.status==="open"?{...item,status:"dismissed",updatedAt:now,updatedBy:null}:item));
    close("reviewDialog");renderReviews();toast(next==="published"?"Review approved and published.":"Review rejected and hidden.");
  }
  async function dismissReport(id){
    const now=new Date().toISOString(),rows=reportRows();
    if(await save("herbora_reports",rows.map(item=>String(item.reviewId)===String(id)&&item.status==="open"?{...item,status:"dismissed",updatedAt:now,updatedBy:null}:item))){
      close("reviewDialog");renderReviews();toast("Report dismissed. The review remains published.");
    }
  }

  if(customersPage){
    $("customerSearch").addEventListener("input",renderCustomers);
    ["customerActivityFilter","customerSort"].forEach(id=>$(id).addEventListener("change",renderCustomers));
    $("refreshCustomers").addEventListener("click",async()=>{try{await refreshRecords();renderCustomers();}catch(error){toast(error.message||"Unable to refresh customers.");}});
    $("customersTableBody").addEventListener("click",e=>{const b=e.target.closest("[data-view-customer]");if(b)viewCustomer(b.dataset.viewCustomer);});
    renderCustomers();
  }
  if(bookingsPage){
    $("bookingSearch").addEventListener("input",renderBookings);
    ["bookingStatusFilter","bookingTypeFilter","bookingPaymentFilter"].forEach(id=>$(id).addEventListener("change",renderBookings));
    $("refreshBookings").addEventListener("click",async()=>{try{await refreshRecords();renderBookings();}catch(error){toast(error.message||"Unable to refresh bookings.");}});
    $("bookingsTableBody").addEventListener("click",e=>{const b=e.target.closest("[data-view-booking]");if(b)viewBooking(b.dataset.viewBooking);});
    $("bookingDialogActions").addEventListener("click",async e=>{
      const done=e.target.closest("[data-complete-booking]"),cancel=e.target.closest("[data-cancel-booking]");
      if(done)await changeBooking(done.dataset.completeBooking,"Completed");
      if(cancel){const b=bookings().find(x=>x.ref===cancel.dataset.cancelBooking);if(!b)return;
        const warning=b.paymentStatus==="paid"?" This preview will not process a refund.":"";
        if(confirm("Cancel this consultation booking?"+warning))await changeBooking(b.ref,"Cancelled");}
    });
    renderBookings();
  }
  if(reviewsPage){
    const select=$("reviewProductFilter"),previous=select.value;
    select.innerHTML='<option value="">All products</option>'+arr(typeof HERBORA!=="undefined"?HERBORA.products:[]).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join("");
    select.value=previous;
    $("reviewSearch").addEventListener("input",renderReviews);
    ["reviewStatusFilter","reviewProductFilter","reviewSort"].forEach(id=>$(id).addEventListener("change",renderReviews));
    $("refreshReviews").addEventListener("click",async()=>{try{await refreshRecords();renderReviews();}catch(error){toast(error.message||"Unable to refresh reviews.");}});
    $("reviewsTableBody").addEventListener("click",e=>{const b=e.target.closest("[data-view-review]");if(b)viewReview(b.dataset.viewReview);});
    $("reviewDialogActions").addEventListener("click",async e=>{
      const approve=e.target.closest("[data-approve-review]"),reject=e.target.closest("[data-reject-review]"),keep=e.target.closest("[data-keep-review]");
      if(approve)await moderateReview(approve.dataset.approveReview,"published");
      if(reject&&confirm("Reject this review and hide it from the storefront?"))await moderateReview(reject.dataset.rejectReview,"rejected");
      if(keep)await dismissReport(keep.dataset.keepReview);
    });
    renderReviews();
  }
  document.addEventListener("click",e=>{const b=e.target.closest("[data-close-dialog]");if(b)close(b.dataset.closeDialog);});
})();