import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ShopError } from "./shop.js";

const date = z.string().describe("YYYY-MM-DD");
const toolId = z.string().describe("Id from find_tools, for example tile-cutter");
const hire = {
  tool_id: toolId,
  from: date.describe("Pick-up day, YYYY-MM-DD"),
  to: date.describe("Return day, YYYY-MM-DD, counted as a hire day"),
  quantity: z.number().int().min(1).max(4).default(1),
};
const priced = {
  tool_id: z.string(), name: z.string(), from: z.string(), to: z.string(), days: z.number(), quantity: z.number(),
  hire_eur: z.number(), deposit_eur: z.number(),
};
const READ = { readOnlyHint: true, openWorldHint: false };

export const TERMS = `Hire terms
- The return day counts as a hire day. Seven days cost the weekly price.
- Hire and deposit are paid at pick-up. The deposit is returned with the tool.
- Longest hire: 28 days. Longer ones go through the shop.
- Changes and cancellations are made by a person at the shop.`;

// `staff` adds the tool that shows customers' names. The customer's assistant never sees it in the list.
export function createServer(shop, { staff = false } = {}) {
  const server = new McpServer(
    { name: "tool-hire", version: "1.0.0" },
    { instructions: `You help customers of a tool hire shop. Prices are in euros. Today is ${shop.today()}. Never call confirm_booking until the customer has seen the draft from prepare_booking and said yes. You cannot change or cancel bookings; the shop does that.` },
  );

  // A refusal goes back as a tool error with the next step, so the model can recover instead of guessing.
  const answer = (say, run) => async (input) => {
    try {
      const data = run(input);
      return { content: [{ type: "text", text: say(data) }], structuredContent: data };
    } catch (error) {
      if (!(error instanceof ShopError)) throw error;
      return { isError: true, content: [{ type: "text", text: `${error.message} ${error.next}` }] };
    }
  };

  server.registerTool("find_tools", {
    title: "Find tools",
    description: "Search the shop's tools and see how many are free for the whole period. Leave the query empty to list everything.",
    inputSchema: { query: z.string().max(120).default("").describe("What the customer needs, in English"), from: hire.from, to: hire.to },
    outputSchema: { tools: z.array(z.object({ tool_id: z.string(), name: z.string(), free: z.number(), day_eur: z.number(), week_eur: z.number(), deposit_eur: z.number() })) },
    annotations: READ,
  }, answer(({ tools }) => tools.length ? tools.map((x) => `${x.name} (${x.tool_id}): ${x.free} free, €${x.day_eur} a day, €${x.week_eur} a week`).join("\n") : "No tool matches. Try other words, or an empty query to see everything.", (i) => ({ tools: shop.find(i) })));

  server.registerTool("quote_hire", {
    title: "Quote a hire",
    description: "Work out the price for a tool and dates. Saves nothing and does not check whether the tool is free.",
    inputSchema: hire, outputSchema: priced, annotations: READ,
  }, answer((q) => `${q.quantity} × ${q.name}, ${q.days} days: €${q.hire_eur} plus €${q.deposit_eur} deposit.`, (i) => shop.quote(i)));

  server.registerTool("prepare_booking", {
    title: "Prepare a booking",
    description: "Check stock and write a draft with the final price. The tool is NOT booked or held yet. Read the draft to the customer and ask for a yes.",
    inputSchema: { ...hire, customer: z.string().trim().min(2).max(80).describe("Name for the booking") },
    outputSchema: { draft_id: z.string(), ...priced, customer: z.string(), status: z.string(), payment: z.string(), expires_at: z.string() },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, answer((d) => `Draft ${d.draft_id} for ${d.customer}: ${d.quantity} × ${d.name}, ${d.from} to ${d.to}, €${d.hire_eur} plus €${d.deposit_eur} deposit, paid at pick-up. Not booked yet, and not held. Ask the customer to confirm.`, (i) => shop.prepare(i)));

  server.registerTool("confirm_booking", {
    title: "Confirm a booking",
    description: "Turn a draft into a booking, only after the customer said yes to it. Calling it twice with the same draft does not book twice.",
    inputSchema: { draft_id: z.string().describe("Id from prepare_booking") },
    outputSchema: { booking_id: z.string(), tool_id: z.string(), name: z.string(), from: z.string(), to: z.string(), quantity: z.number(), customer: z.string(), hire_eur: z.number(), deposit_eur: z.number(), already_confirmed: z.boolean() },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, answer((b) => b.already_confirmed ? `${b.booking_id} was already confirmed. Nothing was booked twice.` : `Booked: ${b.booking_id}, ${b.quantity} × ${b.name}, ${b.from} to ${b.to}, for ${b.customer}.`, (i) => shop.confirm(i)));

  if (staff) server.registerTool("late_returns", {
    title: "Late returns",
    description: "List tools that should be back already, with the customer's name.",
    outputSchema: { late: z.array(z.object({ booking_id: z.string(), name: z.string(), quantity: z.number(), customer: z.string(), due: z.string(), days_late: z.number() })) },
    annotations: READ,
  }, answer(({ late }) => late.length ? late.map((x) => `${x.booking_id}: ${x.quantity} × ${x.name}, ${x.customer}, due ${x.due}, ${x.days_late} days late`).join("\n") : "Nothing is late.", () => ({ late: shop.late() })));

  server.registerResource("terms", "toolhire://terms", { title: "Hire terms", mimeType: "text/plain" }, async (uri) => ({ contents: [{ uri: uri.href, mimeType: "text/plain", text: TERMS }] }));
  return server;
}
