import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const source = fs.readFileSync(path.join(root, "assets/js/core/contracts.js"), "utf8");
const context = { window: {} };
vm.runInNewContext(source, context);
const contracts = context.window.HerboraContracts;

test("legacy order and payment labels map to canonical status codes", () => {
  assert.equal(contracts.normaliseOrderStatus("Awaiting payment"), "pending_payment");
  assert.equal(contracts.normaliseOrderStatus("Shipped"), "dispatched");
  assert.equal(contracts.normaliseOrderStatus("Out for delivery"), "out_for_delivery");
  assert.equal(contracts.orderStatusLabel("ready_for_pickup"), "Ready for pickup");
  assert.equal(contracts.normalisePaymentStatus("Paid"), "paid");
  assert.equal(contracts.normalisePaymentStatus("not required"), "not_required");
  assert.equal(contracts.paymentStatusLabel("partially_refunded"), "Partially refunded");
  assert.equal(contracts.normaliseReviewStatus("Published"), "published");
});

test("money converts between naira display values and integer kobo", () => {
  assert.equal(contracts.toMinorUnits(4500), 450000);
  assert.equal(contracts.toMinorUnits("125.50"), 12550);
  assert.equal(contracts.fromMinorUnits(450000), 4500);
  assert.equal(contracts.fromMinorUnits(12550), 125.5);
  assert.equal(contracts.toMinorUnits("invalid"), null);
  assert.equal(contracts.toMinorUnits(null), null);
  assert.equal(contracts.fromMinorUnits(null), null);
  assert.equal(contracts.fromMinorUnits(1.5), null);
  assert.match(contracts.formatMoneyMinor(450000), /4,500/);
});

test("timestamps normalise to UTC and legacy review dates parse explicitly", () => {
  assert.equal(contracts.toIsoUtc("2026-12-20T12:00:00+01:00"), "2026-12-20T11:00:00.000Z");
  assert.equal(contracts.legacyDateToIso("20/12/2026"), "2026-12-20T00:00:00.000Z");
  assert.equal(contracts.legacyDateToIso("31/02/2026"), null);
  assert.equal(contracts.legacyDateToIso("Sample date"), null);
});

test("Lagos consultation slots convert to UTC", () => {
  assert.equal(contracts.lagosDateTimeToIso("2026-12-21", "09:00"), "2026-12-21T08:00:00.000Z");
  assert.equal(contracts.lagosDateTimeToIso("2026-12-21", "25:00"), null);
  assert.equal(contracts.lagosDateTimeToIso("2026-02-31", "09:00"), null);
});
