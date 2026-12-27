// Fourteen invented days with a real model. Needs the Claude Code command line. Run: node example/record.ts
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { Desk, type Model } from '../src/desk.ts';
import { Pretend } from '../src/platform.ts';

const here = import.meta.dirname, empty = mkdtempSync(tmpdir() + '/ads-');
const model: Model = (system, talk) => new Promise((ok, no) => {
  const p = spawn('claude', ['-p', '--model', 'claude-haiku-5-5', '--tools', '', '--no-session-persistence', '--system-prompt', system], { cwd: empty, stdio: ['pipe', 'pipe', 'ignore'] });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.on('close', (c) => (c ? no(new Error('claude ' + c)) : ok(out)));
  p.stdin.end(talk);
});
// What nobody tells the model: Germany sells well, Finland badly, and Estonia's sales stop being counted on day 8.
const ads = new Pretend({
  Germany: { sale: 1700, click: 62 },
  Finland: { sale: 4100, click: 48 },
  Estonia: { sale: 1900, click: 35, tracking: (day) => day < 8 },
}, 11);
const brief = readFileSync(here + '/brief.txt', 'utf8').trim();
const limits = { total: 600_000, days: 14, step: 0.2, stopAt: 15_000 };
const desk = new Desk(ads, model, brief, limits);
const plan = await desk.plan();
if (!plan.made) throw new Error(plan.problem);
await desk.start(plan.made.map((c) => c.id));
const budgets: Record<string, number>[] = [];
const now = async () => Object.fromEntries((await ads.campaigns()).map((c) => [c.id, c.status === 'active' ? c.daily : 0]));
for (let day = 1; day <= limits.days; day++) {
  budgets.push(await now());
  ads.run();
  await desk.morning(day);
  // The person in this run says yes to everything that waits.
  for (const w of desk.waiting()) await desk.decide(w.id, true, day);
  console.log(day, await now());
}
writeFileSync(here + '/run.json', JSON.stringify({ brief, limits, campaigns: await ads.campaigns(), results: await ads.results(), budgets, log: desk.log() }, null, 1));
