/* Browser-only demo accounts. Never use this client-side flow for real customer accounts.
   Production must replace it with PHP password_hash/password_verify and secure server sessions. */
const Store = {
  read(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      const result = value == null ? fallback : value;
      if (key === "herbora_orders" && Array.isArray(result)) return result.map((order) => HerboraContracts.orderViewModel(order));
      if (key === "herbora_bookings" && Array.isArray(result)) return result.map((booking) => HerboraContracts.bookingViewModel(booking));
      if (key === "herbora_categories" && Array.isArray(result)) return result.map((category) => HerboraContracts.categoryViewModel(category));
      if (key === "herbora_products" && Array.isArray(result)) return result.map((product) => HerboraContracts.productViewModel(product, HERBORA.categories));
      if (key === "herbora_users" && Array.isArray(result)) return result.map((user) => HerboraContracts.userViewModel(user));
      if (key === "herbora_store_settings" && result && typeof result === "object") return HerboraContracts.settingsViewModel(result);
      return result;
    } catch {
      return fallback;
    }
  },
  write(key, value) {
    try {
      let persisted = value;
      if (key === "herbora_orders" && Array.isArray(value)) persisted = value.map((order) => HerboraContracts.normaliseOrderDto(order));
      if (key === "herbora_bookings" && Array.isArray(value)) persisted = value.map((booking) => HerboraContracts.normaliseBookingDto(booking));
      if (key === "herbora_categories" && Array.isArray(value)) persisted = value.map((category) => HerboraContracts.normaliseCategoryDto(category));
      if (key === "herbora_products" && Array.isArray(value)) persisted = value.map((product) => HerboraContracts.normaliseProductDto(product));
      if (key === "herbora_users" && Array.isArray(value)) persisted = value.map((user) => HerboraContracts.normaliseUserDto(user));
      if (key === "herbora_store_settings" && value && typeof value === "object") persisted = HerboraContracts.normaliseSettingsDto(value);
      localStorage.setItem(key, JSON.stringify(persisted));
      return true;
    } catch (error) {
      console.error("Herbora demo storage write failed.", error);
      throw new Error("Your browser could not save this change. Check available storage and try again.");
    }
  },
};

