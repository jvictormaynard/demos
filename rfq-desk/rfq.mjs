// From a customer's RFQ to a quote a person can send. No screen and no network here, so it can be tested.
export const TODAY = '2027-01-05';
export const RULES = { stockMargin: 0.18, marketMargin: 0.22, freight: 60, certs: ['EASA Form 1', 'FAA 8130-3', 'TCCA Form One'] };
export const CONDITIONS = { NE: 'new', NS: 'new surplus', OH: 'overhauled', SV: 'serviceable', AR: 'as removed' };

export const EMAIL = {
  from: 'Dana Kessler, Highmoor Helicopters',
  subject: 'RFQ 7714, needed by 14 January',
  text: `Hi team,

Please quote the following for our turboshaft engines:

- 2 x EX-3301-07 bleed valve, OH or better
- 1 x EX-1180-22 fuel pump, NE only
- 4 x EX-4402-15 fuel nozzle, NE or NS
- 6 x EX-0907-03 gasket kit, NE

All parts with EASA Form 1 or 8130-3. We need them in Aberdeen by 14 January.

Dana`,
};

// Stand-in for the ERP.
export const ERP = {
  'EX-3301-07': { name: 'Bleed valve', qty: 3, cond: 'OH', cert: 'EASA Form 1', cost: 1410, sales: [['2026-03-11', 1890], ['2026-08-02', 1940], ['2026-11-19', 1985]] },
  'EX-1180-22': { name: 'Fuel pump', qty: 0, sales: [['2025-12-09', 5150]] },
  'EX-4402-15': { name: 'Fuel nozzle', qty: 2, cond: 'NE', cert: 'FAA 8130-3', cost: 940, sales: [['2026-05-20', 1080], ['2026-10-06', 1060]] },
  'EX-0907-03': { name: 'Gasket kit', qty: 0, replacedBy: 'EX-0907-05', sales: [] },
  'EX-0907-05': { name: 'Gasket kit', qty: 11, cond: 'NE', cert: 'EASA Form 1', cost: 118, sales: [['2026-07-15', 162], ['2026-12-01', 168]] },
};
export const CHANNELS = [
  { id: 'market', name: 'Parts marketplace' },
  { id: 'mail', name: 'Supplier e-mail' },
  { id: 'shops', name: 'Repair shops' },
];
export const REPLIES = [
  { id: 'r1', channel: 'market', supplier: 'Norvik Rotor', pn: 'EX-1180-22', qty: 1, cond: 'NE', cert: 'EASA Form 1', price: 4180, days: 5 },
  { id: 'r2', channel: 'market', supplier: 'Norvik Rotor', pn: 'EX-4402-15', qty: 2, cond: 'NE', cert: 'EASA Form 1', price: 870, days: 21 },
  { id: 'r3', channel: 'mail', supplier: 'Cadmus Aero', pn: 'EX-1180-22', qty: 1, cond: 'NE', cert: null, price: 3650, days: 3 },
  { id: 'r4', channel: 'mail', supplier: 'Talin Parts', pn: 'EX-4402-15', qty: 4, cond: 'NS', cert: 'FAA 8130-3', price: 905, days: 3 },
  { id: 'r5', channel: 'mail', supplier: 'Talin Parts', pn: 'EX-1180-22', qty: 1, cond: 'NE', cert: 'FAA 8130-3', price: 4310, days: 2 },
  { id: 'r6', channel: 'shops', supplier: 'Brae Accessory Shop', pn: 'EX-1180-22', qty: 1, cond: 'OH', cert: 'EASA Form 1', price: 2900, days: 4 },
];

const BETTER = ['AR', 'SV', 'OH', 'NS', 'NE'];
export function readRfq(text) {
  const lines = [];
  for (const m of text.matchAll(/^- (\d+) x ([A-Z]{2}-\d{4}-\d{2}) ([^,\n]+), (.+)$/gm)) {
    const said = m[4], found = said.match(/\b(NE|NS|OH|SV|AR)\b/g) ?? [];
    const accept = /or better/.test(said) ? BETTER.slice(BETTER.indexOf(found[0])) : found;
    lines.push({ qty: Number(m[1]), pn: m[2], name: m[3], accept, source: m[0].slice(2) });
  }
  const d = text.match(/by (\d{1,2}) January/);
  return { lines, needBy: d ? `2027-01-${d[1].padStart(2, '0')}` : null };
}
const to5 = v => Math.ceil(v / 5 - 1e-9) * 5;
export function stockPrice(item) {
  const floor = to5(item.cost / (1 - RULES.stockMargin));
  const recent = item.sales.filter(([d]) => d >= '2026-01-05').map(([, p]) => p);
  const avg = recent.length ? to5(recent.reduce((a, b) => a + b, 0) / recent.length) : 0;
  return avg >= floor ? { price: avg, floor, why: `Average of ${recent.length} sale${recent.length > 1 ? 's' : ''} in the last 12 months` }
    : { price: floor, floor, why: avg ? `Past sales average $${avg.toLocaleString('en-US')}, below the 18% margin rule` : 'Cost plus the 18% margin rule' };
}
export function marketPrice(offer, qty) {
  const landed = offer.price + RULES.freight / qty, floor = to5(landed / (1 - RULES.marketMargin));
  return { price: floor, floor, landed, why: `${offer.supplier} at $${offer.price.toLocaleString('en-US')}, plus freight and the 22% margin rule` };
}
const arrives = days => new Date(Date.parse(TODAY) + days * 864e5).toISOString().slice(0, 10);

