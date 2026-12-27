// Rules for a furniture maker's trade quotes: what can be ordered, what it costs, when it ships and who may see a price.
// Prices are in cents, in Australian dollars, before GST.
export const COVERS = {
  forest: { name: 'Forest wool', hex: '#2f5d46', stock: true }, brick: { name: 'Brick wool', hex: '#a4452c', stock: true },
  navy: { name: 'Navy vinyl', hex: '#24395f', stock: true }, sand: { name: 'Sand linen', hex: '#cdb892', stock: false },
};
export const TOPS = { oak: { name: 'Oak', hex: '#c99a5b', stock: true }, walnut: { name: 'Walnut', hex: '#6b432b', stock: true }, black: { name: 'Black laminate', hex: '#2b2d2c', stock: true } };
export const PRODUCTS = {
  booth: { name: 'Banquette seat', code: 'BQ', sizes: [1200, 1500, 1800, 2100, 2400], unit: 'mm long', from: 118000, step: 21000, weeks: 5, finish: COVERS, most: 40 },
  table: { name: 'Round café table', code: 'RT', sizes: [600, 700, 800], unit: 'mm wide', from: 42000, step: 6500, weeks: 3, finish: TOPS, most: 120 },
  stool: { name: 'Bar stool', code: 'BS', sizes: [650, 750], unit: 'mm high', from: 31000, step: 1500, weeks: 4, finish: COVERS, most: 200 },
};
// Account state decides whether the server sends prices at all. The page never hides a price it has received.
export const ACCOUNTS = {
  visitor: { name: 'Visitor', approved: false }, waiting: { name: 'New trade account', approved: false }, partner: { name: 'Approved partner', approved: true },
};
const BREAKS = [[50, 12], [20, 8], [10, 4]];
export const discount = qty => (BREAKS.find(([n]) => qty >= n) || [0, 0])[1];

export function check(l) {
  const p = PRODUCTS[l.product];
  if (!p) return 'Unknown product.';
  if (!p.sizes.includes(l.size)) return `${p.name} doesn't come in that size.`;
  if (!Object.hasOwn(p.finish, l.finish)) return `${p.name} doesn't come in that finish.`;
  if (!Number.isInteger(l.qty) || l.qty < 1) return 'Enter a whole number, 1 or more.';
  if (l.qty > p.most) return `More than ${p.most} needs a call with the factory.`;
  return null;
}
export const code = l => `${PRODUCTS[l.product].code}-${l.size}-${l.finish.slice(0, 3).toUpperCase()}`;
export function weeks(l) { const p = PRODUCTS[l.product]; return p.weeks + (p.finish[l.finish].stock ? 0 : 3) + (l.qty > p.most / 2 ? 2 : 0); }
export function price(l) {
  const p = PRODUCTS[l.product], each = p.from + p.step * p.sizes.indexOf(l.size), off = discount(l.qty);
  const net = Math.round(each * (100 - off) / 100);
  return { each, off, net, total: net * l.qty };
}
// The same product, size and finish on two rows would miss the quantity discount, so they are joined.
export function add(lines, l) {
  const same = lines.find(x => code(x) === code(l)), next = same ? { ...same, qty: same.qty + l.qty } : l, wrong = check(next);
  if (wrong) return { lines, wrong };
  return { lines: same ? lines.map(x => x === same ? next : x) : [...lines, next], wrong: null, joined: !!same };
}
export const remove = (lines, c) => lines.filter(l => code(l) !== c);

// What the server answers. Without approval there is no price field to find in the page.
export function quote(lines, account) {
  const ok = ACCOUNTS[account]?.approved === true;
  const rows = lines.map(l => ({ code: code(l), name: PRODUCTS[l.product].name, detail: `${l.size} ${PRODUCTS[l.product].unit}, ${PRODUCTS[l.product].finish[l.finish].name}`, qty: l.qty, weeks: weeks(l), ...(ok ? price(l) : {}) }));
  const out = { rows, weeks: Math.max(0, ...rows.map(r => r.weeks)) };
  if (ok) { out.net = rows.reduce((t, r) => t + r.total, 0); out.gst = Math.round(out.net / 10); out.total = out.net + out.gst; }
  return out;
}
