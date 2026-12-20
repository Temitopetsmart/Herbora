/* Consultation settings and rules. Stands in for the server. */
const Consult = {
  whatsapp: "", // business number, e.g. "234XXXXXXXXXX" once supplied
  days: [1, 2, 3, 4, 5], // Monday to Friday
  times: ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00"],
  daysAhead: 30,
  holdMinutes: 10, // how long an unpaid slot is reserved
  types: {
    free: { name: "Free consultation", minutes: 15, fee: 0 },
    paid: { name: "Paid consultation", minutes: 30, fee: 5000 },
  },
};

/* Phase 5 admin preview settings override the demo consultation defaults. */
(() => {
  try {
    const saved = JSON.parse(localStorage.getItem("herbora_store_settings"));
    if (!saved || typeof saved !== "object") return;
    if (Array.isArray(saved.consultDays)) {
      const days = [...new Set(saved.consultDays.map(Number).filter(day => Number.isInteger(day) && day >= 0 && day <= 6))];
      if (days.length) Consult.days = days;
    }
    if (Array.isArray(saved.consultTimes)) {
      const times = [...new Set(saved.consultTimes.filter(time => typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)))].sort();
      if (times.length) Consult.times = times;
    }
    if (Number.isFinite(Number(saved.daysAhead)) && Number(saved.daysAhead) >= 1 && Number(saved.daysAhead) <= 90) {
      Consult.daysAhead = Number(saved.daysAhead);
    }
    if (Number.isFinite(Number(saved.paidFee)) && Number(saved.paidFee) >= 0) {
      Consult.types.paid.fee = Number(saved.paidFee);
    }
    const whatsapp = String(saved.whatsapp || "").replace(/\D/g, "");
    if (/^\d{10,15}$/.test(whatsapp)) Consult.whatsapp = whatsapp;
  } catch (error) {
    console.warn("Herbora consultation settings could not be loaded.", error);
  }
})();

