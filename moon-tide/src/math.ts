// Moon Tide, the maths. No graphics in here: a spin is a list of five stops, and everything else follows from it.
export const SYMBOLS = ["pebble", "kelp", "shell", "starfish", "crab", "fish", "pearl", "moon"] as const;
export type Sym = (typeof SYMBOLS)[number];

const KEY: Record<string, Sym> = { p: "pebble", k: "kelp", s: "shell", t: "starfish", c: "crab", f: "fish", W: "pearl", M: "moon" };
const strip = (s: string): Sym[] => [...s].map((c) => KEY[c]!);

// The pearl is wild and never lands on the first reel. One moon per reel, so a window shows at most five.
export const REELS: Sym[][] = [
  "pkspktpkcspkMtspkfpskctpkstpkc",
  "kpWskptkcpskpfktsMpkcpstkpWskt",
  "pktskpcWpkstpMkfpsktkpWcpskpts",
  "ksptkpWckpstkpfskMptkcpsWkptsk",
  "pskctpkfspktpkMscpktpskpctkspk",
].map(strip);

export const ROWS = 3;
export const BET = 10; // one credit on each of the ten lines

// Row (0 top, 2 bottom) on each reel.
export const LINES: number[][] = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 1, 1, 0],
];

// Credits for 3, 4 and 5 in a row from the left, on a one-credit line.
export const PAYS: Record<Exclude<Sym, "pearl" | "moon">, [number, number, number]> = {
  pebble: [4, 11, 40],
  kelp: [4, 12, 45],
  shell: [8, 28, 100],
  starfish: [10, 40, 200],
  crab: [20, 100, 500],
  fish: [40, 250, 1000],
};
export const MOON_PAYS: Record<number, number> = { 3: 2, 4: 10, 5: 50 }; // times the whole bet
export const FREE_SPINS = 8;
export const FREE_MULTIPLIER = 2;

export interface LineWin { line: number; symbol: keyof typeof PAYS; count: number; credits: number }
export interface Result { stops: number[]; window: Sym[][]; lines: LineWin[]; moons: number; moonCredits: number; credits: number; freeSpins: number }

export type Random = (below: number) => number;

/** Fair whole number below n. Values that would favour the low end are thrown away. */
export const secureRandom: Random = (n) => {
  const limit = Math.floor(0x100000000 / n) * n, box = new Uint32Array(1);
  do crypto.getRandomValues(box); while (box[0]! >= limit);
  return box[0]! % n;
};

/** Repeatable numbers for tests and for the million-spin check. */
export function seeded(seed: number): Random {
  let a = seed >>> 0;
  return (n) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}

export const drawStops = (random: Random): number[] => REELS.map((r) => random(r.length));

export function evaluate(stops: number[], free = false): Result {
  const window = REELS.map((r, i) => Array.from({ length: ROWS }, (_, row) => r[(stops[i]! + row) % r.length]!));
  const times = free ? FREE_MULTIPLIER : 1;
  const lines: LineWin[] = [];
  LINES.forEach((rows, line) => {
    const symbol = window[0]![rows[0]!]!;
    if (symbol === "moon" || symbol === "pearl") return;
    let count = 1;
    while (count < 5 && [symbol, "pearl"].includes(window[count]![rows[count]!]!)) count++;
    if (count >= 3) lines.push({ line, symbol, count, credits: PAYS[symbol][count - 3]! * times });
  });
  const moons = window.filter((reel) => reel.includes("moon")).length;
  const moonCredits = (MOON_PAYS[moons] ?? 0) * BET * times;
  return { stops, window, lines, moons, moonCredits, credits: lines.reduce((t, w) => t + w.credits, moonCredits), freeSpins: moons >= 3 ? FREE_SPINS : 0 };
}

/** One paid spin and every free spin it leads to. */
export function playRound(random: Random): { credits: number; hit: boolean; feature: boolean } {
  const first = evaluate(drawStops(random));
  let credits = first.credits, left = first.freeSpins;
  while (left-- > 0) {
    const r = evaluate(drawStops(random), true);
    credits += r.credits;
    left += r.freeSpins;
  }
  return { credits, hit: first.credits > 0, feature: first.freeSpins > 0 };
}

/** The return worked out from the strips, with no spins at all. */
export function theory() {
  const p = (reel: number, s: Sym) => REELS[reel]!.filter((x) => x === s).length / REELS[reel]!.length;
  let line = 0;
  for (const [s, pays] of Object.entries(PAYS) as [Sym, number[]][]) {
    let run = p(0, s);
    for (let i = 1; i < 5; i++) {
      const next = p(i, s) + p(i, "pearl");
      if (i >= 3) line += run * (1 - next) * pays[i - 3]!;
      run *= next;
    }
    line += run * pays[2]!;
  }
  // Chance of 0 to 5 moons, one reel at a time. Each moon shows on three of the stops.
  let moons = [1];
  REELS.forEach((r, i) => {
    const q = p(i, "moon") * ROWS, next = Array<number>(moons.length + 1).fill(0);
    moons.forEach((m, k) => { next[k]! += m * (1 - q); next[k + 1]! += m * q; });
    moons = next;
  });
  const feature = moons[3]! + moons[4]! + moons[5]!;
  const moonPay = moons.reduce((t, m, k) => t + m * (MOON_PAYS[k] ?? 0), 0);
  const spin = line + moonPay;
  // Free spins can win more free spins, hence the division.
  const freeSpinsPerFeature = FREE_SPINS / (1 - feature * FREE_SPINS);
  const free = feature * freeSpinsPerFeature * FREE_MULTIPLIER * spin;
  return { line, moonPay, free, rtp: spin + free, feature, freeSpinsPerFeature };
}
