import test from "node:test";
import assert from "node:assert/strict";
import * as data from "./data.mjs";
import { apply, build } from "./report.mjs";
const books = { deals: data.deals, orders: data.orders, payments: data.payments };
const r = build(books), row = (k, b = r) => b.rows.find(x => x.key === k);
const change = k => row(k).issues.find(i => i.change).change;

test("the three totals come from the three lists", () => {
  assert.deepEqual(r.totals, { deal: 16430, order: 10621, paid: 9501 });
});
test("a row where all three agree has nothing to do", () => assert.equal(row("#5012").issues.length, 0));
test("a discount in the shop becomes a proposed amount in the CRM", () => assert.deepEqual(change("#5015").set, { amount: 1701 }));
test("a missing order number is found by e-mail", () => assert.deepEqual(change("#5017").set, { order: "#5017" }));
test("two deals with the same e-mail are left for a person", () => {
  const twin = { ...books, deals: [...books.deals, { ...books.deals[2], id: "D-399" }] };
  assert.equal(row("#5017", build(twin)).issues[0].kind, "ask");
  assert.equal(row("#5017", build(twin)).issues[0].change, undefined);
});
test("one order registered twice offers both removals and picks neither", () => {
  assert.deepEqual(change("#5019").map(c => c.id), ["D-315", "D-316"]);
});
test("a refund counts in the order and in the money", () => {
  assert.deepEqual([row("#5023").order, row("#5023").paid], [585, 585]);
});
test("a shipped order with half the money is flagged", () => assert.match(row("#5019").issues.at(-1).text, /\$1,120 is missing, and the order shipped/));
test("a won deal with no order gets a message for the rep, not a change", () => {
  const i = row("D-319").issues[0];
  assert.equal(i.change, undefined);
  assert.match(i.message, /Marcus.*\$5,200/);
});
test("an approved change applied twice gives the same books", () => {
  const once = apply(books, change("#5024"));
  assert.deepEqual(apply(once, change("#5024")), once);
  assert.equal(row("#5024", build(once)).issues.length, 0);
});
test("building the report changes nothing", () => {
  const before = JSON.stringify(books); build(books); assert.equal(JSON.stringify(books), before);
});
test("after every approval, only the money and the missing order are left", () => {
  let b = books;
  for (const k of ["#5015", "#5017", "#5021", "#5023", "#5024"]) b = apply(b, change(k));
  b = apply(b, change("#5019")[1]);
  const end = build(b);
  assert.deepEqual(end.rows.filter(x => x.issues.length).map(x => x.key), ["#5019", "D-319"]);
  assert.equal(end.totals.deal - end.totals.order, 5200);
});
