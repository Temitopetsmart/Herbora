/* Calendar, booking form, simulated payment and confirmation */
(() => {
  const page = document.getElementById("consultPage");
  const params = new URLSearchParams(location.search);
  const ref = params.get("ref");
  const confirmBox = (title) =>
    Swal.fire({
      icon: "question",
      title,
      showCancelButton: true,
      confirmButtonText: "Yes",
      cancelButtonText: "No",
      confirmButtonColor: "#153D2C",
    });
  const line = (label, value) =>
    `<div class="d-flex justify-content-between gap-3"><span>${label}</span><span class="text-end">${value}</span></div>`;

  /* ----- One booking ----- */
  if (ref) {
    const user = Auth.requireLogin();
    if (!user) return;

    const show = () => {
      const b = Bookings.find(ref, user.id);
      if (!b) {
        page.innerHTML = `<div class="empty"><h1 class="h3">Booking not found</h1><a class="btn btn-herb px-4" href="consultation.html">Book a consultation</a></div>`;
        return;
      }
      const waiting = b.status === "Awaiting payment";
      const confirmed = b.status === "Confirmed";
      page.innerHTML = `
        <div class="summary narrow">
          <h1 class="h3 text-center">${confirmed ? "Your consultation is booked" : waiting ? "Complete your payment" : "Booking cancelled"}</h1>
          ${line("Booking reference", `<strong>${b.ref}</strong>`)}
          ${line("Type", Consult.types[b.type].name)}
          ${line("When", `${prettyDate(b.date)}, ${b.time} (WAT)`)}
          ${line("Length", `${b.minutes} minutes`)}
          ${line("Fee", b.fee ? money(b.fee) : "Free")}
          ${line("Booking status", b.status)}
          ${line("Payment status", b.paymentStatus)}
          <hr>
          ${
            waiting
              ? `
            <p class="meta text-center">Simulated payment. No money moves. Your slot is held for ${Consult.holdMinutes} minutes.</p>
            <button class="btn btn-herb w-100 mb-2" data-pay="paid">Simulate successful payment</button>
            <button class="btn btn-outline-herb w-100 mb-2" data-pay="failed">Simulate failed payment</button>
            <button class="btn btn-link link-herb w-100" data-pay="cancelled">Cancel payment</button>`
              : ""
          }
          ${
            confirmed
              ? `
            <button class="btn btn-herb w-100 mb-2" data-whatsapp><i class="fa-brands fa-whatsapp"></i> Continue on WhatsApp</button>
            <button class="btn btn-link link-herb w-100" data-cancel>Cancel booking</button>`
              : ""
          }
          <a class="btn btn-outline-herb w-100 mt-2" href="${confirmed || waiting ? "account.html" : "consultation.html"}">${confirmed || waiting ? "My account" : "Choose another time"}</a>
        </div>`;
    };

    page.addEventListener("click", async (e) => {
      const pay = e.target.closest("[data-pay]");
      if (pay) {
        Bookings.pay(ref, user.id, pay.dataset.pay);
        show();
      }

      // The link is only built for a confirmed booking
      if (
        e.target.closest("[data-whatsapp]") &&
        Bookings.find(ref, user.id)?.status === "Confirmed"
      ) {
        if (Consult.whatsapp) {
          window.open(
            `https://wa.me/${Consult.whatsapp}?text=${encodeURIComponent(`Hello, my booking reference is ${ref}`)}`,
            "_blank",
            "noopener",
          );
        } else {
          Swal.fire({
            icon: "info",
            title: "WhatsApp number not set",
            text: "The business number will be added once supplied.",
            confirmButtonColor: "#153D2C",
          });
        }
      }

      if (
        e.target.closest("[data-cancel]") &&
        (await confirmBox("Cancel this booking?")).isConfirmed
      ) {
        Bookings.cancel(ref, user.id);
        show();
      }
    });
    show();
    return;
  }

  /* ----- New booking ----- */
  const user = Auth.user();
  const pad = (n) => String(n).padStart(2, "0");
  const state = {
    type: params.get("type") === "paid" ? "paid" : "free",
    date: "",
    time: "",
    month: Bookings.today().slice(0, 7),
  };

  // Restore the choice made before logging in
  const date = params.get("date");
  const time = (params.get("time") || "").replace(/^(\d\d)(\d\d)$/, "$1:$2");
  if (date && Bookings.openDay(date)) {
    state.date = date;
    state.month = date.slice(0, 7);
    if (Bookings.available(date, time)) state.time = time;
  }

  page.innerHTML = `
    <header class="section-head">
      <h1>Book a consultation</h1>
      <p>Get help understanding our products before you buy.</p>
    </header>
    <p class="note mb-4">This is product guidance, not a medical diagnosis. It does not replace a qualified healthcare professional. Fees and times shown are samples.</p>
    <div class="row gy-4 gx-lg-5">
      <div class="col-lg-6">
        <h2 class="h4">1. Choose a session</h2>
        <div class="d-flex flex-wrap gap-2 mb-4">
          ${Object.entries(Consult.types)
            .map(
              ([key, t]) => `
            <label class="choice"><input class="form-check-input" type="radio" name="type" value="${key}" ${key === state.type ? "checked" : ""}>
              ${t.name}: ${t.minutes} min, ${t.fee ? money(t.fee) : "no charge"}</label>`,
            )
            .join("")}
        </div>
        <h2 class="h4">2. Pick a date</h2>
        <div id="calendar"></div>
        <h2 class="h4 mt-4">3. Pick a time <span class="meta">(Nigerian time)</span></h2>
        <div id="slots" class="d-flex flex-wrap gap-2"></div>
      </div>
      <div class="col-lg-6">
        <form class="summary" id="bookingForm" novalidate>
          <h2 class="h4">4. Your details</h2>
          <label class="form-label" for="name">Full name</label>
          <input class="form-control mb-3" id="name" required maxlength="60" value="${esc(user?.name)}">
          <label class="form-label" for="phone">WhatsApp phone number</label>
          <input class="form-control mb-3" id="phone" type="tel" required pattern="\\+?[0-9 \\-]{7,16}" value="${esc(user?.phone)}">
          <label class="form-label" for="reason">What would you like help with?</label>
          <textarea class="form-control mb-3" id="reason" rows="3" required maxlength="300"></textarea>
          <p class="meta" id="chosen" aria-live="polite"></p>
          <button class="btn btn-herb w-100">${user ? "Book appointment" : "Log in to book"}</button>
        </form>
      </div>
    </div>`;

  const $ = (id) => document.getElementById(id);

  function draw() {
    const [y, m] = state.month.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const start = Bookings.today().slice(0, 7);
    const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
    const lastDay = new Date(
      Date.parse(Bookings.today()) + Consult.daysAhead * 86400000,
    )
      .toISOString()
      .slice(0, 7);

    $("calendar").innerHTML = `
      <div class="d-flex justify-content-between align-items-center mb-2">
        <button type="button" class="icon-btn" data-month="-1" aria-label="Previous month" ${state.month <= start ? "disabled" : ""}><i class="fa-solid fa-chevron-left"></i></button>
        <strong>${first.toLocaleDateString("en-NG", { month: "long", year: "numeric", timeZone: "UTC" })}</strong>
        <button type="button" class="icon-btn" data-month="1" aria-label="Next month" ${next > lastDay ? "disabled" : ""}><i class="fa-solid fa-chevron-right"></i></button>
      </div>
      <div class="calendar">
        ${["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => `<small>${d}</small>`).join("")}
        ${"<span></span>".repeat(first.getUTCDay())}
        ${Array.from({ length: count }, (_, i) => {
          const value = `${state.month}-${pad(i + 1)}`;
          return `<button type="button" data-date="${value}" class="${value === state.date ? "active" : ""}" ${Bookings.openDay(value) ? "" : "disabled"}>${i + 1}</button>`;
        }).join("")}
      </div>`;

    $("slots").innerHTML = state.date
      ? Consult.times
          .map(
            (t) =>
              `<button type="button" class="slot ${t === state.time ? "active" : ""}" data-time="${t}" ${Bookings.available(state.date, t) ? "" : "disabled"}>${t}</button>`,
          )
          .join("")
      : `<p class="meta">Choose a date first.</p>`;

    $("chosen").textContent = state.time
      ? `Selected: ${prettyDate(state.date)} at ${state.time}`
      : "No time selected yet.";
  }

  page.addEventListener("click", (e) => {
    const month = e.target.closest("[data-month]");
    if (month) {
      const [y, m] = state.month.split("-").map(Number);
      state.month = new Date(
        Date.UTC(y, m - 1 + Number(month.dataset.month), 1),
      )
        .toISOString()
        .slice(0, 7);
    }
    const day = e.target.closest("[data-date]");
    if (day) {
      state.date = day.dataset.date;
      state.time = "";
    }
    const slot = e.target.closest("[data-time]");
    if (slot) state.time = slot.dataset.time;
    if (month || day || slot) draw();
  });

  page.addEventListener("change", (e) => {
    if (e.target.name === "type") state.type = e.target.value;
  });

  $("bookingForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const warn = (title) =>
      Swal.fire({ icon: "error", title, confirmButtonColor: "#153D2C" });
    if (!state.time) return warn("Choose a date and time");

    if (!Auth.user()) {
      const back = `consultation.html?type=${state.type}&date=${state.date}&time=${state.time.replace(":", "")}`;
      location.href = `auth.html?next=${encodeURIComponent(back)}`;
      return;
    }

    const form = e.target;
    if (!form.checkValidity() || !$("reason").value.trim()) {
      form.classList.add("was-validated");
      return;
    }

    const booking = Bookings.create(Auth.user().id, {
      type: state.type,
      date: state.date,
      time: state.time,
      name: $("name").value.trim(),
      phone: $("phone").value.trim(),
      reason: $("reason").value.trim(),
    });
    if (!booking) {
      state.time = "";
      draw();
      return warn("That time was just taken");
    }
    location.href = `consultation.html?ref=${booking.ref}`;
  });

  draw();
})();
