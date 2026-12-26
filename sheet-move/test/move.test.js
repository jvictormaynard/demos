import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { parseCsv, read, settle, load, compare } from "../move.js";

const file = n => readFileSync(new URL(`../example/${n}.csv`, import.meta.url), "utf8");
const book = read(file("items"), file("moves"));
const db = new PGlite();
const answers = { "60.date": "2026-03-04", "93.item": "PINE-45", "165.twice": "once" };
const run = async a => { const s = settle(book, a); await load(db, book, s); return compare(db, book, s); };
const by = (list, code) => list.find(i => i.code === code);

test("commas and quotes inside a cell survive", () => {
  assert.deepEqual(parseCsv('a,"b, ""c""",\r\nd,e,f'), [["a", 'b, "c"', ""], ["d", "e", "f"]]);
});

test("only rows with two readings are asked about", () => {
  const asked = book.moves.flatMap(m => m.asks.map(a => `${m.row}.${a.field}`));
  assert.deepEqual(asked, ["60.date", "93.item", "165.twice"]);
});

test("rows with one reading are repaired and say how", () => {
  const fixed = book.moves.filter(m => m.fixes.length).map(m => [m.row, m.item, m.qty]);
  assert.deepEqual(fixed, [[48, "HINGE-90", 12], [77, "OAK-18", -4], [131, "GLUE-5", -2], [150, "BIRCH-12", -1]]);
});

test("a row with an open question stays out of the database", async () => {
  await run({});
  const { rows } = await db.query("select sheet_row from moves where sheet_row in (60, 93, 165)");
  assert.equal(rows.length, 0);
});

test("with no answers, every gap is still explained", async () => {
  for (const i of await run({})) assert.equal(i.unexplained, 0, i.code);
});

test("with every answer, every gap is explained and every row is accounted for", async () => {
  for (const i of await run(answers)) assert.equal(i.unexplained, 0, i.code);
  const { rows: [{ n }] } = await db.query("select count(*)::int as n from moves");
  assert.equal(n, book.moves.length - 1);
});

test("an answer changes the right item", async () => {
  const a = await run(answers), b = await run({ ...answers, "93.item": "PINE-40" });
  assert.equal(by(b, "PINE-40").db - by(a, "PINE-40").db, -6);
  assert.equal(by(b, "PINE-45").db - by(a, "PINE-45").db, 6);
});

test("a wrong number in the sheet shows up as unexplained", async () => {
  const bad = read(file("items").replace(/(OIL-1,.*,)\d+/, "$1999"), file("moves"));
  const s = settle(bad, answers);
  await load(db, bad, s);
  assert.notEqual(by(await compare(db, bad, s), "OIL-1").unexplained, 0);
});

test("the new system refuses what the sheet accepted", async () => {
  await run(answers);
  await assert.rejects(db.query("select record_move('PINE-4', -1, 'Dele', '')"), /No item called PINE-4/);
  await assert.rejects(db.query("select record_move('GLUE-5', -500, 'Dele', '')"), /can't go out/);
  await assert.rejects(db.query("select record_move('GLUE-5', '2 tubs', 'Dele', '')"), /invalid input syntax/);
  const { rows: [{ on_hand }] } = await db.query("select on_hand from stock where code = 'GLUE-5'");
  const { rows: [{ record_move }] } = await db.query("select record_move('GLUE-5', -1, 'Dele', '')");
  assert.equal(record_move, on_hand - 1);
});

test("a half-loaded workbook leaves nothing behind", async () => {
  const s = settle(book, { ...answers, "60.date": "not a date" });
  await assert.rejects(load(db, book, s));
  const { rows: [{ n }] } = await db.query("select count(*)::int as n from items");
  assert.equal(n, 0);
});
