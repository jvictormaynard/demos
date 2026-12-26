import test from "node:test";
import assert from "node:assert/strict";
import * as book from "./data.mjs";
import { checkAll, judge, lastDay, letter } from "./check.mjs";
const all = checkAll(book), row = id => all.rows.find(r => r.id === id);

test("the payment adds up to the invoices minus the deductions", () => assert.equal(all.gap, 0));
test("every dollar taken lands in one of three places", () => {
  assert.deepEqual([all.taken, all.dispute, all.owed, all.unknown], [1944.55, 855.2, 676.6, 412.75]);
});
test("a shortage is settled by the signed delivery", () => {
  assert.equal(row("1").dispute, 222);
  assert.equal(row("2").verdict, "accept");
});
test("a real shortage at the wrong price is disputed only for the difference", () => assert.equal(row("7").dispute, 28));
test("a promotion pays the agreed rate and only once", () => {
  assert.equal(row("3").dispute, 115.2);
  assert.match(row("4").why, /R-7702/);
});
test("with no document the amount stays open and nothing is claimed", () => {
  const r = judge(book.deductions[0], { ...book, deliveries: {} });
  assert.deepEqual([r.verdict, r.dispute, r.owed], ["ask", 0, 0]);
  assert.doesNotMatch(letter(r, book), /dispute/);
});
test("a truck that really was late keeps its fine", () => {
  const deliveries = { "2047": { ...book.deliveries["2047"], arrived: "2026-11-18T10:25" } };
  assert.equal(judge(book.deductions[4], { ...book, deliveries }).verdict, "accept");
});
test("the letter asks for the disputed part and gives the last day", () => {
  assert.equal(lastDay(book), "2027-01-09");
  assert.match(letter(row("3"), book), /accept \$230\.40 of it and dispute \$115\.20/);
  assert.equal(letter(row("6"), book), "");
});