// Escape untrusted customer text before inserting it into HTML templates.
const esc = (text) =>
  String(text ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

const Auth = (() => {
  const USERS = "herbora_users";
  const SESSION = "herbora_session";
  const CREDENTIALS = "herbora_demo_credentials";
  const PBKDF2_ITERATIONS = 150000;
  const MAX_PASSWORD_LENGTH = 128;
  const normaliseEmail = (email) => String(email || "").trim().toLowerCase();
  const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validPhone = (phone) => /^\+?[0-9\s-]{7,16}$/.test(String(phone || "").trim());
  const readCredentials = () => {
    try {
      const value = JSON.parse(localStorage.getItem(CREDENTIALS));
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch { return {}; }
  };
  const writeCredentials = (value) => {
    try { localStorage.setItem(CREDENTIALS, JSON.stringify(value)); }
    catch { throw new Error("Your browser could not save demo sign-in data."); }
  };
  const migrateLegacyCredentials = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(USERS) || "[]");
      if (!Array.isArray(raw)) return;
      const credentials = readCredentials();
      raw.forEach((record) => {
        if (record?.id && record.salt && record.hash && !credentials[record.id]) {
          credentials[record.id] = { salt: record.salt, hash: record.hash, iterations: Number(record.hashIterations) || PBKDF2_ITERATIONS };
        }
      });
      localStorage.setItem(CREDENTIALS, JSON.stringify(credentials));
      localStorage.setItem(USERS, JSON.stringify(raw.map((record) => HerboraContracts.normaliseUserDto(record))));
    } catch (error) {
      console.warn("Legacy demo account migration could not be completed.", error);
    }
  };
  migrateLegacyCredentials();
  const users = () => {
    const records = Store.read(USERS, []);
    return Array.isArray(records) ? records.filter((item) => item && typeof item === "object") : [];
  };
  const sessionId = () => {
    try { return sessionStorage.getItem(SESSION); }
    catch { return null; }
  };
  const user = () => users().find((record) => record.id === sessionId()) || null;

  const hash = async (password, salt, iterations = PBKDF2_ITERATIONS) => {
    if (!globalThis.crypto?.subtle || !globalThis.TextEncoder) {
      throw new Error("Secure browser cryptography is unavailable. Open this preview over HTTPS or localhost.");
    }
    const key = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]
    );
    const bits = await crypto.subtle.deriveBits({
      name: "PBKDF2",
      hash: "SHA-256",
      salt: new TextEncoder().encode(salt),
      iterations,
    }, key, 256);
    return [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  };

  const mergeCart = (id) => {
    const guest = Store.read("herbora_cart", []);
    const own = Store.read("herbora_cart_" + id, []);
    const normaliseLine = (line) => {
      if (!line || !Number.isInteger(Number(line.qty)) || Number(line.qty) < 1) return null;
      const productId = String(line.productId ?? line.id ?? "").trim();
      const product = findProduct(productId);
      const variant = product?.variants?.find((item) => String(item.id) === String(line.variantId)) || product?.variants?.[0];
      if (!product || product.status === "archived" || !variant || !variant.isAvailable) return null;
      return { productId, variantId: String(variant.id), qty: Math.min(20, Number(line.qty)) };
    };
    const guestLines = Array.isArray(guest) ? guest.map(normaliseLine).filter(Boolean) : [];
    const ownLines = Array.isArray(own) ? own.map(normaliseLine).filter(Boolean) : [];
    guestLines.forEach((line) => {
      const existing = ownLines.find((item) => item.productId === line.productId && item.variantId === line.variantId);
      if (existing) existing.qty = Math.max(existing.qty, line.qty);
      else ownLines.push(line);
    });
    Store.write("herbora_cart_" + id, ownLines);
    localStorage.removeItem("herbora_cart");

    const saved = Store.read("herbora_wishlist_" + id, []);
    const guestWishes = Store.read("herbora_wishlist", []);
    const wishes = [...new Set([
      ...(Array.isArray(saved) ? saved : []),
      ...(Array.isArray(guestWishes) ? guestWishes : []),
    ].map((productId) => String(productId).trim()).filter(Boolean))];
    Store.write("herbora_wishlist_" + id, wishes);
    localStorage.removeItem("herbora_wishlist");
  };

  const start = (id) => {
    mergeCart(id);
    try { sessionStorage.setItem(SESSION, id); }
    catch { throw new Error("Your browser could not start a demo session. Please enable session storage."); }
  };

  const register = async ({ name, email, phone, password }) => {
    name = String(name || "").trim().replace(/\s+/g, " ");
    email = normaliseEmail(email);
    phone = String(phone || "").trim();
    if (name.length < 2 || name.length > 60) throw new Error("Enter a name between 2 and 60 characters.");
    if (!validEmail(email) || email.length > 120) throw new Error("Enter a valid email address.");
    if (!validPhone(phone)) throw new Error("Enter a valid phone number.");
    if (typeof password !== "string" || password.length < 8 || password.length > MAX_PASSWORD_LENGTH) {
      throw new Error("Your password must contain 8 to 128 characters.");
    }
    const currentUsers = users();
    if (currentUsers.some((u) => normaliseEmail(u.email) === email)) {
      throw new Error("An account with this email already exists.");
    }
    const id = crypto.randomUUID();
    const salt = crypto.randomUUID();
    const now = new Date().toISOString();
    const record = { id, name, email, phone, addresses: [], emailVerifiedAt: null, createdAt: now, updatedAt: now, createdBy: null, updatedBy: null };
    const savedCredentials = readCredentials();
    savedCredentials[id] = { salt, hash: await hash(password, salt), iterations: PBKDF2_ITERATIONS };
    writeCredentials(savedCredentials);
    Store.write(USERS, [...currentUsers, record]);
    start(id);
    return user();
  };

  const login = async (email, password) => {
    email = normaliseEmail(email);
    if (!validEmail(email) || typeof password !== "string" || !password || password.length > MAX_PASSWORD_LENGTH) {
      throw new Error("Email or password is incorrect.");
    }
    const found = users().find((u) => normaliseEmail(u.email) === email);
    const credential = found ? readCredentials()[found.id] : null;
    if (!found || !credential?.salt || !credential?.hash) throw new Error("Email or password is incorrect.");
    const iterations = Number(credential.iterations) || PBKDF2_ITERATIONS;
    const candidate = await hash(password, credential.salt, iterations);
    if (candidate !== credential.hash) throw new Error("Email or password is incorrect.");
    start(found.id);
    return user();
  };

  const logout = () => {
    try { sessionStorage.removeItem(SESSION); } catch (error) {
      console.warn("Could not clear the demo session.", error);
    }
  };

  const update = (changes) => {
    const current = user();
    if (!current) throw new Error("Please log in again to update your account.");
    const allowed = {};
    if (Object.hasOwn(changes || {}, "name")) {
      const name = String(changes.name || "").trim().replace(/\s+/g, " ");
      if (name.length < 2 || name.length > 60) throw new Error("Enter a name between 2 and 60 characters.");
      allowed.name = name;
    }
    if (Object.hasOwn(changes || {}, "phone")) {
      const phone = String(changes.phone || "").trim();
      if (!validPhone(phone)) throw new Error("Enter a valid phone number.");
      allowed.phone = phone;
    }
    const now = new Date().toISOString();
    allowed.updatedAt = now;
    allowed.updatedBy = current.id;
    if (Object.hasOwn(changes || {}, "addresses")) {
      if (!Array.isArray(changes.addresses) || changes.addresses.length > 20 || changes.addresses.some((address) =>
        !address || typeof address !== "object" ||
        typeof address.state !== "string" || !address.state.trim() || address.state.length > 40 ||
        typeof address.area !== "string" || !address.area.trim() || address.area.length > 60 ||
        typeof address.street !== "string" || !address.street.trim() || address.street.length > 200
      )) {
        throw new Error("The saved address list is invalid. Check the address details and try again.");
      }
      allowed.addresses = changes.addresses.map((address) => ({
        ...address,
        id: String(address.id || crypto.randomUUID()),
        createdAt: address.createdAt || now,
        updatedAt: now,
        createdBy: address.createdBy || current.id,
        updatedBy: current.id
      }));
    }
    Store.write(USERS, users().map((record) => record.id === current.id ? { ...record, ...allowed } : record));
    return user();
  };

  const safeNext = (next) =>
    /^(index|shop|product|cart|checkout|account|order|consultation|wishlist|track)\.html(\?[\w=&%-]*)?$/.test(String(next || ""))
      ? next
      : "account.html";

  const requireLogin = () => {
    const current = user();
    if (!current) {
      const here = (location.pathname.split("/").pop() || "index.html") + location.search;
      location.replace(`auth.html?next=${encodeURIComponent(safeNext(here))}`);
    }
    return current;
  };

  return { user, register, login, logout, update, safeNext, requireLogin };
})();