const Bookings = (() => {
  const KEY = "herbora_bookings";
  const all = () => {
    const records = Store.read(KEY, []);
    return Array.isArray(records) ? records.filter((booking) => booking && typeof booking === "object") : [];
  };
  const saveOne = (booking) => {
    const ref = booking.ref || booking.publicRef;
    Store.write(KEY, [...all().filter((item) => item.ref !== ref), booking]);
  };
  const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

  const openDay = (date) => {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsed = new Date(date + "T00:00:00Z");
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return false;
    const ahead = (Date.parse(date) - Date.parse(today())) / 86400000;
    return ahead >= 0 && ahead <= Consult.daysAhead && Consult.days.includes(new Date(date).getUTCDay());
  };

  const available = (date, time, ownRef) =>
    openDay(date) &&
    Consult.times.includes(time) &&
    Date.parse(date + "T" + time + ":00+01:00") > Date.now() &&
    !all().some((booking) => {
      const status = booking.statusCode || HerboraContracts.normaliseConsultationStatus(booking.status);
      return booking.ref !== ownRef && booking.date === date && booking.time === time &&
        (status === "confirmed" || (status === "held" && Date.now() < booking.holdUntil));
    });

  const find = (ref, userId) =>
    all().find((booking) => booking.ref === ref && booking.userId === String(userId)) || null;
  const forUser = (userId) =>
    all().filter((booking) => booking.userId === String(userId))
      .sort((a, b) => Date.parse(b.createdAt || b.created || 0) - Date.parse(a.createdAt || a.created || 0));

  const create = (userId, { type, date, time, name, phone, reason }) => {
    const cleanName = String(name || "").trim().replace(/\s+/g, " ");
    const cleanPhone = String(phone || "").trim();
    const cleanReason = String(reason || "").trim();
    const startsAt = HerboraContracts.lagosDateTimeToIso(date, time);
    if (!userId || !Consult.types[type] || !startsAt || !available(date, time)) return null;
    if (cleanName.length < 2 || cleanName.length > 60 || !/^\+?[0-9\s-]{7,16}$/.test(cleanPhone) || cleanReason.length < 5 || cleanReason.length > 300) return null;

    const now = new Date().toISOString();
    forUser(userId).filter((booking) => booking.statusCode === "held").forEach((booking) =>
      saveOne({ ...booking, status: "Cancelled", statusCode: "cancelled", holdExpiresAt: null, holdUntil: 0, updatedAt: now, updated: now })
    );

    const currentUser = Auth.user();
    const { fee, minutes } = Consult.types[type];
    const feeMinor = HerboraContracts.toMinorUnits(fee) ?? 0;
    const paymentStatus = fee ? "pending" : "not_required";
    const booking = {
      id: crypto.randomUUID(),
      publicRef: "BC-" + crypto.randomUUID().replaceAll("-", "").slice(0, 20).toUpperCase(),
      userId: String(userId),
      type,
      startsAt,
      timeZone: "Africa/Lagos",
      durationMinutes: minutes,
      feeMinor,
      status: fee ? "held" : "confirmed",
      paymentStatus,
      payment: { provider: null, providerReference: null, amountMinor: feeMinor, currency: "NGN", status: paymentStatus, paidAt: null },
      holdExpiresAt: fee ? new Date(Date.now() + Consult.holdMinutes * 60000).toISOString() : null,
      contact: { name: cleanName, email: currentUser?.email || null, phone: cleanPhone },
      reason: cleanReason,
      createdAt: now,
      updatedAt: now,
      createdBy: String(userId),
      updatedBy: null
    };
    const view = HerboraContracts.bookingViewModel(booking);
    saveOne(view);
    return view;
  };

  const pay = (ref, userId, outcome) => {
    const booking = find(ref, userId);
    if (!booking || booking.statusCode !== "held" || !["paid", "failed", "cancelled"].includes(outcome)) return booking;
    const now = new Date().toISOString();
    if (outcome === "paid" && available(booking.date, booking.time, booking.ref)) {
      booking.statusCode = "confirmed";
      booking.status = "Confirmed";
      booking.paymentStatus = "paid";
      booking.payment = { ...booking.payment, status: "paid", paidAt: now };
    } else {
      booking.statusCode = "cancelled";
      booking.status = "Cancelled";
      booking.paymentStatus = "failed";
      booking.payment = { ...booking.payment, status: "failed", paidAt: null };
    }
    booking.holdExpiresAt = null;
    booking.holdUntil = 0;
    booking.updatedAt = now;
    booking.updated = now;
    saveOne(booking);
    return booking;
  };

  const cancel = (ref, userId) => {
    const booking = find(ref, userId);
    if (!booking) return null;
    const now = new Date().toISOString();
    booking.statusCode = "cancelled";
    booking.status = "Cancelled";
    booking.holdExpiresAt = null;
    booking.holdUntil = 0;
    booking.updatedAt = now;
    booking.updated = now;
    saveOne(booking);
    return booking;
  };

  return { today, openDay, available, create, pay, cancel, find, forUser };
})();

const prettyDate = (date) =>
  new Date(date).toLocaleDateString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/* Used on the account dashboard */
const bookingList = (userId) => {
  const bookings = Bookings.forUser(userId);
  return bookings.length
    ? '<div class="account-bookings-list">' + bookings.map((booking) => `
        <article class="account-booking-card">
          <span class="account-booking-icon"><i class="fa-regular fa-calendar-check"></i></span>
          <div class="account-booking-info">
            <strong>${esc(booking.ref)}</strong>
            <small>${prettyDate(booking.date)} · ${esc(booking.time)} WAT</small>
            <span class="account-booking-status">${esc(booking.status)}</span>
          </div>
          <a href="consultation.html?ref=${encodeURIComponent(booking.ref)}" aria-label="View booking details"><i class="fa-solid fa-arrow-right"></i></a>
        </article>`).join("") + '</div>'
    : '<div class="account-empty-state"><i class="fa-regular fa-calendar"></i><p>No consultations booked yet.</p><a class="btn btn-outline-herb btn-sm" href="consultation.html">Book a session</a></div>';
};