import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { extensions } from "../extensions.js";
import { check, load, statements } from "../check.js";

const ext = await extensions(new URL("../node_modules/@electric-sql/pglite/dist", import.meta.url).href);
async function run(sql) {
  const pg = await PGlite.create({ extensions: ext });
  const failed = await load(pg, sql);
  return { failed, ...(await check(pg)) };
}
const open = (r) => r.found.filter((f) => f.level === "open").map((f) => f.title);
const TABLE = "create table public.orders (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users, total int); alter table public.orders enable row level security;";

test("finds the seven mistakes in the example", async () => {
  const r = await run(readFileSync(new URL("../example.sql", import.meta.url), "utf8"));
  assert.deepEqual(r.failed, []);
  assert.deepEqual(open(r).sort(), [
    "A user can change their own role and credits",
    "A user can hand their row in bookings to someone else",
    "Any signed-in user can read, add, change and delete every row in invoices",
    "Anyone on the internet can read, add, change and delete every row in messages",
    "The view customer_totals goes around the rules of invoices and profiles",
    "Users can give themselves access to bookings",
  ]);
  assert.ok(r.found.some((f) => f.title === "Anyone on the internet can call add_credits()"));
});

test("the suggested fixes close what they were suggested for", async () => {
  const source = readFileSync(new URL("../example.sql", import.meta.url), "utf8");
  const first = await run(source);
  const again = await run(`${source}\n${first.found.map((f) => f.fix ?? "").join("\n")}`);
  // The rule that trusts user_metadata needs a decision from a person, so it stays.
  assert.deepEqual(open(again), ["Users can give themselves access to bookings"]);
});

test("says nothing about a schema where each person only reaches their own rows", async () => {
  const r = await run(`${TABLE} create policy a on orders for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
    create view public.my_orders with (security_invoker = on) as select * from orders;
    create function public.mine() returns bigint language sql security definer set search_path = '' as $$ select count(*) from public.orders where user_id = auth.uid() $$;`);
  assert.deepEqual(r.found, []);
});

test("a permission somebody took away is not reported", async () => {
  const r = await run(`-- PostgreSQL database dump\ncreate table public.secrets (id int); grant all on table public.secrets to service_role;`);
  assert.deepEqual(open(r), []);
});

test("without row level security, signed-in users still count when anon is shut out", async () => {
  const r = await run("create table public.notes (id int); revoke all on public.notes from anon;");
  assert.deepEqual(open(r), ["Any signed-in user can read, add, change and delete every row in notes"]);
});

test("a restrictive policy alone opens nothing", async () => {
  const r = await run(`${TABLE} create policy a on orders as restrictive for all to public using (true);`);
  assert.deepEqual(open(r), []);
});

test("migrations in the wrong order, common extensions and embeddings still load", async () => {
  const r = await run(`create policy a on public.docs for select using (auth.uid() = owner);
    alter table public.docs enable row level security;
    create table public.docs (id uuid primary key default uuid_generate_v4(), owner uuid, email citext, embedding vector(1536));
    create index on public.docs using hnsw (embedding vector_cosine_ops);
    create extension if not exists vector; create extension if not exists citext with schema extensions; create extension if not exists "uuid-ossp" with schema extensions;`);
  assert.deepEqual(r.failed, []);
  assert.equal(r.policies, 1);
});

test("a statement that doesn't run is listed, not hidden", async () => {
  const r = await run("create table public.a (id int); create table public.b (id nothing_like_this);");
  assert.equal(r.failed.length, 1);
  assert.match(r.failed[0].why, /nothing_like_this/);
});

test("splits on the right semicolons", () => {
  assert.equal(statements(`create function f() returns int language plpgsql as $x$ begin; return 1; end $x$; -- a; b
    insert into t values ('it''s; fine', E'a\\'; b'); /* c; */ select ";" from t`).length, 3);
});
