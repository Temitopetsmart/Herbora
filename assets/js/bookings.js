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
  const saveOne = (b) =>
    Store.write(KEY, [...all().filter((x) => x.ref !== b.ref), b]);
  const today = () =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(
      new Date(),
    );

  const openDay = (date) => {
    if (typeof date !== "string" || !/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) return false;
    const parsed = new Date(date + "T00:00:00Z");
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return false;
    const ahead = (Date.parse(date) - Date.parse(today())) / 86400000;
    return (
      ahead >= 0 &&
      ahead <= Consult.daysAhead &&
      Consult.days.includes(new Date(date).getUTCDay())
    );
  };

  const available = (date, time, ownRef) =>
    openDay(date) &&
    Consult.times.includes(time) &&
    Date.parse(`${date}T${time}:00+01:00`) > Date.now() &&
    !all().some(
      (b) =>
        b.ref !== ownRef &&
        b.date === date &&
        b.time === time &&
        (b.status === "Confirmed" ||
          (b.status === "Awaiting payment" && Date.now() < b.holdUntil)),
    );

  const find = (ref, userId) =>
    all().find((b) => b.ref === ref && b.userId === userId) || null;
  const forUser = (userId) =>
    all()
      .filter((b) => b.userId === userId)
      .reverse();

  const create = (userId, { type, date, time, name, phone, reason }) => {
    const cleanName = String(name || "").trim().replace(/\s+/g, " ");
    const cleanPhone = String(phone || "").trim();
    const cleanReason = String(reason || "").trim();
    if (!userId || !Consult.types[type] || !available(date, time)) return null;
    if (cleanName.length < 2 || cleanName.length > 60 || !/^\+?[0-9\s-]{7,16}$/.test(cleanPhone) || cleanReason.length < 5 || cleanReason.length > 300) return null;
    // Starting a new booking releases this customer's unpaid one
    forUser(userId)
      .filter((b) => b.status === "Awaiting payment")
      .forEach((b) =>
        saveOne({ ...b, status: "Cancelled", paymentStatus: "cancelled" }),
      );
    const { fee, minutes } = Consult.types[type];
    const booking = {
      ref: `HC-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 4)}`.toUpperCase(),
      userId,
      type,
      date,
      time,
      minutes,
      fee,
      name: cleanName,
      phone: cleanPhone,
      reason: cleanReason,
      status: fee ? "Awaiting payment" : "Confirmed",
      paymentStatus: fee ? "pending" : "not required",
      holdUntil: Date.now() + Consult.holdMinutes * 60000,
    };
    saveOne(booking);
    return booking;
  };

  const pay = (ref, userId, outcome) => {
    const b = find(ref, userId);
    if (!b || b.status !== "Awaiting payment" || !["paid", "failed", "cancelled"].includes(outcome)) return b;
    if (outcome === "paid") {
      const free = available(b.date, b.time, b.ref);
      Object.assign(
        b,
        free
          ? { status: "Confirmed", paymentStatus: "paid" }
          : { status: "Cancelled", paymentStatus: "failed" },
      );
    } else {
      b.paymentStatus = outcome;
      if (outcome === "cancelled") b.status = "Cancelled";
    }
    saveOne(b);
    return b;
  };

  const cancel = (ref, userId) => {
    const b = find(ref, userId);
    if (b) saveOne({ ...b, status: "Cancelled" });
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