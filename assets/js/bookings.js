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

const Bookings = (() => {
  const KEY = "herbora_bookings";
  const all = () => Store.read(KEY, []);
  const saveOne = (b) =>
    Store.write(KEY, [...all().filter((x) => x.ref !== b.ref), b]);
  const today = () =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(
      new Date(),
    );

  const openDay = (date) => {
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
    if (!Consult.types[type] || !available(date, time)) return null;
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
      name,
      phone,
      reason,
      status: fee ? "Awaiting payment" : "Confirmed",
      paymentStatus: fee ? "pending" : "not required",
      holdUntil: Date.now() + Consult.holdMinutes * 60000,
    };
    saveOne(booking);
    return booking;
  };

  const pay = (ref, userId, outcome) => {
    const b = find(ref, userId);
    if (!b || b.status !== "Awaiting payment") return b;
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