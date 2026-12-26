// Compares each deduction with the invoice, the signed delivery and the agreement.
// Money is counted in whole cents. A missing document never counts as proof for either side.
const cents = n => Math.round(n * 100);
export const usd = n => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const day = s => new Date(s + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export function judge(d, { invoices, deliveries, agreement, earlier }) {
  const inv = invoices[d.invoice], del = deliveries[d.invoice];
  const out = (owed, why, proof) => {
    const dispute = cents(d.amount) - cents(owed);
    return { ...d, owed, dispute: Math.max(0, dispute) / 100, unknown: 0, verdict: dispute <= 0 ? "accept" : "dispute", why, proof };
  };
  const ask = (why, need) => ({ ...d, owed: 0, dispute: 0, unknown: d.amount, verdict: "ask", why, need, proof: [] });

  if (!d.invoice || !inv) return ask("No invoice and no reason given, so there is nothing to check it against.", "the invoice number, the reason and the backup for this amount");

  const twice = earlier.find(e => e.kind === d.kind && e.invoice === d.invoice && cents(e.amount) === cents(d.amount));
  if (twice) return out(0, `The same amount was already taken on ${twice.remittance}.`, [["Earlier payment", `${twice.remittance}: ${usd(twice.amount)} for the same promotion on invoice ${d.invoice}.`]]);

  const bill = ["Invoice " + d.invoice, `${inv.cases} cases of ${inv.item.toLowerCase()}, ${usd(inv.price)} a case.`];
  if (d.kind === "shortage") {
    if (!del) return ask("The signed delivery is missing.", "the signed delivery receipt");
    const short = Math.max(0, inv.cases - del.received), owed = Math.min(short, d.cases) * inv.price;
    const why = !short ? "The warehouse signed for every case."
      : short < d.cases ? `The delivery shows ${short} cases short, not ${d.cases}.`
      : cents(owed) < cents(d.amount) ? `The ${short} cases were short, but they charged ${usd(d.amount / d.cases)} a case. The invoice price is ${usd(inv.price)}.`
      : `The signed delivery shows the same ${short} cases missing.`;
    return out(owed, why, [["Signed delivery", del.note], bill]);
  }
  if (d.kind === "promo" || d.kind === "spoilage") {
    const term = agreement[d.kind], covered = term.items.includes(inv.item);
    const owed = covered ? cents(inv.cases * inv.price * term.rate) / 100 : 0;
    const why = !covered ? "The agreement doesn't cover this product."
      : cents(owed) < cents(d.amount) ? `The agreement gives ${term.rate * 100}%, which is ${usd(owed)}.`
      : `It matches the agreed ${term.rate * 100}%.`;
    return out(owed, why, [["Agreement", term.text], bill]);
  }
  if (d.kind === "late") {
    if (!del) return ask("The signed delivery is missing.", "the arrival time on record");
    const early = (Date.parse(del.due + "Z") - Date.parse(del.arrived + "Z")) / 60000;
    if (early < 0) return out(d.amount, `The truck arrived ${-early} minutes late.`, [["Signed delivery", `Due ${del.due.slice(11)}, arrived ${del.arrived.slice(11)}.`]]);
    return out(0, `The truck arrived ${early} minutes early.`, [["Signed delivery", `Due ${del.due.slice(11)}, arrived ${del.arrived.slice(11)} on ${day(del.due.slice(0, 10))}.`]]);
  }
  return ask("There is no rule for this kind of deduction yet.", "the reason and the backup for this amount");
}

export function checkAll(book) {
  const rows = book.deductions.map(d => judge(d, book));
  const sum = k => rows.reduce((t, r) => t + cents(r[k]), 0) / 100;
  const billed = Object.values(book.invoices).filter(i => !i.paidOn).reduce((t, i) => t + cents(i.cases * i.price), 0);
  const taken = sum("amount");
  return { rows, taken, dispute: sum("dispute"), owed: sum("owed"), unknown: sum("unknown"),
    gap: (billed - cents(taken) - cents(book.remittance.paid)) / 100 };
}

export function lastDay({ remittance, agreement }) {
  const t = new Date(remittance.date + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() + agreement.disputeDays);
  return t.toISOString().slice(0, 10);
}

export function letter(r, book) {
  const about = r.invoice ? ` on invoice ${r.invoice}` : "";
  if (r.verdict === "accept") return "";
  const open = `Hello,\n\nPayment ${book.remittance.number} includes a deduction of ${usd(r.amount)}${about} ("${r.label}").`;
  if (r.verdict === "ask") return `${open}\n\nPlease send ${r.need}. We'll keep this amount open until we can check it.\n\nThank you,\nAlder Lane Foods`;
  const part = r.owed ? `We accept ${usd(r.owed)} of it and dispute ${usd(r.dispute)}.` : `We dispute the full amount.`;
  return `${open}\n\n${part} ${r.why}\n\n${r.proof.map(p => `${p[0]}: ${p[1]}`).join("\n")}\n\nPlease credit ${usd(r.dispute)}. Our agreement allows disputes until ${day(lastDay(book))}.\n\nThank you,\nAlder Lane Foods`;
}
