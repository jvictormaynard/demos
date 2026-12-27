// Compares the CRM, the shop and the payments. It only proposes: nothing changes until apply() runs with an approved change.
export const usd = n => (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US");
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
export const day = d => new Date(d + "T00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
const net = o => o.total - o.refunded;

export function build({ deals, orders, payments }) {
  const rows = [], used = new Set();
  const paidFor = o => sum(payments.filter(p => p.order === o.name), p => p.amount);

  for (const o of orders) {
    const linked = deals.filter(d => d.order === o.name);
    // Without an order number, the same e-mail only counts when it points to a single deal.
    const byMail = linked.length ? [] : deals.filter(d => !d.order && d.email === o.email);
    const found = linked.length ? linked : byMail.length === 1 ? byMail : [];
    found.forEach(d => used.add(d.id));
    const d = found[0], paid = paidFor(o), issues = [];

    if (byMail.length > 1) {
      byMail.forEach(x => used.add(x.id));
      issues.push({ kind: "ask", text: `${byMail.length} deals share this e-mail. Someone has to say which one is order ${o.name}.` });
    } else if (!d) issues.push({ kind: "crm", text: "The shop has an order and the CRM has no deal.",
      change: { type: "create", deal: { id: "new " + o.name, name: "Shop order from " + o.email, rep: "", stage: "Won", amount: net(o), order: o.name, email: o.email }, label: `Create a won deal for ${usd(net(o))}` } });
    else {
      if (found.length > 1) issues.push({ kind: "crm", text: `${found.map(x => `${x.rep} (${x.id})`).join(" and ")} both registered this order, so it counts ${found.length === 2 ? "twice" : found.length + " times"}.`, ask: "Who closed it?",
        change: found.map(x => ({ type: "drop", id: x.id, label: `Remove ${x.rep}'s ${x.id}` })) });
      const set = {};
      if (!d.order) set.order = o.name;
      if (d.stage !== "Won") set.stage = "Won";
      if (d.amount !== net(o)) set.amount = net(o);
      const why = [
        set.stage && `The deal is still in ${d.stage}, but the order was placed.`,
        set.order && `The deal has no order number. Order ${o.name} has the same e-mail.`,
        set.amount !== undefined && `The deal says ${usd(d.amount)}. The order is ${usd(net(o))}${o.note ? ` (${o.note})` : ""}.`,
      ].filter(Boolean);
      if (why.length) issues.push({ kind: "crm", text: why.join(" "),
        change: { type: "set", id: d.id, set, label: "Update " + d.id + ": " + Object.entries(set).map(([k, v]) => `${k} ${k === "amount" ? usd(v) : v}`).join(", ") } });
    }
    if (paid !== net(o)) issues.push({ kind: "money", text: paid < net(o)
      ? `${usd(net(o) - paid)} is missing${o.shipped ? `, and the order shipped on ${day(o.shipped)}` : ""}.`
      : `${usd(paid - net(o))} more came in than the order asks for.` });
    rows.push({ key: o.name, who: d?.name ?? o.email, deal: sum(found.filter(x => x.stage === "Won"), x => x.amount), order: net(o), paid, issues, found, source: o,
      paidLines: payments.filter(p => p.order === o.name) });
  }
  for (const d of deals.filter(d => !used.has(d.id) && d.stage === "Won"))
    rows.push({ key: d.id, who: d.name, deal: d.amount, order: 0, paid: 0, found: [d], source: null, paidLines: [],
      issues: [{ kind: "ask", text: d.order ? `Order ${d.order} isn't in the shop.` : `Marked as won, and the shop has no order.`, ask: `Message for ${d.rep}`,
        message: `Hi ${d.rep}, ${d.id} (${d.name}) is marked as won for ${usd(d.amount)}, but I can't find the order in the shop. Was it placed under another e-mail, or should the deal go back a stage?` }] });

  return { rows, totals: { deal: sum(rows, r => r.deal), order: sum(rows, r => r.order), paid: sum(rows, r => r.paid) }, open: rows.filter(r => r.issues.length).length };
}

// Returns new books. Applying the same change twice gives the same result.
export function apply(books, change) {
  let deals = books.deals;
  if (change.type === "set") deals = deals.map(d => d.id === change.id ? { ...d, ...change.set } : d);
  if (change.type === "drop") deals = deals.filter(d => d.id !== change.id);
  if (change.type === "create" && !deals.some(d => d.order === change.deal.order)) deals = [...deals, change.deal];
  return { ...books, deals };
}