// Every line ends in stock parts, parts to source, or both.
export function check(rfq) {
  return rfq.lines.map((l, i) => {
    let pn = l.pn, item = ERP[pn], replaced = null;
    if (!item) return { ...l, id: i + 1, fromStock: 0, toSource: l.qty, unknown: true };
    if (item.replacedBy) { replaced = pn; pn = item.replacedBy; item = ERP[pn]; }
    const ok = item.qty > 0 && l.accept.includes(item.cond) && RULES.certs.includes(item.cert);
    const fromStock = ok ? Math.min(l.qty, item.qty) : 0;
    return { ...l, id: i + 1, pn, replaced, name: item.name, fromStock, toSource: l.qty - fromStock };
  });
}
export function requests(lines, needBy) {
  const need = lines.filter(l => l.toSource > 0);
  return CHANNELS.map(c => ({ ...c, lines: need.map(l => ({ pn: l.pn, qty: l.toSource, accept: l.accept })), needBy }));
}
export function judge(reply, line, needBy) {
  const no = [];
  if (reply.qty < line.toSource) no.push(`only ${reply.qty} of ${line.toSource}`);
  if (!line.accept.includes(reply.cond)) no.push(`${CONDITIONS[reply.cond]}, customer wants ${line.accept.map(c => CONDITIONS[c]).join(' or ')}`);
  if (!RULES.certs.includes(reply.cert)) no.push('no release certificate');
  if (needBy && arrives(reply.days) > needBy) no.push(`arrives ${Number(arrives(reply.days).slice(8))} January, too late`);
  return no;
}
export function compare(line, replies, needBy) {
  const all = replies.filter(r => r.pn === line.pn).map(r => ({ ...r, no: judge(r, line, needBy) })).sort((a, b) => a.price - b.price);
  return { all, best: all.find(r => !r.no.length) ?? null };
}
export function quote(rfq, { replies = [], choice = {}, prices = {}, alternates = {} } = {}) {
  const lines = check(rfq), rows = [];
  for (const l of lines) {
    if (l.fromStock) {
      const item = ERP[l.pn], p = stockPrice(item);
      rows.push({ key: `${l.id}s`, line: l.id, pn: l.pn, name: l.name, replaced: l.replaced, qty: l.fromStock, cond: item.cond, cert: item.cert, eta: TODAY, cost: item.cost, ...p, from: 'Own stock' });
    }
    if (l.toSource) {
      const c = compare(l, replies, rfq.needBy), pick = c.all.find(r => r.id === choice[l.id] && !r.no.length) ?? c.best;
      rows.push(pick ? { key: `${l.id}m`, line: l.id, pn: l.pn, name: l.name, qty: l.toSource, cond: pick.cond, cert: pick.cert, eta: arrives(pick.days), cost: marketPrice(pick, l.toSource).landed, ...marketPrice(pick, l.toSource), from: pick.supplier, offer: pick.id }
        : { key: `${l.id}m`, line: l.id, pn: l.pn, name: l.name, qty: l.toSource, open: true });
    }
  }
  for (const r of rows) if (!r.open && prices[r.key] != null) { r.price = prices[r.key]; r.edited = true; }
  const blocks = [];
  if (rows.some(r => r.open)) blocks.push('Some parts still have no source');
  for (const r of rows) {
    if (r.replaced && !alternates[r.line]) blocks.push(`Confirm that ${r.pn} can replace ${r.replaced}`);
    if (!r.open && !(r.price >= r.floor)) blocks.push(`${r.pn} is below the lowest allowed price, $${r.floor.toLocaleString('en-US')}`);
  }
  const done = rows.filter(r => !r.open), total = done.reduce((t, r) => t + r.price * r.qty, 0), cost = done.reduce((t, r) => t + r.cost * r.qty, 0);
  return { rows, blocks, total, margin: total ? (total - cost) / total : 0, complete: !rows.some(r => r.open) };
}
