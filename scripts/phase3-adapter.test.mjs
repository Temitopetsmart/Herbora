import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("storefront and admin controllers do not access browser storage directly", () => {
  const controllers = [
    "assets/js/data.js",
    "assets/js/product.js",
    "assets/js/shop.js",
    "assets/js/reviews.js",
    "assets/js/consultation.js",
    "assets/admin/js/admin.js",
    "assets/admin/js/catalogue.js",
    "assets/admin/js/orders.js",
    "assets/admin/js/customer-services.js",
    "assets/admin/js/operations.js",
  ];
  for (const file of controllers) {
    assert.doesNotMatch(read(file), /\blocalStorage\s*\./, file + " must use HerboraApi instead of localStorage");
  }
});

test("catalogue-dependent controllers await asynchronous API bootstrap", () => {
  for (const file of [
    "assets/js/product.js",
    "assets/js/shop.js",
    "assets/js/reviews.js",
    "assets/js/consultation.js",
    "assets/admin/js/admin.js",
    "assets/admin/js/orders.js",
    "assets/admin/js/customer-services.js",
    "assets/admin/js/operations.js",
  ]) {
    assert.match(read(file), /await HerboraApi\.bootstrap\(\)/, file + " must wait for catalogue/settings bootstrap");
  }
});

test("admin write flows await adapter persistence", () => {
  const orders = read("assets/admin/js/orders.js");
  const services = read("assets/admin/js/customer-services.js");
  const operations = read("assets/admin/js/operations.js");
  assert.match(orders, /await HerboraApi\.admin\.orders\.updateStatus/);
  assert.match(services, /await HerboraApi\.admin\.write/);
  assert.match(operations, /await HerboraApi\.admin\.write/);
});

test("admin pages load the order domain service before admin data bootstrap", () => {
  const pages = [
    "admin/access.html", "admin/categories.html", "admin/consultations.html",
    "admin/customers.html", "admin/index.html", "admin/orders.html",
    "admin/products.html", "admin/reports.html", "admin/reviews.html", "admin/settings.html"
  ];
  for (const file of pages) {
    const source = read(file);
    const apiIndex = source.indexOf("../assets/js/api.js");
    const ordersIndex = source.indexOf("../assets/js/orders.js");
    const adminIndex = source.indexOf("../assets/admin/js/admin.js");
    assert.ok(apiIndex >= 0 && ordersIndex > apiIndex && adminIndex > ordersIndex, file + " must load API, Orders, then admin bootstrap");
  }
});
