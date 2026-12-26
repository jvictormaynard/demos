import { test } from "node:test";
import assert from "node:assert/strict";
import { open, as } from "../lib/db.ts";
import { answer, listDrafts, sendDraft } from "../lib/portal.ts";
import { seal, unseal } from "../lib/session.ts";

const INES = 1, MARTA = 2, COLM = 3, OSEI = 4;
const SIGN_V2 = 2, VET_TEXT = 4, SIGN_JOB = 1;

test("each client gets only their own drafts, with no filter in the query", async () => {
  const db = await open();
  const companies = async (who: number) => [...new Set((await listDrafts(db, who)).map((d) => d.company))];
  assert.deepEqual(await companies(MARTA), ["Harbour Lane Bakery"]);
  assert.deepEqual(await companies(OSEI), ["Kite & Oak Vets"]);
  assert.equal((await companies(INES)).length, 2);
});

test("asking for another client's rows by id returns nothing", async () => {
  const db = await open();
  const { rows } = await as(db, MARTA, (tx) => tx.query("select * from drafts where id = $1", [VET_TEXT]));
  assert.equal(rows.length, 0);
});

test("someone unknown sees nothing", async () => {
  const db = await open();
  assert.equal((await listDrafts(db, 999)).length, 0);
});

test("a client can't answer another client's draft", async () => {
  const db = await open();
  assert.ok((await answer(db, MARTA, VET_TEXT, true, "")).error);
  assert.equal((await listDrafts(db, OSEI))[0].approved, null);
});

test("a client can't answer in a colleague's name", async () => {
  const db = await open();
  await assert.rejects(as(db, MARTA, (tx) => tx.query("insert into answers (draft_id, person_id, approved) values ($1, $2, true)", [SIGN_V2, COLM])), { code: "42501" });
});

test("two people answer at once and only the first counts", async () => {
  const db = await open();
  const results = await Promise.all([answer(db, MARTA, SIGN_V2, true, ""), answer(db, COLM, SIGN_V2, false, "Bigger type")]);
  assert.equal(results.filter((r) => r.error).length, 1);
  assert.match(results.find((r) => r.error)!.error!, /already answered/);
});

test("a tab left open can't approve an old version", async () => {
  const db = await open();
  await answer(db, MARTA, SIGN_V2, false, "Drop the second line");
  await sendDraft(db, INES, SIGN_JOB, 2, "Bread from six.");
  await sendDraft(db, INES, SIGN_JOB, 3, "Bread from six o'clock.");
  const v3 = (await listDrafts(db, MARTA)).find((d) => d.job_id === SIGN_JOB && d.version === 3)!;
  assert.match((await answer(db, MARTA, v3.id, true, "")).error!, /newer version/);
});

test("asking for a change needs a note", async () => {
  const db = await open();
  assert.match((await answer(db, MARTA, SIGN_V2, false, "  ")).error!, /what should change/);
});

test("only the studio sends versions, and two at once don't overwrite each other", async () => {
  const db = await open();
  assert.match((await sendDraft(db, MARTA, SIGN_JOB, 2, "Mine")).error!, /Only the studio/);
  assert.deepEqual(await sendDraft(db, INES, SIGN_JOB, 2, "First"), {});
  assert.match((await sendDraft(db, INES, SIGN_JOB, 2, "Second")).error!, /just sent/);
});

test("nobody can rewrite or delete an answer", async () => {
  const db = await open();
  for (const q of ["update answers set approved = true", "delete from answers", "update drafts set body = 'x'"]) {
    await assert.rejects(as(db, INES, (tx) => tx.exec(q)), { code: "42501" });
  }
});

test("the person doesn't leak into the next transaction", async () => {
  const db = await open();
  await listDrafts(db, INES);
  const { rows } = await db.query<{ who: string; person: string }>("select current_user as who, coalesce(current_setting('app.person', true), '') as person");
  assert.equal(rows[0].who, "postgres");
  assert.equal(rows[0].person, "");
});

test("an edited cookie is refused", () => {
  assert.equal(unseal(seal(MARTA)), MARTA);
  assert.equal(unseal(seal(MARTA).replace(/^2/, "1")), null);
  assert.equal(unseal(undefined), null);
});
