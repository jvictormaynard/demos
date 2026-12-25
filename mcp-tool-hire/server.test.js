import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createServer } from "./server.js";
import { createShop } from "./shop.js";

const T0 = Date.parse("2027-03-01T09:00:00Z");
async function open(options) {
  let clock = T0;
  const shop = createShop({ now: () => clock });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "1" });
  await Promise.all([createServer(shop, options).connect(a), client.connect(b)]);
  const call = async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); return { error: !!r.isError, text: r.content[0].text, data: r.structuredContent }; };
  return { shop, client, call, wait: (min) => (clock += min * 60000) };
}
const cutter = { tool_id: "tile-cutter", from: "2027-03-08", to: "2027-03-10", customer: "Ana Brandt" };

test("lists five tools for staff and marks which ones only read", async () => {
  const { client } = await open({ staff: true });
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => [t.name, t.annotations.readOnlyHint]), [["find_tools", true], ["quote_hire", true], ["prepare_booking", false], ["confirm_booking", false], ["late_returns", true]]);
});
test("customers do not get the tool with other people's names", async () => {
  const { client, call } = await open();
  assert.equal((await client.listTools()).tools.some((t) => t.name === "late_returns"), false);
  const r = await call("late_returns").catch((e) => ({ error: true, text: e.message }));
  assert.equal(r.error, true); assert.doesNotMatch(r.text, /Haddad/);
});
test("finds by need and counts tools that are out", async () => {
  const { call } = await open();
  const r = await call("find_tools", { query: "cutting bathroom tiles", from: "2027-03-02", to: "2027-03-03" });
  assert.equal(r.data.tools[0].tool_id, "tile-cutter");
  assert.equal(r.data.tools[0].free, 1);
});
test("charges the weekly price when it is cheaper", async () => {
  const { call } = await open();
  const q = async (to) => (await call("quote_hire", { tool_id: "tile-cutter", from: "2027-03-08", to })).data.hire_eur;
  assert.deepEqual([await q("2027-03-10"), await q("2027-03-13"), await q("2027-03-14"), await q("2027-03-15")], [114, 152, 152, 190]);
});
test("a draft books nothing", async () => {
  const { call, shop } = await open();
  const before = shop.list().length;
  const d = await call("prepare_booking", cutter);
  assert.match(d.text, /Not booked yet/);
  assert.match(d.data.status, /not held/); // some clients pass only the data to the model
  assert.equal(shop.list().length, before);
});
test("confirming twice books once", async () => {
  const { call, shop } = await open();
  const before = shop.list().length, { data } = await call("prepare_booking", cutter);
  const one = await call("confirm_booking", { draft_id: data.draft_id }), two = await call("confirm_booking", { draft_id: data.draft_id });
  assert.equal(one.data.booking_id, two.data.booking_id);
  assert.equal(two.data.already_confirmed, true);
  assert.equal(shop.list().length, before + 1);
});
test("two drafts for the last one: the second confirm is refused", async () => {
  const { call } = await open();
  const want = { tool_id: "floor-sander", from: "2027-03-10", to: "2027-03-11" };
  const a = await call("prepare_booking", { ...want, customer: "First" }), b = await call("prepare_booking", { ...want, customer: "Second" });
  assert.equal((await call("confirm_booking", { draft_id: a.data.draft_id })).error, false);
  const r = await call("confirm_booking", { draft_id: b.data.draft_id });
  assert.equal(r.error, true);
  assert.match(r.text, /2027-03-12 to 2027-03-13/);
});
test("a draft expires", async () => {
  const { call, wait } = await open();
  const { data } = await call("prepare_booking", cutter);
  wait(16);
  assert.match((await call("confirm_booking", { draft_id: data.draft_id })).text, /expired/);
});
test("late tools are not offered", async () => {
  const { call } = await open({ staff: true });
  assert.equal((await call("late_returns")).data.late[0].days_late, 1);
  const r = await call("find_tools", { query: "breaker", from: "2027-03-01", to: "2027-03-02" });
  assert.equal(r.data.tools[0].free, 1);
});
test("refusals say what to do next", async () => {
  const { call } = await open();
  for (const [args, want] of [[{ ...cutter, tool_id: "chainsaw" }, /find_tools/], [{ ...cutter, from: "2027-02-01" }, /Today is 2027-03-01/], [{ ...cutter, to: "2027-02-30" }, /not a real date/], [{ ...cutter, to: "2027-05-01" }, /28 days/], [{ ...cutter, to: "2027-03-01" }, /before/]]) {
    const r = await call("prepare_booking", args);
    assert.equal(r.error, true); assert.match(r.text, want);
  }
  assert.equal((await call("prepare_booking", { ...cutter, quantity: 50 })).error, true);
});
test("runs over stdio", async () => {
  const client = new Client({ name: "test", version: "1" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ["stdio.js"], cwd: import.meta.dirname }));
  assert.equal((await client.listTools()).tools.length, 4);
  assert.match((await client.readResource({ uri: "toolhire://terms" })).contents[0].text, /28 days/);
  await client.close();
});
test("runs over HTTP, keeps drafts between requests and asks for the token", async (t) => {
  const p = spawn(process.execPath, ["http.js"], { cwd: import.meta.dirname, env: { ...process.env, TOOL_HIRE_TOKEN: "test-token", PORT: "0" } });
  t.after(() => p.kill());
  const url = await new Promise((ok) => p.stderr.on("data", (d) => { const m = /http\S+/.exec(d); if (m) ok(m[0]); }));
  assert.equal((await fetch(url, { method: "POST" })).status, 401);
  const client = new Client({ name: "test", version: "1" });
  await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: { authorization: "Bearer test-token" } } }));
  const d = new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10);
  const draft = await client.callTool({ name: "prepare_booking", arguments: { tool_id: "scaffold", from: d, to: d, customer: "Ana Brandt" } });
  const b = await client.callTool({ name: "confirm_booking", arguments: { draft_id: draft.structuredContent.draft_id } });
  assert.match(b.content[0].text, /^Booked/);
  await client.close();
});
