// Visits every one of the 24,300,000 stop positions once and adds up what each pays.
// This doesn't use the formula in theory(), so the two have to agree on their own.
import { BET, FREE_MULTIPLIER, FREE_SPINS, REELS, evaluate, theory } from "../src/math.ts";

let total = 0, hits = 0, features = 0, spins = 0, biggest = 0;
const [a, b, c, d, e] = REELS.map((r) => r.length) as [number, number, number, number, number];
for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) for (let k = 0; k < c; k++) for (let l = 0; l < d; l++) for (let m = 0; m < e; m++) {
  const r = evaluate([i, j, k, l, m]);
  spins++; total += r.credits;
  if (r.credits) hits++;
  if (r.freeSpins) features++;
  if (r.credits > biggest) biggest = r.credits;
}
const spin = total / spins / BET, feature = features / spins;
const rtp = spin + feature * (FREE_SPINS / (1 - feature * FREE_SPINS)) * FREE_MULTIPLIER * spin;
console.log({ spins, hitRate: hits / spins, oneIn: 1 / feature, biggest, rtp, formula: theory().rtp, difference: rtp - theory().rtp });
