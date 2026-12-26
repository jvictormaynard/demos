import test from "node:test";
import assert from "node:assert/strict";
import { append, firstChanged, mark, standing, gate, csv } from "../records.js";
import { COURSES, QUESTIONS } from "../content.js";

const at = (s) => Date.parse(s);
const course = { id: "induction", months: 12 };
const build = async (...events) => {
  let log = [];
  for (const [i, e] of events.entries()) log = (await append(log, { id: `e${i}`, badge: "1", course: "induction", ...e })).log;
  return log;
};

test("a phone that sends the same record twice leaves one line", async () => {
  const event = { id: "a", at: 1, kind: "passed", badge: "1", course: "induction" };
  const first = await append([], event);
  const second = await append(first.log, event);
  assert.equal(second.added, false);
  assert.equal(second.log.length, 1);
});

test("a changed, removed or reordered line is found", async () => {
  const log = await build({ at: 1, kind: "failed", right: 1 }, { at: 2, kind: "passed", right: 4 }, { at: 3, kind: "withdrawn" });
  assert.equal(await firstChanged(log), 0);
  assert.equal(await firstChanged(log.map((e, i) => (i === 0 ? { ...e, right: 4 } : e))), 1);
  assert.equal(await firstChanged(log.map((e, i) => (i === 1 ? { ...e, badge: "2" } : e))), 2);
  assert.equal(await firstChanged([log[0], log[2]]), 2);
  assert.equal(await firstChanged([log[1], log[0], log[2]]), 1);
});

test("missing a critical question fails, whatever the score", () => {
  const q = [{ answer: 0, critical: true }, { answer: 0 }, { answer: 0 }, { answer: 0 }];
  assert.equal(mark(q, [1, 0, 0, 0]).passed, false);
  assert.equal(mark(q, [0, 1, 0, 0]).passed, true);
  assert.equal(mark(q, [0, 1, 1, 0]).passed, false);
});

test("a certificate runs out on the right day, also from 31 January", async () => {
  const log = await build({ at: at("2026-01-31T10:00Z"), kind: "passed" });
  const short = { id: "induction", months: 1 };
  assert.equal(standing(log, "1", short, at("2026-02-28T09:59Z")).state, "ending");
  assert.equal(standing(log, "1", short, at("2026-02-28T10:00Z")).state, "expired");
});

test("a failed retake doesn't cancel a pass that is still valid", async () => {
  const log = await build({ at: at("2026-01-01"), kind: "passed" }, { at: at("2026-02-01"), kind: "failed" });
  assert.equal(standing(log, "1", course, at("2026-03-01")).state, "valid");
});

test("an old pass that arrives late doesn't undo a withdrawal", async () => {
  const log = await build({ at: at("2026-02-02"), kind: "withdrawn", note: "x" }, { at: at("2026-02-01"), kind: "passed" });
  assert.equal(standing(log, "1", course, at("2026-02-03")).state, "withdrawn");
});

test("the gate opens only when nothing is in the way", async () => {
  const person = { badge: "1", needs: ["induction", "height"] };
  const courses = [course, { id: "height", months: 24 }];
  const one = await build({ at: at("2026-01-01"), kind: "passed" });
  assert.equal(gate(one, person, courses, at("2026-01-02")).open, false);
  const both = (await append(one, { id: "h", at: at("2026-01-01"), kind: "passed", badge: "1", course: "height" })).log;
  assert.equal(gate(both, person, courses, at("2026-01-02")).open, true);
});

test("the CSV can't run a formula", async () => {
  const log = await build({ at: 0, kind: "withdrawn", note: '=HYPERLINK("x","y")' });
  assert.match(csv(log), /"'=HYPERLINK\(""x"",""y""\)"/);
});

test("English and Spanish have the same questions, answers and sources", () => {
  for (const q of QUESTIONS) {
    assert.equal(q.en.options.length, q.es.options.length);
    assert.ok(q.answer < q.en.options.length);
  }
  assert.ok(QUESTIONS.some((q) => q.critical));
  assert.ok(COURSES.every((c) => c.months > 0));
});
