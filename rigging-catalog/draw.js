// Technical drawings as SVG text. The build uses them for the pages, the browser reuses the shackle when the size changes.
const f = (n) => +n.toFixed(1);
const bar = (d, w, c = "") => `<path class="o ${c}" d="${d}" stroke-width="${f(w)}"/><path class="i ${c}" d="${d}" stroke-width="${f(w - 5)}"/>`;
const box = (x, y, w, h, r = 3, c = "") => `<rect class="b ${c}" x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}"/>`;
const wrap = (w, h, title, s) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}">${s}</svg>`;
const stadium = (x, y, l, w) => { const r = w / 2; return `M${f(x + r)} ${f(y - r)}H${f(x + l - r)}A${r} ${r} 0 0 1 ${f(x + l - r)} ${f(y + r)}H${f(x + r)}A${r} ${r} 0 0 1 ${f(x + r)} ${f(y - r)}Z`; };

function dim(x1, y1, x2, y2, t, side = 0) {
  const v = x1 === x2, m = [(x1 + x2) / 2, (y1 + y2) / 2];
  const a = (x, y, s) => v ? `M${f(x - 4)} ${f(y + 9 * s)}L${f(x)} ${f(y)}L${f(x + 4)} ${f(y + 9 * s)}` : `M${f(x + 9 * s)} ${f(y - 4)}L${f(x)} ${f(y)}L${f(x + 9 * s)} ${f(y + 4)}`;
  const s = v ? Math.sign(y2 - y1) : Math.sign(x2 - x1);
  const at = v ? `x="${f(m[0] + 12)}" y="${f(m[1] + 6)}"` : `x="${f(m[0])}" y="${f(m[1] + (side || -10))}" text-anchor="middle"`;
  return `<path class="d" d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}${a(x1, y1, s)}${a(x2, y2, -s)}"/><text ${at}>${t}</text>`;
}

// Sizes in mm, measured the way the table names them: W between the ears, B inside the bow, L from the pin to the inside top.
export function shape({ D, P, W, B, L }) {
  const x0 = (W + D) / 2, R = (B + D) / 2, cy = L + D / 2 - R;
  return { D, P, W, B, L, x0, R, cy, eye: P / 2 + D * .55 };
}
export function shackle(dims) {
  const g = shape(dims), { D, P, W, B, L, x0, R, cy, eye } = g;
  const s = 330 / (L + D + eye), X = (x) => 250 + x * s, Y = (y) => 48 + (L + D - y) * s;
  const d = `M${f(X(-x0))} ${f(Y(0))}C${f(X(-x0))} ${f(Y(cy * .55))} ${f(X(-R))} ${f(Y(cy * .5))} ${f(X(-R))} ${f(Y(cy))}A${f(R * s)} ${f(R * s)} 0 0 1 ${f(X(R))} ${f(Y(cy))}C${f(X(R))} ${f(Y(cy * .5))} ${f(X(x0))} ${f(Y(cy * .55))} ${f(X(x0))} ${f(Y(0))}`;
  const e = W / 2 + D, r = (a, b, h, rr, c) => box(X(a), Y(h / 2), (b - a) * s, h * s, rr, c);
  let o = bar(d, D * s);
  o += r(-e - P * .7, -e, P * 1.7, 4, "hot") + r(e, e + P * .8, P * 1.6, 4, "hot") + r(e + P * .8, e + P * 1.35, P, 3, "hot");
  o += r(-W / 2 - 1, W / 2 + 1, P, 0, "hot") + r(-e, -W / 2, eye * 2, 8) + r(W / 2, e, eye * 2, 8);
  o += `<path class="d" d="M${f(X(e + P * 1.08))} ${f(Y(P * .75))}V${f(Y(-P * .75))}"/>`;
  const yb = Y(-eye) + 34, xr = X(Math.max(R + D / 2, e + P * 1.35)) + 26;
  o += `<path class="x" d="M${f(X(-W / 2))} ${f(Y(-eye) + 6)}V${f(yb + 6)}M${f(X(W / 2))} ${f(Y(-eye) + 6)}V${f(yb + 6)}M${f(X(0))} ${f(Y(L))}H${f(xr + 6)}M${f(X(e + P * 1.35) + 5)} ${f(Y(0))}H${f(xr + 6)}"/>`;
  o += dim(X(-W / 2), yb, X(W / 2), yb, `W ${W}`, 24) + dim(X(-B / 2), Y(cy), X(B / 2), Y(cy), `B ${B}`) + dim(xr, Y(L), xr, Y(0), `L ${L}`);
  const lx = X(-R - D / 2);
  o += `<path class="d" d="M${f(lx)} ${f(Y(cy))}H${f(lx - 34)}"/><text x="${f(lx - 40)}" y="${f(Y(cy) + 6)}" text-anchor="end">D ${D}</text>`;
  return wrap(520, 470, `Drawing of a bow shackle, ${W} mm between the ears and ${L} mm inside length. The pin is red.`, o);
}
const chain = () => {
  let o = "";
  for (const x of [20, 196, 372]) o += bar(stadium(x, 150, 128, 76), 24) + box(x + 54, 122, 20, 56, 4, "hot");
  for (const x of [108, 284]) o += box(x - 2, 138, 128, 24, 12);
  return wrap(520, 300, "Drawing of stud-link chain. The studs are red.", o);
};
const swivel = () => wrap(520, 300, "Drawing of a mooring swivel. The collar is red.",
  bar(stadium(50, 150, 150, 104), 30) + bar(stadium(320, 150, 150, 104), 30) + box(196, 122, 60, 56, 6) + box(262, 134, 50, 32, 4) + box(244, 108, 28, 84, 6, "hot") + box(302, 122, 26, 56, 6));
