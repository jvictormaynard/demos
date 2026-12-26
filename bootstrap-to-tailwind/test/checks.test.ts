import assert from "node:assert/strict";
import test from "node:test";
import { clock, problems, toVtt } from "../src/checks.ts";
import { CUES, type Cue } from "../src/film.ts";

const cue = (change: Partial<Cue> = {}): Cue => ({ id: 1, start: 0, end: 4, source: "Hi", target: "Bom dia", approved: false, ...change });
const rules = (a: Cue, b?: Cue) => problems(a, b).map((problem) => problem.rule);

test("a good caption has no problems", () => assert.deepEqual(rules(cue(), cue({ id: 2, start: 4 })), []));
test("only spaces is an empty translation", () => assert.deepEqual(rules(cue({ target: " \n " })), ["empty"]));
test("exactly on the reading limit passes, one more character does not", () => {
  assert.deepEqual(rules(cue({ end: 2, target: "a".repeat(34) })), []);
  assert.deepEqual(rules(cue({ end: 2, target: "a".repeat(35) })), ["speed"]);
});
test("a line break is not counted as reading", () => assert.deepEqual(rules(cue({ end: 2, target: `${"a".repeat(17)}\n${"a".repeat(17)}` })), []));
test("long lines and a third line are caught", () => {
  assert.deepEqual(rules(cue({ target: "a".repeat(43) })), ["line"]);
  assert.deepEqual(rules(cue({ target: "a\nb\nc" })), ["lines"]);
});
test("touching the next caption is fine, running into it is not", () => {
  assert.deepEqual(rules(cue(), cue({ id: 2, start: 4 })), []);
  assert.deepEqual(rules(cue({ end: 4.1 }), cue({ id: 2, start: 4 })), ["overlap"]);
});
test("the clock never shows sixty seconds", () => {
  assert.equal(clock(59.96), "1:00.0");
  assert.equal(clock(65.2), "1:05.2");
});
test("the exported file skips empty captions and escapes markup", () => {
  const file = toVtt([cue({ target: "a < b & c" }), cue({ id: 2, target: "" })]);
  assert.equal(file, "WEBVTT\n\n1\n00:00:00.000 --> 00:00:04.000\na &lt; b &amp; c\n");
});
test("the sample film has exactly four captions to fix", () => {
  assert.deepEqual(CUES.filter((c, i) => problems(c, CUES[i + 1]).length).map((c) => c.id), [3, 5, 8, 10]);
});
