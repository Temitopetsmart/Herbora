/* Herbora admin Phase 1: local preview only. Replace this gate with PHP sessions before launch. */
(() => {
  "use strict";

  const PREVIEW_SESSION = "herbora_admin_preview_session";
  const isDashboard = document.body.classList.contains("admin-dashboard-page");
  const isLogin = document.body.classList.contains("admin-login-page");

  const readLocal = (key, fallback) => {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      const result = value == null ? fallback : value;
      if (key === "herbora_orders" && Array.isArray(result)) return result.map((order) => HerboraContracts.orderViewModel(order));
      if (key === "herbora_bookings" && Array.isArray(result)) return result.map((booking) => HerboraContracts.bookingViewModel(booking));
      if (key === "herbora_categories" && Array.isArray(result)) return result.map((category) => HerboraContracts.categoryViewModel(category));
      if (key === "herbora_products" && Array.isArray(result)) return result.map((product) => HerboraContracts.productViewModel(product, HERBORA.categories));
      if (key === "herbora_users" && Array.isArray(result)) return result.map((user) => HerboraContracts.userViewModel(user));
      return result;
    } catch (error) {
      console.warn("Herbora preview data could not be read:", key, error);
      return fallback;
    }
  };

  if (isLogin) {
    if (sessionStorage.getItem(PREVIEW_SESSION) === "active") {
      location.replace("index.html");
      return;
    }

    const openButton = document.getElementById("openAdminPreview");
    openButton?.addEventListener("click", () => {
      sessionStorage.setItem(PREVIEW_SESSION, "active");
      location.assign("index.html");
    });
    return;
  }

  if (!isDashboard) return;

  if (sessionStorage.getItem(PREVIEW_SESSION) !== "active") {
    location.replace("login.html");
    return;
  }

  const get = (id) => document.getElementById(id);
  const setText = (id, value) => {
    const element = get(id);
    if (element) element.textContent = value;
  };

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));

  const formatMoney = (value) => {
    const amount = Number(value) || 0;
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (value, options = {}) => {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("en-NG", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Africa/Lagos",
      ...options,
    }).format(date);
  };

  const dateKey = (date) => new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Africa/Lagos",
  }).format(date);

  const safeArray = (value) => Array.isArray(value) ? value : [];
  const users = safeArray(readLocal("herbora_users", []));
  const orders = safeArray(readLocal("herbora_orders", []));
  const bookings = safeArray(readLocal("herbora_bookings", []));
  const reviews = safeArray(readLocal("herbora_reviews", []));
  const products = typeof HERBORA !== "undefined" ? safeArray(HERBORA.products) : [];

  const paidOrders = orders.filter((order) => order.paymentStatus === "paid");
  const revenue = paidOrders.reduce((total, order) => total + (Number(order.total) || 0), 0);
  const awaitingPayment = orders.filter((order) => order.paymentStatus === "pending");
  const confirmedBookings = bookings.filter((booking) => booking.status === "Confirmed");
  const pendingReviews = reviews.filter((review) => review.status === "pending");
  const unavailableProducts = products.filter((product) => !product.inStock);

  const nigeriaHour = Number(new Intl.DateTimeFormat("en-NG", {
    hour: "numeric",
    hourCycle: "h23",
    timeZone: "Africa/Lagos",
  }).format(new Date()));
  const greeting = nigeriaHour < 12 ? "morning" : nigeriaHour < 17 ? "afternoon" : "evening";
  setText("greetingPeriod", greeting);
  setText("todayLabel", formatDate(new Date(), { weekday: "short", day: "numeric", month: "long", year: "numeric" }));
  setText("adminYear", String(new Date().getFullYear()));

  setText("statRevenue", formatMoney(revenue));
  setText("statOrders", String(orders.length));
  setText("statPendingOrders", String(awaitingPayment.length));
  setText("statCustomers", String(users.length));
  setText("statProducts", String(products.length));
  setText("statAvailableProducts", String(products.length - unavailableProducts.length));
  setText("activityPendingOrders", String(awaitingPayment.length));
  setText("activityBookings", String(confirmedBookings.length));
  setText("activityReviews", String(pendingReviews.length));
  setText("activityOutOfStock", String(unavailableProducts.length));

  const userById = new Map(users.map((user) => [user.id, user]));
  const customerName = (order) => {
    const linkedUser = userById.get(order.userId);
    return linkedUser?.name || order.contact?.name || order.customerName || "Customer";
  };

  const paymentBadge = (status) => {
    const state = String(status || "unknown").toLowerCase();
    const className = state === "paid" ? "payment-paid"
      : state === "pending" ? "payment-pending"
      : state === "failed" ? "payment-failed"
      : state === "cancelled" ? "payment-cancelled"
      : "payment-cancelled";
    const label = state ? state.charAt(0).toUpperCase() + state.slice(1) : "Unknown";
    return '<span class="admin-payment-badge ' + className + '">' + escapeHtml(label) + '</span>';
  };

  const recentOrders = orders.slice().sort((a, b) =>
    new Date(b.created || 0) - new Date(a.created || 0)
  ).slice(0, 6);

  const recentOrdersTarget = get("recentOrders");
  if (recentOrdersTarget) {
    recentOrdersTarget.innerHTML = recentOrders.length
      ? recentOrders.map((order) => {
          const ref = order.ref || "—";
          const amount = Number(order.total) || 0;
          return `
            <tr>
              <td><span class="admin-order-ref">${escapeHtml(ref)}</span></td>
              <td><span class="admin-order-customer">${escapeHtml(customerName(order))}</span></td>
              <td>${escapeHtml(formatDate(order.created, { day: "numeric", month: "short" }))}</td>
              <td>${paymentBadge(order.paymentStatus)}</td>
              <td class="text-end">${escapeHtml(formatMoney(amount))}</td>
            </tr>`;
        }).join("")
      : '<tr><td colspan="5" class="admin-empty-cell">No demo orders have been placed in this browser yet. Place a test order through the storefront to see it listed here.</td></tr>';
  }

  const activeBookings = bookings
    .filter((booking) => booking.status !== "Cancelled")
    .slice()
    .sort((a, b) => {
      const aDate = new Date((a.date || "2999-12-31") + "T" + (a.time || "00:00") + ":00+01:00");
      const bDate = new Date((b.date || "2999-12-31") + "T" + (b.time || "00:00") + ":00+01:00");
      return aDate - bDate;
    })
    .slice(0, 4);

  const bookingsTarget = get("recentBookings");
  if (bookingsTarget) {
    bookingsTarget.innerHTML = activeBookings.length
      ? activeBookings.map((booking) => {
          const date = new Date((booking.date || "") + "T00:00:00Z");
          const day = Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-NG", { day: "2-digit", timeZone: "UTC" }).format(date);
          const month = Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-NG", { month: "short", timeZone: "UTC" }).format(date);
          return `
            <div class="admin-booking-row">
              <span class="admin-booking-date"><strong>${escapeHtml(day)}</strong><small>${escapeHtml(month)}</small></span>
              <span class="admin-booking-info">
                <strong>${escapeHtml(booking.name || "Customer consultation")}</strong>
                <small>${escapeHtml(booking.time || "Time not set")} WAT · ${escapeHtml(booking.type || "Session")}</small>
                <span class="admin-booking-status">${escapeHtml(booking.status || "Pending")}</span>
              </span>
            </div>`;
        }).join("")
      : '<div class="admin-empty-state"><span><i class="fa-regular fa-calendar" aria-hidden="true"></i></span><p>No demo consultations have been booked in this browser yet.</p></div>';
  }

  const chartTarget = get("salesChart");
  if (chartTarget) {
    const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      return date;
    });
    const dailySales = lastSevenDays.map((date) => {
      const key = dateKey(date);
      const value = paidOrders.reduce((sum, order) => {
        if (!order.created) return sum;
        return dateKey(new Date(order.created)) === key ? sum + (Number(order.total) || 0) : sum;
      }, 0);
      return { date, value };
    });
    const maximum = Math.max(...dailySales.map((day) => day.value), 0);
    const hasSales = maximum > 0;

    chartTarget.innerHTML = hasSales
      ? dailySales.map((day, index) => {
          const height = day.value ? Math.max(5, (day.value / maximum) * 100) : 2;
          const label = new Intl.DateTimeFormat("en-NG", { weekday: "short", timeZone: "Africa/Lagos" }).format(day.date);
          const today = index === dailySales.length - 1;
          return `
            <div class="admin-chart-day" title="${escapeHtml(label)}: ${escapeHtml(formatMoney(day.value))}">
              <div class="admin-chart-bar-wrap"><span class="admin-chart-bar ${today ? "is-today" : ""}" style="height:${height}%"></span></div>
              <small>${escapeHtml(label)}</small>
            </div>`;
        }).join("")
      : '<div class="admin-chart-empty">Paid demo sales will appear here after a test order is completed.</div>';
  }

  const toast = (message) => {
    const element = get("adminToast");
    if (!element) return;
    element.textContent = message;
    element.classList.add("is-visible");
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => element.classList.remove("is-visible"), 2800);
  };

  document.addEventListener("click", (event) => {
    const upcoming = event.target.closest("[data-upcoming]");
    if (upcoming) {
      event.preventDefault();
      toast(upcoming.dataset.upcoming + " will be developed in a later phase.");
      return;
    }

    if (event.target.closest("[data-sidebar-toggle]")) {
      document.body.classList.add("admin-sidebar-open");
      event.target.closest("[data-sidebar-toggle]").setAttribute("aria-expanded", "true");
      return;
    }

    if (event.target.closest("[data-sidebar-close]")) {
      document.body.classList.remove("admin-sidebar-open");
      document.querySelector("[data-sidebar-toggle]")?.setAttribute("aria-expanded", "false");
      return;
    }

    if (event.target.closest("#adminLogout")) {
      sessionStorage.removeItem(PREVIEW_SESSION);
      location.replace("login.html");
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("admin-sidebar-open")) {
      document.body.classList.remove("admin-sidebar-open");
      document.querySelector("[data-sidebar-toggle]")?.setAttribute("aria-expanded", "false");
    }
  });
})();
