import { BET, FREE_MULTIPLIER, FREE_SPINS, PAYS, REELS, SYMBOLS, MOON_PAYS, drawStops, evaluate, playRound, secureRandom, seeded, theory, type Result } from "./math";
import { Machine } from "./reels";
import { play, sound } from "./sound";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const fmt = (n: number) => n.toLocaleString("en-US");
const pct = (n: number, d = 2) => (n * 100).toFixed(d) + "%";
const NAMES: Record<string, string> = { pebble: "pebbles", kelp: "kelp", shell: "shells", starfish: "starfish", crab: "crabs", fish: "fish" };

async function start() {
  let credits = 1000, busy = false, shown = credits;
  const START = [4, 11, 7, 19, 2];
  const machine = await Machine.create($("reels"), START, calm);
  machine.onStop = () => play("stop");
  $("loading").remove();

  const say = (text: string) => { $("say").textContent = text; };
  function count(to: number) {
    const from = shown, began = performance.now(), length = calm || to < from ? 1 : Math.min(900, 250 + (to - from) * 3);
    shown = to;
    const step = (now: number) => { const t = Math.min(1, (now - began) / length); $("credits").textContent = fmt(Math.round(from + (to - from) * t)); if (t < 1 && shown === to) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function describe(r: Result): string {
    if (!r.credits) return "No win this time.";
    const best = [...r.lines].sort((a, b) => b.credits - a.credits)[0];
    const parts: string[] = [];
    if (r.moonCredits) parts.push(`${r.moons} moons pay ${fmt(r.moonCredits)}`);
    if (best) parts.push(`${best.count} ${NAMES[best.symbol]} on line ${best.line + 1} pay ${fmt(best.credits)}`);
    const more = r.lines.length - 1;
    return parts.join(", ") + (more > 0 ? `, plus ${more} more line${more > 1 ? "s" : ""}` : "") + `. You win ${fmt(r.credits)}.`;
  }

  async function reveal(stops: number[], free: boolean) {
    const r = evaluate(stops, free);
    // The last reels slow down when two moons are already showing on the first three.
    await machine.spin(stops, r.window.slice(0, 3).filter((w) => w.includes("moon")).length >= 2);
    if (r.credits) { credits += r.credits; count(credits); play(r.credits >= BET * 10 ? "big" : "win"); machine.showWins(r); }
    return r;
  }

  async function round(stops: number[]) {
    if (busy) return machine.hurry();
    if (credits < BET) { credits = 1000; count(credits); say("Out of credits, so here are 1,000 more. They're only for play."); return; }
    busy = true; $("moonlit").toggleAttribute("disabled", true); $("spin").textContent = "Stop";
    credits -= BET; count(credits); say("Spinning.");
    const first = await reveal(stops, false);
    say(describe(first));
    if (first.freeSpins) {
      play("moon"); machine.setTide(0.92); document.body.classList.add("high");
      say(`The tide comes in: ${first.freeSpins} free spins, and every win pays double.`);
      await wait(calm ? 900 : 2200);
      let left = first.freeSpins, done = 0, won = 0;
      while (left-- > 0) {
        done++;
        $("free").textContent = `Free spin ${done} of ${done + left}`;
        const r = await reveal(drawStops(secureRandom), true);
        won += r.credits;
        if (r.freeSpins) { left += r.freeSpins; play("moon"); }
        say(r.freeSpins ? `More moons: ${r.freeSpins} extra free spins.` : describe(r));
        await wait(r.credits ? 1250 : 350);
      }
      $("free").textContent = ""; machine.setTide(0.12); document.body.classList.remove("high");
      say(`The tide goes out. The free spins paid ${fmt(won)}.`);
    }
    busy = false; $("moonlit").toggleAttribute("disabled", false); $("spin").textContent = "Spin";
  }

  $("spin").addEventListener("click", () => void round(drawStops(secureRandom)));
  $("moonlit").addEventListener("click", () => {
    let s: number[]; do s = drawStops(secureRandom); while (!evaluate(s).freeSpins);
    void round(s);
  });
  $("sound").addEventListener("click", () => { sound.on = !sound.on; $("sound").setAttribute("aria-pressed", String(sound.on)); $("sound").textContent = sound.on ? "Sound on" : "Sound off"; });
  addEventListener("keydown", (e) => { if (e.code === "Space" && !(e.target as HTMLElement).closest("button,a,summary")) { e.preventDefault(); if (!e.repeat) $("spin").click(); } });

  // ---- the numbers
  const t = theory();
  $("t-line").textContent = pct(t.line); $("t-moon").textContent = pct(t.moonPay); $("t-free").textContent = pct(t.free); $("t-rtp").textContent = pct(t.rtp);
  $("often").textContent = `Free spins come once in ${Math.round(1 / t.feature)} spins on average.`;
  $("pays").innerHTML = Object.entries(PAYS).reverse().map(([s, p]) => `<tr><th scope="row">${s[0]!.toUpperCase() + s.slice(1)}</th>${p.map((c) => `<td>${fmt(c)}</td>`).join("")}</tr>`).join("")
    + `<tr><th scope="row">Moon, anywhere</th>${[3, 4, 5].map((k) => `<td>${fmt(MOON_PAYS[k]! * BET)}</td>`).join("")}</tr>`;
  $("strips").innerHTML = SYMBOLS.map((s) => `<tr><th scope="row">${s[0]!.toUpperCase() + s.slice(1)}</th>${REELS.map((r) => `<td>${r.filter((x) => x === s).length}</td>`).join("")}</tr>`).join("");
  $("rule").textContent = `Three moons or more start ${FREE_SPINS} free spins with wins times ${FREE_MULTIPLIER}. The pearl stands in for anything except the moon.`;

  $("million").addEventListener("click", async () => {
    const b = $<HTMLButtonElement>("million"), random = seeded(crypto.getRandomValues(new Uint32Array(1))[0]!), n = 1_000_000;
    b.disabled = true;
    let sum = 0, squares = 0, hits = 0, features = 0;
    for (let i = 1; i <= n; i++) {
      const r = playRound(random), x = r.credits / BET;
      sum += x; squares += x * x; if (r.hit) hits++; if (r.feature) features++;
      if (i % 25_000 === 0) { $("sim").textContent = `${fmt(i)} spins: ${pct(sum / i)} paid back so far.`; await wait(0); }
    }
    const mean = sum / n, error = Math.sqrt((squares / n - mean * mean) / n), off = Math.abs(mean - t.rtp) / error;
    $("sim").textContent = `${fmt(n)} spins paid back ${pct(mean)}. The strips say ${pct(t.rtp)}, and a run this long usually lands within ${pct(2 * error)} of that, so this one is ${off < 2 ? "where it should be" : off < 3 ? "a bit unusual" : "far off, which would mean a bug"}. ${pct(hits / n, 1)} of spins won something and ${fmt(features)} started free spins.`;
    b.disabled = false; b.textContent = "Play another million";
  });
}

start().catch((e) => {
  console.error(e);
  const note = document.getElementById("loading");
  if (note) note.textContent = "The reels couldn't be drawn in this browser. A recent Chrome, Firefox or Safari should manage it.";
});
