/**
 * Herbora data repository.
 * The browser adapter is temporary; the API adapter is the future PHP boundary.
 */
(() => {
  "use strict";
  const PREFIX = "herbora_";
  const VERSION_KEY = PREFIX + "schema_version";
  const VERSION = 1;
  const clone = (value) => value == null ? value : JSON.parse(JSON.stringify(value));

  const safeRead = (key, fallback) => {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value == null ? clone(fallback) : value;
    } catch { return clone(fallback); }
  };

  const safeWrite = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (error) {
      console.error("Herbora storage write failed.", error);
      throw new Error("Your browser could not save this change. Check available storage and try again.");
    }
  };

  const browserAdapter = {
    async get(key, fallback = null) { return clone(safeRead(PREFIX + key, fallback)); },
    async set(key, value) { safeWrite(PREFIX + key, value); return clone(value); },
    async remove(key) { localStorage.removeItem(PREFIX + key); return true; },
    async list(key) {
      const value = await this.get(key, []);
      return Array.isArray(value) ? value : [];
    },
    async create(key, record) {
      const records = await this.list(key);
      records.push(clone(record));
      await this.set(key, records);
      return clone(record);
    },
    async update(key, id, changes, idField = "id") {
      const records = await this.list(key);
      const index = records.findIndex((item) => String(item?.[idField]) === String(id));
      if (index < 0) throw new Error("The requested record could not be found.");
      records[index] = { ...records[index], ...clone(changes), [idField]: records[index][idField] };
      await this.set(key, records);
      return clone(records[index]);
    },
    async delete(key, id, idField = "id") {
      const records = await this.list(key);
      const next = records.filter((item) => String(item?.[idField]) !== String(id));
      await this.set(key, next);
      return next.length !== records.length;
    },
  };

  const createApiAdapter = ({ baseUrl = "api", getHeaders = () => ({}) } = {}) => {
    const request = async (path, options = {}) => {
      const response = await fetch(`${baseUrl.replace(/\/$/, "")}/${path}`, {
        credentials: "same-origin",
        headers: { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}), ...getHeaders() },
        ...options,
      });
      const payload = response.status === 204 ? null : await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.message || `Request failed (${response.status}).`);
      return payload?.data ?? payload;
    };
    return {
      get: (key, fallback = null) => request(encodeURIComponent(key)).then((value) => value ?? fallback),
      set: (key, value) => request(encodeURIComponent(key), { method: "PUT", body: JSON.stringify({ data: value }) }),
      remove: (key) => request(encodeURIComponent(key), { method: "DELETE" }),
      list: (key) => request(encodeURIComponent(key)).then((value) => Array.isArray(value) ? value : []),
      create: (key, record) => request(encodeURIComponent(key), { method: "POST", body: JSON.stringify(record) }),
      update: (key, id, changes) => request(`${encodeURIComponent(key)}/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(changes) }),
      delete: (key, id) => request(`${encodeURIComponent(key)}/${encodeURIComponent(id)}`, { method: "DELETE" }),
    };
  };

  const Repository = {
    adapter: browserAdapter,
    createApiAdapter,
    configure(adapter) {
      if (!adapter || typeof adapter.get !== "function" || typeof adapter.set !== "function") {
        throw new TypeError("A valid Herbora repository adapter is required.");
      }
      this.adapter = adapter;
    },
    get(key, fallback) { return this.adapter.get(key, fallback); },
    set(key, value) { return this.adapter.set(key, value); },
    remove(key) { return this.adapter.remove(key); },
    list(key) { return this.adapter.list(key); },
    create(key, record) { return this.adapter.create(key, record); },
    update(key, id, changes, idField) { return this.adapter.update(key, id, changes, idField); },
    delete(key, id, idField) { return this.adapter.delete(key, id, idField); },
    getSettings() { return this.get("store_settings", {}); },
    saveSettings(settings) { return this.set("store_settings", settings); },
    getCurrentUserId() { return this.get("session", null); },
    setCurrentUserId(id) { return this.set("session", id); },
    clearCurrentUserId() { return this.remove("session"); },
    ready: Promise.resolve().then(async () => {
      const stored = Number(safeRead("schema_version", 0)) || 0;
      if (stored < VERSION) safeWrite(VERSION_KEY, VERSION);
      return true;
    }),
  };

  window.HerboraRepository = Repository;
  window.HerboraStorage = Object.freeze({
    version: VERSION,
    isBrowserAdapter: true,
    adapterReady: true,
    integrationComplete: false,
    note: "Browser persistence is temporary. Configure the PHP API adapter before production.",
  });
})();
