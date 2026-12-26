import test from "node:test";
import assert from "node:assert/strict";
import * as data from "./data.mjs";
import { check, freeVillas } from "./check.mjs";

const on = (d, change = {}) => check({ ...data, ...change }, d);
const kinds = list => list.map(f => f.id);

test("17 June: the whole list, worst first", () => {
  assert.deepEqual(kinds(on("2027-06-17")), ["double-B-1112", "turnover-B-1077", "turnover-B-1085", "refund-B-1099", "payment-B-1090", "transfer-B-1090", "ids-B-1112"]);
});
test("a double booking keeps whoever booked first and offers a villa that is free and big enough", () => {
  const f = on("2027-06-17").find(f => f.kind === "double");
  assert.match(f.why, /^Okafor booked first\. La Limonaia is free/);
  const booked = data.bookings.find(b => b.id === "B-1112");
  for (const v of freeVillas(data, booked)) {
    assert.ok(v.sleeps >= booked.people);
    assert.ok(!data.bookings.some(b => b.status === "confirmed" && b.villa === v.id && b.from < booked.to && booked.from < b.to));
  }
});
test("with no free villa it says so and doesn't invent an offer", () => {
  const f = on("2027-06-17", { villas: data.villas.map(v => v.id === "limonaia" || v.id === "torre" ? { ...v, sleeps: 2 } : v) }).find(f => f.kind === "double");
  assert.match(f.why, /No other villa is free/);
  assert.doesNotMatch(f.message, /offer/);
});
test("leaving and arriving on the same day is not a double booking", () => {
  assert.ok(!on("2027-06-17").some(f => f.kind === "double" && f.villa === "olmo"));
});
test("a turnover with exactly enough hours is fine", () => {
  const villas = data.villas.map(v => v.id === "olmo" ? { ...v, cleanHours: 5 } : v);
  assert.ok(!on("2027-06-17", { villas }).some(f => f.id === "turnover-B-1077"));
});
test("missing money and IDs only become work five days before arrival", () => {
  assert.ok(!on("2027-06-14").some(f => f.id === "payment-B-1090"));
  assert.ok(on("2027-06-15").some(f => f.id === "payment-B-1090"));
});
test("a cancelled booking never blocks a villa, and its refund stays on the list until it's paid", () => {
  assert.ok(freeVillas(data, { villa: "olmo", people: 12, from: "2027-06-18", to: "2027-06-20" }).some(v => v.id === "torre"));
  const payments = data.payments.map(p => p.booking === "B-1099" ? { ...p, refunded: 3000 } : p);
  assert.ok(!on("2027-06-17", { payments }).some(f => f.kind === "refund"));
});
test("a confirmed booking the payment provider doesn't know is shown, not skipped", () => {
  const payments = data.payments.filter(p => p.booking !== "B-1085");
  assert.ok(on("2027-06-17", { payments }).some(f => f.id === "payment-B-1085" && f.message === null));
});
test("every finding names at least two records", () => {
  for (const f of on("2027-06-17")) assert.ok(f.records.length >= 2, f.id);
});
