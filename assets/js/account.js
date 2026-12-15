/* My account: details, saved addresses, order history */
(() => {
  let user = Auth.requireLogin();
  if (!user) return;
  const page = document.getElementById("accountPage");
  const toast = (title) =>
    Swal.fire({
      toast: true,
      position: "bottom-end",
      icon: "success",
      title,
      showConfirmButton: false,
      timer: 1800,
    });

  page.innerHTML = `
    <header class="section-head"><h1>My account</h1><p>${esc(user.email)}</p></header>
    <div class="row gy-4 gx-lg-5">
      <div class="col-lg-5">
        <form class="summary mb-4" id="profileForm">
          <h2 class="h4">My details</h2>
          <label class="form-label" for="name">Full name</label>
          <input class="form-control mb-3" id="name" required maxlength="60" value="${esc(user.name)}">
          <label class="form-label" for="phone">Phone number</label>
          <input class="form-control mb-3" id="phone" type="tel" required pattern="\\+?[0-9 \\-]{7,16}" value="${esc(user.phone)}">
          <button class="btn btn-herb me-2">Save</button>
          <button class="btn btn-outline-herb" type="button" id="logout">Log out</button>
        </form>
        <form class="summary" id="addressForm">
          <h2 class="h4">Saved addresses</h2>
          <div id="addressList"></div>
          <h3 class="mt-3">Add an address</h3>
          ${AddressForm.html()}
          <button class="btn btn-herb mt-3">Add address</button>
        </form>
      </div>
      <div class="col-lg-7">
        ${bookingList(user.id)}
        <h2 class="h4">My orders</h2>
        ${
          Orders.forUser(user.id)
            .map(
              (o) => `
          <a class="order-row" href="order.html?ref=${o.ref}">
            <span><strong>${o.ref}</strong><br><span class="meta">${new Date(o.created).toLocaleDateString("en-NG")} &middot; ${o.status}</span></span>
            <strong>${money(o.total)}</strong>
          </a>`,
            )
            .join("") ||
          `<p class="meta">No orders yet. <a class="link-herb" href="shop.html">Start shopping</a></p>`
        }
      </div>
    </div>`;

  AddressForm.bind();

  const listAddresses = () => {
    user = Auth.user();
    document.getElementById("addressList").innerHTML =
      user.addresses
        .map(
          (a, i) => `
      <div class="d-flex justify-content-between gap-2 border-bottom py-2">
        <span>${addressText(a)}</span>
        <button class="btn btn-sm btn-link link-herb" type="button" data-delete="${i}">Delete</button>
      </div>`,
        )
        .join("") || `<p class="meta">None saved yet.</p>`;
  };
  listAddresses();

  document.getElementById("profileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    Auth.update({
      name: document.getElementById("name").value.trim(),
      phone: document.getElementById("phone").value.trim(),
    });
    toast("Details saved");
  });

  document.getElementById("addressForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const address = AddressForm.read();
    if (!address.area || !address.street) return;
    Auth.update({ addresses: [...Auth.user().addresses, address] });
    AddressForm.fill(null);
    listAddresses();
    toast("Address added");
  });

  const confirmBox = (title) =>
    Swal.fire({
      icon: "question",
      title,
      showCancelButton: true,
      confirmButtonText: "Yes",
      confirmButtonColor: "#153D2C",
    });

  page.addEventListener("click", async (e) => {
    const del = e.target.closest("[data-delete]");
    if (del && (await confirmBox("Delete this address?")).isConfirmed) {
      Auth.update({
        addresses: Auth.user().addresses.filter(
          (_, i) => i !== Number(del.dataset.delete),
        ),
      });
      listAddresses();
    }
    if (
      e.target.closest("#logout") &&
      (await confirmBox("Log out?")).isConfirmed
    ) {
      Auth.logout();
      location.href = "index.html";
    }
  });
})();