const bridle = () => wrap(520, 300, "Drawing of a towing bridle with two legs. The towing link is red.",
  [60, 240].map((y) => bar(`M92 ${y}L372 ${150 + (y - 150) * .2}`, 15) + bar(stadium(24, y, 58, 36), 13) + box(76, y - 13, 34, 26, 4)).join("") + bar(stadium(366, 150, 122, 76), 24, "hot"));
const eye = (x, s, y = 150) => `M${x} ${y}C${x + 40 * s} ${y - 62} ${x + 118 * s} ${y - 48} ${x + 118 * s} ${y}C${x + 118 * s} ${y + 48} ${x + 40 * s} ${y + 62} ${x} ${y}`;
const twist = (a, b, y, h, step) => { let d = ""; for (let x = a; x < b - 8; x += step) d += `M${x} ${y + h / 2}L${Math.min(x + 12, b)} ${y - h / 2}`; return `<path class="x" style="stroke-dasharray:none" d="${d}"/>`; };
const sling = () => wrap(520, 300, "Drawing of a wire rope sling with an eye at each end. The sleeves are red.",
  bar(eye(160, -1), 18) + bar(eye(360, 1), 18) + box(176, 141, 168, 18, 0) + twist(180, 344, 150, 16, 13) + box(140, 134, 52, 32, 8, "hot") + box(328, 134, 52, 32, 8, "hot"));
const link = () => wrap(520, 300, "Drawing of a master link. The top bend is red.",
  bar(stadium(120, 150, 270, 144), 32) + bar("M192 78A72 72 0 0 0 192 222", 32, "hot") + dim(152, 150, 358, 150, "Inside length") + `<path class="x" d="M282 98V202"/>`);
const chevrons = (a, b, y, h, step) => { let d = ""; for (let x = a; x < b; x += step) d += `M${x} ${y - h / 2}l12 ${h / 2}l-12 ${h / 2}`; return `<path class="x" style="stroke-dasharray:none" d="${d}"/>`; };
const braid = () => wrap(520, 300, "Drawing of a braided rope with a spliced eye. The first length after the eye is red.",
  bar(eye(172, -1), 30) + box(164, 128, 330, 44, 0) + box(164, 128, 96, 44, 10, "hot") + chevrons(272, 484, 150, 42, 20));
const rope = () => wrap(520, 300, "Drawing of a double-braid rope, its cover cut back to show the core. The chafe gear is red.",
  box(330, 136, 160, 28, 0) + twist(336, 488, 150, 26, 16) + box(30, 122, 306, 56, 4) + chevrons(38, 324, 150, 54, 20) + box(96, 112, 124, 76, 10, "hot"));
export const drawings = { chain, swivel, bridle, sling, link, braid, rope };
