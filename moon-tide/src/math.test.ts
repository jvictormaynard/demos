import { describe, expect, test } from "vitest";
import { BET, FREE_SPINS, LINES, PAYS, REELS, ROWS, drawStops, evaluate, playRound, seeded, theory } from "./math";

const stopsWhere = (ok: (r: ReturnType<typeof evaluate>) => boolean) => {
  const random = seeded(7);
  for (let i = 0; i < 2_000_000; i++) { const s = drawStops(random); if (ok(evaluate(s))) return s; }
  throw new Error("no such spin");
};

describe("strips", () => {
  test("no pearl on the first reel, and never two moons in one window", () => {
    expect(REELS[0]).not.toContain("pearl");
    for (const r of REELS) for (let s = 0; s < r.length; s++)
      expect([0, 1, 2].filter((row) => r[(s + row) % r.length] === "moon").length).toBeLessThan(2);
  });
  test("ten different lines, all inside the window", () => {
    expect(new Set(LINES.map(String)).size).toBe(BET);
    expect(LINES.flat().every((row) => row >= 0 && row < ROWS)).toBe(true);
  });
});

describe("a spin", () => {
  test("pays each line once, for its longest run", () => {
    const random = seeded(3);
    for (let i = 0; i < 50_000; i++) {
      const r = evaluate(drawStops(random));
      expect(new Set(r.lines.map((l) => l.line)).size).toBe(r.lines.length);
      for (const w of r.lines) {
        const row = LINES[w.line]!, run = row.map((y, x) => r.window[x]![y]!);
        expect(run.slice(0, w.count).every((s) => s === w.symbol || s === "pearl")).toBe(true);
        if (w.count < 5) expect([w.symbol, "pearl"]).not.toContain(run[w.count]);
        expect(w.credits).toBe(PAYS[w.symbol][w.count - 3]);
      }
    }
  });
  test("a free spin pays exactly double", () => {
    const s = stopsWhere((r) => r.credits > 0 && r.lines.length > 1);
    expect(evaluate(s, true).credits).toBe(evaluate(s).credits * 2);
  });
  test("three moons give free spins, two don't", () => {
    expect(evaluate(stopsWhere((r) => r.moons === 3)).freeSpins).toBe(FREE_SPINS);
    expect(evaluate(stopsWhere((r) => r.moons === 2)).freeSpins).toBe(0);
  });
  test("a window that wraps past the end of the strip still has three rows", () => {
    expect(evaluate(REELS.map((r) => r.length - 1)).window.every((w) => w.length === 3 && w.every(Boolean))).toBe(true);
  });
});

test("two million played rounds land near the worked-out return", () => {
  const random = seeded(2026), n = 2_000_000;
  let sum = 0, squares = 0, features = 0;
  for (let i = 0; i < n; i++) { const r = playRound(random), x = r.credits / BET; sum += x; squares += x * x; if (r.feature) features++; }
  const mean = sum / n, error = Math.sqrt((squares / n - mean * mean) / n), t = theory();
  expect(Math.abs(mean - t.rtp)).toBeLessThan(4 * error);
  expect(features / n).toBeCloseTo(t.feature, 3);
}, 60_000);
