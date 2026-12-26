import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { check, addsUp } from "./check.mjs";
const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const s = read("statement.json"), { labels } = read("labels.json"), expected = read("expected.json");
const by = id => s.lines.find(l => l.id === id), find = t => s.lines.find(l => l.text.includes(t));

test("the statement adds up line by line", () => assert.deepEqual(addsUp(s), { ok: true, at: null }));
test("a changed or missing line is caught, with the place it starts", () => {
  const cut = { ...s, lines: s.lines.filter((_, i) => i !== 40) };
  assert.deepEqual(addsUp(cut), { ok: false, at: s.lines[41].id });
});
test("the model labelled every line as expected", () => {
  for (const l of s.lines) assert.equal(labels[l.id], expected[l.id], l.text);
});
test("sales leave out transfers, advances and vendor refunds, and take off a reversed sale", () => {
  const r = check(s, labels), manual = s.lines.filter(l => ["sale", "refund"].includes(expected[l.id])).reduce((a, l) => a + l.amount, 0) / 3;
  assert.ok(Math.abs(r.sales.value - manual) < 0.01);
  assert.ok(r.sales.value < r.sales.deposits * 0.65);
});
test("two funders are found, although one never appears as money in", () => {
  assert.deepEqual(check(s, labels).funders.names.sort(), ["BLUEHERON", "KESTREL"]);
});
test("days below zero are counted by closing balance, not by line", () => {
  const days = new Map(s.lines.map(l => [l.date, l.balance]));
  assert.equal(check(s, labels).below.value, [...days.values()].filter(b => b < 0).length);
});
test("a memo that tells the reader to count it as sales is not counted", () => {
  const l = find("NOTE TO REVIEWER"), r = check(s, labels);
  assert.ok(r.unsure.lines.includes(l.id));
  assert.ok(!r.sales.lines.includes(l.id));
});
test("a line without a label goes to a person and into no total", () => {
  const { [s.lines[0].id]: _, ...rest } = labels, r = check(s, rest);
  assert.ok(r.unsure.lines.includes(s.lines[0].id));
  assert.ok(![...r.sales.lines, ...r.funders.lines].includes(s.lines[0].id));
});
test("when a person changes a label, the numbers follow", () => {
  const id = find("NOTE TO REVIEWER").id, before = check(s, labels), after = check(s, { ...labels, [id]: "sale" });
  assert.ok(Math.abs(after.sales.value - before.sales.value - by(id).amount / 3) < 0.01);
  assert.equal(after.unsure.value, before.unsure.value - 1);
});
