// Fixed sums over the labelled lines. No model here, and no decision about the money: that stays with the underwriter.
export const KINDS = {
  sale: "Customer sale", own: "Own transfer", advance: "Advance received", repay: "Payment to a funder", refund: "Sale reversed",
  fee: "Overdraft fee", cost: "Business cost", other: "Other money in", unclear: "Ask someone",
};
export const application = { sales: 73600, funders: 0, daysBelowZero: 0 };
const cents = n => Math.round(n * 100);
const sum = list => list.reduce((a, l) => a + cents(l.amount), 0) / 100;

// Every line has to lead to the next balance, and the last one to the closing balance.
export function addsUp(s) {
  let b = cents(s.opening);
  for (const l of s.lines) if ((b += cents(l.amount)) !== cents(l.balance)) return { ok: false, at: l.id };
  return { ok: b === cents(s.closing), at: null };
}

export function funderName(text) {
  return text.replace(/^(ACH DB|ACH CR|WIRE IN)\s+/, "").split(/\s+/)[0];
}

export function check(s, labels) {
  const is = (...k) => s.lines.filter(l => k.includes(labels[l.id]));
  const months = [...new Set(s.lines.map(l => l.date.slice(0, 7)))], last = months.at(-1);
  const sales = is("sale", "refund"), deposits = s.lines.filter(l => l.amount > 0);
  const repay = is("repay"), funders = [...new Set(is("repay", "advance").map(l => funderName(l.text)))];
  const inLast = l => l.date.startsWith(last), lastRepay = -sum(repay.filter(inLast)), lastSales = sum(sales.filter(inLast));
  // A day counts when it closes below zero, however many lines it has
  const closing = new Map(s.lines.map(l => [l.date, l])), below = [...closing.values()].filter(l => l.balance < 0);
  const unsure = s.lines.filter(l => !labels[l.id] || labels[l.id] === "unclear");
  return {
    adds: addsUp(s), months: months.length,
    sales: { value: sum(sales) / months.length, deposits: sum(deposits) / months.length, lines: sales.map(l => l.id) },
    funders: { names: funders, lastMonth: lastRepay, share: lastSales > 0 ? lastRepay / lastSales : null, lines: is("repay", "advance").map(l => l.id) },
    below: { value: below.length, lines: [...new Set([...below, ...is("fee")])].map(l => l.id) },
    unsure: { value: unsure.length, amount: sum(unsure), lines: unsure.map(l => l.id) },
  };
}
