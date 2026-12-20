/* Customer account dashboard: profile, addresses, consultations and orders */
(async () => {
  const page=document.getElementById("accountPage");
  if(!page)return;
  let user=null;
  try {
    user=await HerboraApi.auth.current();
  } catch(error) {
    if(error.status!==401){page.textContent=error.message||"Unable to load your account. Please try again.";return;}
  }
  if(!user){location.replace("auth.html?next="+encodeURIComponent("account.html"));return;}
  const toast=title=>Swal.fire({toast:true,position:"bottom-end",icon:"success",title,showConfirmButton:false,timer:1800});
  let orders=[];
  let bookings=[];
  try {
    [orders,bookings]=await Promise.all([HerboraApi.orders.mine(user.id),HerboraApi.bookings.mine(user.id)]);
  } catch(error) {
    page.textContent=error.message||"Unable to load your account details. Please refresh and try again.";
    return;
  }
  const initials=(user.name||"Herbora").trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0).toUpperCase()).join("");

  page.innerHTML=`
    <div class="account-dashboard">
      <header class="account-welcome">
        <div class="account-welcome-user">
          <span class="account-avatar" id="accountAvatar">${esc(initials)}</span>
          <div><p class="eyebrow">YOUR HERBORA ACCOUNT</p><h1 id="accountWelcomeTitle">Welcome back, ${esc(user.name.split(" ")[0])}.</h1><p>Manage your details, bookings and orders in one place.</p></div>
        </div>
        <button class="btn btn-outline-herb account-logout" type="button" id="logout"><i class="fa-solid fa-arrow-right-from-bracket me-2"></i>Log out</button>
      </header>

      <div class="account-shortcuts">
        <a href="shop.html"><i class="fa-solid fa-bag-shopping"></i><span>Shop products</span><i class="fa-solid fa-arrow-right"></i></a>
        <a href="consultation.html"><i class="fa-regular fa-comments"></i><span>Book consultation</span><i class="fa-solid fa-arrow-right"></i></a>
        <a href="track.html"><i class="fa-solid fa-truck-fast"></i><span>Track an order</span><i class="fa-solid fa-arrow-right"></i></a>
      </div>

      <div class="account-stat-grid">
        <div class="account-stat"><span class="account-stat-icon"><i class="fa-solid fa-box"></i></span><span><strong>${orders.length}</strong><small>${orders.length===1?"Order":"Orders"}</small></span></div>
        <div class="account-stat"><span class="account-stat-icon"><i class="fa-regular fa-calendar-check"></i></span><span><strong>${bookings.length}</strong><small>${bookings.length===1?"Consultation":"Consultations"}</small></span></div>
        <div class="account-stat"><span class="account-stat-icon"><i class="fa-solid fa-location-dot"></i></span><span><strong>${user.addresses.length}</strong><small>${user.addresses.length===1?"Saved address":"Saved addresses"}</small></span></div>
      </div>

      <div class="account-content-grid">
        <div class="account-primary-column">
          <section class="account-panel">
            <div class="account-panel-heading"><div><p class="eyebrow">PERSONAL INFORMATION</p><h2>My details</h2></div><span class="account-panel-icon"><i class="fa-regular fa-user"></i></span></div>
            <form id="profileForm" class="account-profile-form">
              <label class="form-label" for="name">Full name</label>
              <input class="form-control" id="name" required maxlength="60" autocomplete="name" value="${esc(user.name)}">
              <label class="form-label mt-3" for="email">Email address</label>
              <input class="form-control" id="email" type="email" value="${esc(user.email)}" disabled>
              <small class="account-field-note">Your email address is used for this demo account and cannot be changed here.</small>
              <label class="form-label mt-3" for="phone">Phone number</label>
              <input class="form-control" id="phone" type="tel" required pattern="\\+?[0-9 \\-]{7,16}" autocomplete="tel" value="${esc(user.phone)}">
              <button class="btn btn-herb mt-4" type="submit">Save changes</button>
            </form>
          </section>

          <section class="account-panel" id="savedAddresses">
            <div class="account-panel-heading"><div><p class="eyebrow">DELIVERY DETAILS</p><h2>Saved addresses</h2></div><span class="account-panel-icon"><i class="fa-solid fa-map-location-dot"></i></span></div>
            <div id="addressList" class="account-address-list"></div>
            <details class="account-add-address">
              <summary><i class="fa-solid fa-plus"></i> Add a new address</summary>
              <form id="addressForm" class="mt-3">
                ${AddressForm.html()}
                <button class="btn btn-herb mt-3" type="submit">Save address</button>
              </form>
            </details>
          </section>
        </div>

        <div class="account-secondary-column">
          <section class="account-panel">
            <div class="account-panel-heading"><div><p class="eyebrow">YOUR BOOKINGS</p><h2>My consultations</h2></div><a class="account-panel-action" href="consultation.html">New booking <i class="fa-solid fa-arrow-right"></i></a></div>
            ${bookingList(user.id,bookings)}
          </section>

          <section class="account-panel">
            <div class="account-panel-heading"><div><p class="eyebrow">YOUR PURCHASES</p><h2>My orders</h2></div><a class="account-panel-action" href="shop.html">Shop <i class="fa-solid fa-arrow-right"></i></a></div>
            <div class="account-orders-list">
              ${orders.map(order=>`
                <article class="account-order-card">
                  <div class="account-order-heading">
                    <div><span class="tracking-overline">ORDER NUMBER</span><strong>${esc(order.ref)}</strong></div>
                    <span class="account-order-status">${esc(order.status)}</span>
                  </div>
                  <p class="meta">${new Date(order.created).toLocaleDateString("en-NG")} · ${order.items.length} ${order.items.length===1?"item":"items"}</p>
                  <div class="account-order-footer"><strong>${money(order.total)}</strong><div class="d-flex flex-wrap gap-2">
                    <a class="btn btn-sm btn-outline-herb" href="order.html?ref=${encodeURIComponent(order.ref)}">View details</a>
                    <a class="btn btn-sm btn-herb" href="track.html?ref=${encodeURIComponent(order.ref)}">Track order</a>
                  </div></div>
                </article>`).join("") ||
                '<div class="account-empty-state"><i class="fa-solid fa-bag-shopping"></i><p>You have not placed an order yet.</p><a class="btn btn-outline-herb btn-sm" href="shop.html">Explore the shop</a></div>'}
            </div>
          </section>
        </div>
      </div>
    </div>`;

  AddressForm.bind();

  const listAddresses=async()=>{
    user=await HerboraApi.auth.current();
    const list=document.getElementById("addressList");
    list.innerHTML=user.addresses.map((address,index)=>`
      <div class="account-address-item">
        <span class="account-address-icon"><i class="fa-solid fa-location-dot"></i></span>
        <span class="account-address-text"><strong>${esc(address.area)}, ${esc(address.state)}</strong><small>${addressText(address)}</small></span>
        <button class="account-address-delete" type="button" data-delete="${esc(address.id)}" aria-label="Delete saved address">Remove</button>
      </div>`).join("") ||
      '<div class="account-empty-inline"><i class="fa-regular fa-map"></i><span>No saved addresses yet. Add one for a quicker checkout.</span></div>';
  };
  await listAddresses();

  document.getElementById("profileForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const form=event.currentTarget;
    if(!form.checkValidity()){form.classList.add("was-validated");form.querySelector(":invalid")?.focus();return;}
    const name=document.getElementById("name").value.trim();
    const phone=document.getElementById("phone").value.trim();
    try{
      user=await HerboraApi.auth.update({name,phone});
      toast("Your details have been saved");
      setTimeout(()=>location.reload(),700);
    }catch(error){Swal.fire({icon:"error",title:"Unable to save details",text:error.message,confirmButtonColor:"#203b2d"});}
  });

  document.getElementById("addressForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const form=event.currentTarget;
    if(!form.checkValidity()){form.classList.add("was-validated");form.querySelector(":invalid")?.focus();return;}
    const address=AddressForm.read();
    if(!address.state||!address.area||!address.street)return;
    const existing=user.addresses;
    const duplicate=existing.some(item=>item.state===address.state&&item.area===address.area&&item.street===address.street);
    if(duplicate){toast("This address is already saved");return;}
    try{
      user=await HerboraApi.auth.update({addresses:[...existing,address]});
      event.target.reset();
      AddressForm.fill(null);
      await listAddresses();
      toast("Address added");
    }catch(error){Swal.fire({icon:"error",title:"Unable to save address",text:error.message,confirmButtonColor:"#203b2d"});}
  });

  const confirmBox=title=>Swal.fire({icon:"question",title,showCancelButton:true,confirmButtonText:"Yes",cancelButtonText:"Keep it",confirmButtonColor:"#203b2d"});

  page.addEventListener("click",async event=>{
    const remove=event.target.closest("[data-delete]");
    if(remove&&(await confirmBox("Remove this saved address?")).isConfirmed){
      try {
        user=await HerboraApi.auth.update({addresses:user.addresses.filter((address)=>String(address.id)!==String(remove.dataset.delete))});
        await listAddresses();
        toast("Address removed");
      } catch(error) {
        Swal.fire({icon:"error",title:"Unable to remove address",text:error.message||"Please try again.",confirmButtonColor:"#203b2d"});
      }
    }
    if(event.target.closest("#logout")&&(await confirmBox("Log out of Herbora?")).isConfirmed){
      await HerboraApi.auth.logout();
      location.href="index.html";
    }
  });
})();