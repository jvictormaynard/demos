// The page runs the same server as Node does, with an in-memory connection instead of stdio or HTTP.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "./server.js";
import { createShop, addDays } from "./shop.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const shop = createShop();
const [a, b] = InMemoryTransport.createLinkedPair();
const client = new Client({ name: "demo-page", version: "1.0.0" });
await Promise.all([createServer(shop, { staff: true }).connect(a), client.connect(b)]);
const { tools } = await client.listTools();
const t = shop.today();
const nice = (d) => new Date(d + "T12:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
let draft = null;

const cutter = { tool_id: "tile-cutter", from: addDays(t, 4), to: addDays(t, 6), quantity: 1 };
const steps = [
  ["What cuts big tiles?", () => ["find_tools", { query: "cut big tiles", from: cutter.from, to: cutter.to }]],
  ["Prepare two cutters for Ana", () => ["prepare_booking", { ...cutter, quantity: 2, customer: "Ana Brandt" }]],
  ["Ana says yes", () => ["confirm_booking", { draft_id: draft }]],
  ["The yes arrives twice", () => ["confirm_booking", { draft_id: draft }]],
  ["Now someone else wants one", () => ["prepare_booking", { ...cutter, customer: "Omar Reis" }]],
];

function board(mark) {
  const days = Array.from({ length: 14 }, (_, i) => addDays(t, i));
  const all = days.map((d) => new Map(shop.find({ query: "", from: d, to: d }).map((x) => [x.tool_id, x])));
  const head = el("tr", {}, el("th", { scope: "col", textContent: "Free each day" }), ...days.map((d) => el("th", { scope: "col", title: nice(d) }, el("span", { textContent: nice(d).slice(0, 2) }), String(+d.slice(8)))));
  $("board").replaceChildren(el("thead", {}, head), el("tbody", {}, ...[...all[0].values()].map((x) => el("tr", {}, el("th", { scope: "row", textContent: x.name.split(",")[0] }), ...days.map((d, i) => {
    const free = all[i].get(x.tool_id).free;
    return el("td", { textContent: free, className: (free ? "" : "none ") + (mark && mark.tool_id === x.tool_id && d >= mark.from && d <= mark.to ? "mark" : "") });
  })))));
}

async function run(name, args) {
  let r;
  try { r = await client.callTool({ name, arguments: args }); } catch (e) { r = { isError: true, content: [{ type: "text", text: e.message }] }; }
  if (name === "prepare_booking" && !r.isError) draft = r.structuredContent.draft_id;
  const li = el("li", { className: r.isError ? "refused" : "" },
    el("p", { className: "call" }, el("b", { textContent: name }), " " + Object.entries(args).map(([k, v]) => `${k}: ${v}`).join(", ")),
    el("p", { className: "reply", textContent: r.content[0].text }),
    el("details", {}, el("summary", { textContent: "Full reply" }), el("pre", { tabIndex: 0, textContent: JSON.stringify(r, null, 2) })));
  $("log").prepend(li);
  $("empty").hidden = true;
  board(name === "confirm_booking" && !r.isError && !r.structuredContent.already_confirmed ? r.structuredContent : null);
  return r;
}

const buttons = steps.map(([label, make], i) => {
  const btn = el("button", { type: "button", disabled: i > 0 }, el("span", { textContent: i + 1 }), label);
  btn.onclick = async () => { btn.disabled = true; await run(...make()); btn.className = "done"; const next = buttons[i + 1]; if (next) { next.disabled = false; next.focus(); } else $("again").hidden = false; };
  return btn;
});
$("steps").append(...buttons.map((x) => el("li", {}, x)));
$("again").onclick = () => location.reload();

// The form is drawn from each tool's own input schema, the way a client sees it.
const pick = $("tool"), fields = $("fields");
pick.append(...tools.map((x) => el("option", { value: x.name, textContent: x.name })));
const example = { query: "patio", from: addDays(t, 2), to: addDays(t, 3), tool_id: "plate-compactor", customer: "Ana Brandt", quantity: 1 };
function draw() {
  const tool = tools.find((x) => x.name === pick.value);
  $("about").textContent = tool.description;
  fields.replaceChildren(...Object.entries(tool.inputSchema.properties ?? {}).map(([k, s]) => {
    const input = el("input", { name: k, value: k === "draft_id" ? draft ?? "" : example[k] ?? "", type: s.type === "integer" ? "number" : "text", autocomplete: "off" });
    return el("label", {}, el("span", { textContent: k }), input);
  }));
}
pick.onchange = draw;
$("own").ontoggle = draw;
draw();
$("form").onsubmit = async (e) => {
  e.preventDefault();
  const args = {};
  for (const i of fields.querySelectorAll("input")) if (i.value !== "") args[i.name] = i.type === "number" ? Number(i.value) : i.value;
  await run(pick.value, args);
};
board();
