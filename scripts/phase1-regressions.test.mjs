import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("review eligibility requires a paid delivered or collected order containing the product", async () => {
  const source = read("assets/js/reviews.js");
  const declaration = source.match(/const eligibleOrder = async \(\) => \{[\s\S]*?\n  \};/)?.[0].replace("const eligibleOrder = ", "").replace(/;\s*$/, "");
  assert.ok(declaration, "review eligibility function should exist");

  const eligible = async (order) => {
    const fn = vm.runInNewContext("(" + declaration + ")", {
      user: { id: "customer-1" },
      HerboraApi: { orders: { mine: async () => order ? [order] : [] } },
      product: { id: 7 },
    });
    return fn();
  };

  const base = { paymentStatus: "paid", items: [{ id: 7, qty: 1 }] };
  assert.equal(Boolean(await eligible({ ...base, status: "Delivered" })), true);
  assert.equal(Boolean(await eligible({ ...base, status: "Collected" })), true);
  assert.equal(Boolean(await eligible({ ...base, paymentStatus: "pending", status: "Delivered" })), false);
  assert.equal(Boolean(await eligible({ ...base, status: "Processing" })), false);
  assert.equal(Boolean(await eligible({ ...base, items: [{ id: 8, qty: 1 }], status: "Delivered" })), false);
  assert.equal(Boolean(await eligible(null)), false);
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
