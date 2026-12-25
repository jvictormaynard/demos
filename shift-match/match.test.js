// Run with: node --test shift-match/match.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const { SHIFTS, VETS, blocked, match, message } = require("./match.js");
const shift = (id) => SHIFTS.find((s) => s.id === id);
const names = (r) => r.list.map((m) => m.vet.id);

test("an expired licence stays out for every setting", () => {
  for (let pay = 0; pay < 4; pay++) for (let drive = 0; drive < 4; drive++) for (let known = 0; known < 4; known++)
    for (const s of SHIFTS) assert.ok(!names(match(s, VETS, { pay, drive, known })).includes("bright"));
});
test("a licence that ends on the day of the shift still counts", () => {
  const vet = { ...VETS[0], licence: shift("harrow").date };
  assert.equal(blocked(shift("harrow"), vet), null);
});
test("missing skill, day off and nights each give their own reason", () => {
  const why = (s, id) => blocked(shift(s), VETS.find((v) => v.id === id));
  assert.match(why("harrow", "hale"), /small animals or surgery/);
  assert.match(why("harrow", "novak"), /away/);
  assert.match(blocked({ ...shift("pier"), skills: ["small animals"] }, VETS.find((v) => v.id === "lindqvist")), /nights/);
});
test("everyone is either listed or left out with a reason", () => {
  for (const s of SHIFTS) {
    const r = match(s, VETS, { pay: 2, drive: 2, known: 1 });
    assert.equal(r.list.length + r.out.length, VETS.length);
    assert.ok(r.list.length > 1);
    assert.ok(r.out.every((o) => o.because));
  }
});
test("changing what matters changes the order", () => {
  const s = shift("harrow");
  assert.equal(names(match(s, VETS, { pay: 0, drive: 3, known: 0 }))[0], "lindqvist");
  assert.equal(names(match(s, VETS, { pay: 0, drive: 0, known: 3 }))[0], "okafor");
});
test("the draft admits when the pay or the drive is off", () => {
  const m = (s, id) => match(shift(s), VETS, { pay: 1, drive: 1, known: 1 }).list.find((x) => x.vet.id === id);
  assert.match(message(shift("harrow"), m("harrow", "lindqvist")), /usually ask for \$760/);
  assert.match(message(shift("dunmore"), m("dunmore", "novak")), /60 minutes/);
});
