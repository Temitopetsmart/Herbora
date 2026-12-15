/* DEMO accounts kept in this browser. PHP sessions and password_hash() replace this later. */
const Store = {
  read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },
};

// Always escape anything a customer typed before putting it into HTML
const esc = (text) =>
  String(text ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

const Auth = (() => {
  const USERS = "herbora_users";
  const SESSION = "herbora_session";
  const users = () => Store.read(USERS, []);
  const user = () =>
    users().find((u) => u.id === Store.read(SESSION, null)) || null;

  const hash = async (password, salt) => {
    const encode = (s) => new TextEncoder().encode(s);
    const key = await crypto.subtle.importKey(
      "raw",
      encode(password),
      "PBKDF2",
      false,
      ["deriveBits"],
    );
    const bits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: encode(salt),
        iterations: 150000,
      },
      key,
      256,
    );
    return [...new Uint8Array(bits)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  };

  // Guest basket joins the account basket. Same product keeps the larger quantity.
  const mergeCart = (id) => {
    const guest = Store.read("herbora_cart", []);
    const own = Store.read(`herbora_cart_${id}`, []);
    guest.forEach((g) => {
      const line = own.find((i) => i.id === g.id);
      if (line) line.qty = Math.max(line.qty, g.qty);
      else own.push(g);
    });
    Store.write(`herbora_cart_${id}`, own);
    localStorage.removeItem("herbora_cart");

    const wishes = [
      ...Store.read(`herbora_wishlist_${id}`, []),
      ...Store.read("herbora_wishlist", []),
    ];
    Store.write(`herbora_wishlist_${id}`, [...new Set(wishes)]);
    localStorage.removeItem("herbora_wishlist");
  };

  const start = (id) => {
    mergeCart(id);
    Store.write(SESSION, id);
  };

  const register = async ({ name, email, phone, password }) => {
    email = email.trim().toLowerCase();
    if (users().some((u) => u.email === email))
      throw new Error("An account with this email already exists.");
    const id = crypto.randomUUID();
    const salt = crypto.randomUUID();
    const record = {
      id,
      name: name.trim(),
      email,
      phone: phone.trim(),
      salt,
      hash: await hash(password, salt),
      addresses: [],
    };
    Store.write(USERS, [...users(), record]);
    start(id);
  };

  const login = async (email, password) => {
    const found = users().find((u) => u.email === email.trim().toLowerCase());
    if (!found || found.hash !== (await hash(password, found.salt)))
      throw new Error("Email or password is incorrect.");
    start(found.id);
  };

  const logout = () => localStorage.removeItem(SESSION);

  const update = (changes) => {
    const current = user();
    if (current)
      Store.write(
        USERS,
        users().map((u) => (u.id === current.id ? { ...u, ...changes } : u)),
      );
  };

  // Only our own pages are allowed as a return address
  const safeNext = (next) =>
    /^(index|shop|product|cart|checkout|account|order|consultation|wishlist)\.html(\?[\w=&-]*)?$/.test(
      next || "",
    )
      ? next
      : "account.html";

  // Sends guests to login, then brings them back to the same page
  const requireLogin = () => {
    const current = user();
    if (!current) {
      const here =
        (location.pathname.split("/").pop() || "index.html") + location.search;
      location.replace(`auth.html?next=${encodeURIComponent(here)}`);
    }
    return current;
  };

  return { user, register, login, logout, update, safeNext, requireLogin };
})();
