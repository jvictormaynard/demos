const test = require("node:test"), assert = require("node:assert/strict");
const { MONTHS, CLIENTS, build, report } = require("./data.js");

for (const c of CLIENTS) {
  const rows = build(c);
  test(`${c.name}: every number adds up to its rows`, () => {
    for (const m of MONTHS) {
      const r = report(c, rows, m);
      assert.equal(r.total + r.repeats, r.rows.length);
      assert.equal(r.total, r.rows.filter((l) => !l.repeat).length);
    }
  });
  test(`${c.name}: same rows on every load`, () => assert.deepEqual(build(c), rows));
}
test("a gap in call tracking is reported, and no cost per lead is shown for that month", () => {
  const c = CLIENTS.find((x) => x.gap), rows = build(c), r = report(c, rows, "2026-11");
  assert.equal(r.missing, true);
  assert.ok(r.lines.every((l) => l.each === null));
  assert.equal(rows.leads.filter((l) => l.type === "Call" && l.date >= c.gap.from && l.date <= c.gap.to).length, 0);
  assert.equal(report(c, rows, "2026-10").missing, false);
});
