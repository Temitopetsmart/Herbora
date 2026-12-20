import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("review eligibility requires a paid delivered or collected order containing the product", () => {
  const source = read("assets/js/reviews.js");
  const declaration = source.match(/const eligibleOrder = \(\) => \{[\s\S]*?\n  \};/)?.[0].replace("const eligibleOrder = ", "").replace(/;\s*$/, "");
  assert.ok(declaration, "review eligibility function should exist");

  const eligible = (order) => {
    const fn = vm.runInNewContext("(" + declaration + ")", {
      user: { id: "customer-1" },
      Orders: { forUser: () => order ? [order] : [] },
      product: { id: 7 },
    });
    return fn();
  };

  const base = { paymentStatus: "paid", items: [{ id: 7, qty: 1 }] };
  assert.equal(Boolean(eligible({ ...base, status: "Delivered" })), true);
  assert.equal(Boolean(eligible({ ...base, status: "Collected" })), true);
  assert.equal(Boolean(eligible({ ...base, paymentStatus: "pending", status: "Delivered" })), false);
  assert.equal(Boolean(eligible({ ...base, status: "Processing" })), false);
  assert.equal(Boolean(eligible({ ...base, items: [{ id: 8, qty: 1 }], status: "Delivered" })), false);
  assert.equal(Boolean(eligible(null)), false);
});

test("CSV export neutralises formula-leading values, including leading whitespace", () => {
  const source = read("assets/admin/js/operations.js");
  const declaration = source.match(/function csvCell\(value\)\{[^\n]+\}/)?.[0];
  assert.ok(declaration, "CSV cell encoder should exist");
  const csvCell = vm.runInNewContext("(" + declaration + ")");

  for (const value of ["=1+1", "+SUM(A1:A2)", "-2+3", "@SUM(A1)", "  =1+1", "\t=1+1", "\r@SUM(A1)"]) {
    assert.ok(csvCell(value).startsWith("\"'"), "formula-like value should be neutralised: " + JSON.stringify(value));
  }
  assert.equal(csvCell("Customer Name"), "\"Customer Name\"");
  assert.equal(csvCell('A "quoted" name'), "\"A \"\"quoted\"\" name\"");
});

test("account and consultation phone patterns accept ordinary Nigerian phone formats", () => {
  const expectedSource = 'pattern="\\\\+?[0-9 \\\\-]{7,16}"';
  for (const file of ["assets/js/account.js", "assets/js/consultation.js"]) {
    assert.ok(read(file).includes(expectedSource), file + " should use the corrected HTML pattern");
  }

  const phonePattern = new RegExp("\\+?[0-9 \\-]{7,16}", "v");
  assert.equal(phonePattern.test("08012345678"), true);
  assert.equal(phonePattern.test("+234 801 234 5678"), true);
  assert.equal(phonePattern.test("not-a-phone"), false);
});

test("public pages no longer expose the destructive reset-demo control", () => {
  const layout = read("assets/js/layout.js");
  assert.equal(layout.includes("resetDemo"), false);
  assert.equal(layout.includes('filter((key) => key.startsWith("herbora_"))'), false);
});

test("admin top-product report excludes unpaid and cancelled orders", () => {
  const source = read("assets/admin/js/operations.js");
  assert.ok(source.includes('paid.filter(order=>order.status!=="Cancelled")'));
  assert.ok(source.includes("function csvCell(value)"));
});

test("SweetAlert2 CDN URL is pinned and correctly formed on every HTML page", () => {
  const htmlFiles = [];
  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if ([".git", "node_modules"].includes(entry.name)) continue;
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(absolute);
      else if (entry.name.endsWith(".html")) htmlFiles.push(absolute);
    }
  };
  walk(root);

  const expected = "https://cdn.jsdelivr.net/npm/sweetalert2@11.26.25/dist/sweetalert2.all.min.js";
  let found = 0;
  for (const file of htmlFiles) {
    const source = fs.readFileSync(file, "utf8");
    if (!source.includes("sweetalert2")) continue;
    found += 1;
    assert.ok(source.includes(expected), "Missing or malformed pinned SweetAlert2 URL in " + path.relative(root, file));
    assert.equal(source.includes("sweetalert2.all.min.js.26.25"), false, "Duplicated SweetAlert2 path in " + path.relative(root, file));
  }
  assert.ok(found > 0, "At least one page should load the pinned SweetAlert2 dependency");
});

test("customer and catalogue HTML sinks escape dynamic values", () => {
  const cart = read("assets/js/cart.js");
  const checkout = read("assets/js/checkout.js");
  const product = read("assets/js/product.js");
  const shop = read("assets/js/shop.js");
  const reviews = read("assets/js/reviews.js");

  assert.ok(cart.includes('aria-label="View ${esc(p.name)}"'));
  assert.ok(cart.includes("<strong>${esc(p.name)}</strong>"));
  assert.ok(cart.includes("${esc(variant.sizeLabel || p.size)} &middot;"));
  assert.ok(cart.includes('aria-label="Remove ${esc(p.name)}"'));
  assert.ok(checkout.includes("${esc(HERBORA.config.address)}"));
  assert.ok(checkout.includes("<span>${esc(label)}</span><span>${esc(amount)}</span>"));
  assert.ok(product.includes('<img src="${esc(image.src)}"'));
  assert.ok(product.includes('src="${esc(gallery[0].src)}"'));
  assert.ok(shop.includes('<option value="${esc(c.id)}">${esc(c.name)}</option>'));
  assert.ok(reviews.includes("data-report=\"'+esc(review.id)+'\""));
});

test("sample reviews remain visible but do not affect verified customer ratings", () => {
  const source = read("assets/js/reviews.js");
  assert.ok(source.includes('const published = mine.filter(r=>r.status==="published")'));
  assert.ok(source.includes("const visible = [...samples,...published"));
  assert.ok(source.includes("Sample reviews are included for demonstration and are not verified customer testimonials."));
});
