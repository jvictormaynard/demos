import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Desk, strange, type Limits, type Model } from '../src/desk.ts';
import { Pretend } from '../src/platform.ts';

const BRIEF = 'We sell garden tools. Germany matters most to us. We also want to try Finland.';
const LIMITS: Limits = { total: 100_000, days: 10, step: 0.2, stopAt: 12_000 };
const PLAN = { campaigns: [{ name: 'Tools DE', market: 'Germany', daily: 60, why: 'Germany matters most to us.' }, { name: 'Tools FI', market: 'Finland', daily: 30, why: 'We also want to try Finland.' }] };
const move = (m: object) => JSON.stringify({ moves: [m] });

/** A desk with both campaigns running and a model that says what the test wants. */
async function desk(says: (day: number) => string | Error = () => '{"moves":[]}', nature: any = {}, limits = LIMITS) {
  const ads = new Pretend(nature);
  const seen = { asked: 0 };
  const model: Model = async (system) => {
    if (system.startsWith('You plan')) return JSON.stringify(PLAN);
    seen.asked++;
    const a = says(ads.day);
    if (a instanceof Error) throw a;
    return a;
  };
  const d = new Desk(ads, model, BRIEF, limits);
  await d.plan();
  await d.start(['c1', 'c2']);
  const c = async (id: string) => (await ads.campaigns()).find((x) => x.id === id)!;
  return { ads, d, c, seen, last: () => d.log().at(-1)! };
}
const planned = async (plan: unknown) => {
  const ads = new Pretend({}), d = new Desk(ads, async () => (typeof plan === 'string' ? plan : JSON.stringify(plan)), BRIEF, LIMITS);
  return { out: await d.plan(), made: await ads.campaigns(), d, ads };
};
const withFirst = (change: object) => ({ campaigns: [{ ...PLAN.campaigns[0], ...change }, PLAN.campaigns[1]] });

test('a plan is created paused, and creating it again makes no second copy', async () => {
  const { made, d, ads } = await planned(PLAN);
  assert.deepEqual(made.map((c) => [c.status, c.daily]), [['paused', 6000], ['paused', 3000]]);
  await d.plan();
  assert.equal((await ads.campaigns()).length, 2);
});

test('a paused plan spends nothing', async () => {
  const { ads } = await planned(PLAN);
  for (let i = 0; i < 5; i++) ads.run();
  assert.deepEqual(await ads.results(), []);
});

test('a plan over the budget creates nothing', async () => {
  const { out, made } = await planned(withFirst({ daily: 71 }));
  assert.equal(out.problem, 'The plan costs more than the budget.');
  assert.equal(made.length, 0);
});

test('a market, reason or amount the brief does not support creates nothing', async () => {
  for (const change of [{ market: 'France' }, { why: 'Germans love tools.' }, { daily: -5 }, { daily: '60' }, { daily: 1e999 }, { market: 'Finland' }]) {
    const { out, made } = await planned(withFirst(change));
    assert.ok(out.problem, JSON.stringify(change));
    assert.equal(made.length, 0);
  }
  assert.ok((await planned('Sure! Here is your plan')).out.problem);
});

test('a small change is made and goes in the log with its reason', async () => {
  const { ads, d, c, last } = await desk(() => move({ campaign: 'c1', do: 'budget', daily: 66, why: 'Going from 60 to 66.' }));
  ads.run(); await d.morning(1);
  assert.equal((await c('c1')).daily, 6600);
  assert.deepEqual([last().result, last().why], ['done', 'Going from 60 to 66.']);
});

test('a big change waits, and only a yes makes it', async () => {
  const { ads, d, c } = await desk(() => move({ campaign: 'c2', do: 'budget', daily: 5, why: 'Weak.' }));
  ads.run(); await d.morning(1);
  assert.equal((await c('c2')).daily, 3000);
  const [w] = d.waiting();
  await d.decide(w.id, true, 1);
  assert.equal((await c('c2')).daily, 500);
  assert.equal(d.waiting().length, 0);
});

test('a no leaves everything as it was, and a late yes does nothing', async () => {
  const { ads, d, c } = await desk(() => move({ campaign: 'c2', do: 'budget', daily: 5, why: 'Weak.' }));
  ads.run(); await d.morning(1);
  const [w] = d.waiting();
  await d.decide(w.id, false, 1);
  await d.decide(w.id, true, 1);
  assert.equal((await c('c2')).daily, 3000);
});

test('the classic slip, cents for euros, is refused', async () => {
  const { ads, d, c, last } = await desk(() => move({ campaign: 'c1', do: 'budget', daily: 6600, why: 'Going up.' }));
  ads.run(); await d.morning(1);
  assert.equal((await c('c1')).daily, 6000);
  assert.equal(last().result, 'refused');
});

test('several small raises cannot add up to more than the budget', async () => {
  const { ads, d } = await desk((day) => JSON.stringify({ moves: ['c1', 'c2'].map((campaign) => ({ campaign, do: 'budget', daily: Math.round((campaign === 'c1' ? 60 : 30) * 1.19 ** day), why: 'More.' })) }));
  for (let day = 1; day <= 10; day++) { ads.run(); await d.morning(day); }
  assert.ok(d.log().some((e) => e.result === 'refused' && /The budget is/.test(e.why)));
  assert.ok((await ads.results()).reduce((s, x) => s + x.spend, 0) <= LIMITS.total);
});

test('a yes that came too late for the money is refused', async () => {
  const { ads, d, c } = await desk((day) => (day === 1 ? move({ campaign: 'c1', do: 'budget', daily: 75, why: 'Up.' }) : '{"moves":[]}'), {}, { ...LIMITS, total: 105_000 });
  ads.run(); await d.morning(1);
  const [w] = d.waiting();
  assert.ok(w);
  await ads.set('c2', { daily: 3500 });
  await d.decide(w.id, true, 1);
  assert.equal((await c('c1')).daily, 6000);
  assert.equal(d.log().at(-1)!.result, 'refused');
});

test('money spent with no sale stops the campaign, and no model is needed', async () => {
  const { ads, d, c } = await desk(() => new Error('down'), { Finland: { sale: 1e12, click: 50 } });
  for (let day = 1; day <= 6; day++) { ads.run(); await d.morning(day); }
  assert.equal((await c('c2')).status, 'paused');
  assert.equal((await c('c1')).status, 'active');
  assert.ok(d.log().some((e) => e.who === 'code' && e.did === 'paused it' && /no sale/.test(e.why)));
});

test('the model is down: it is asked three times, then nothing changes', async () => {
  const { ads, d, c, seen, last } = await desk(() => new Error('down'));
  ads.run(); await d.morning(1);
  assert.equal(seen.asked, 3);
  assert.equal((await c('c1')).daily, 6000);
  assert.equal(last().did, 'changed nothing');
});

test('the same morning run twice makes each change once', async () => {
  const { ads, d, c, seen } = await desk(() => move({ campaign: 'c1', do: 'budget', daily: 66, why: 'Up.' }));
  ads.run();
  await Promise.all([d.morning(1), d.morning(1)]);
  assert.equal(seen.asked, 1);
  assert.equal((await c('c1')).daily, 6600);
});

test('one campaign gets one change a day', async () => {
  const { ads, d, c } = await desk(() => JSON.stringify({ moves: [66, 72].map((daily) => ({ campaign: 'c1', do: 'budget', daily, why: 'Up.' })) }));
  ads.run(); await d.morning(1);
  assert.equal((await c('c1')).daily, 6600);
});

test('the model can pause but never start', async () => {
  const { ads, d, c } = await desk((day) => move({ campaign: 'c2', do: day === 1 ? 'pause' : 'start', why: 'Because.' }));
  ads.run(); await d.morning(1);
  assert.equal((await c('c2')).status, 'paused');
  ads.run(); await d.morning(2);
  assert.equal((await c('c2')).status, 'paused');
  assert.equal(d.waiting().length, 1);
});

test('a reason with a number nobody measured goes to a person', async () => {
  const { ads, d, c } = await desk(() => move({ campaign: 'c1', do: 'budget', daily: 66, why: 'Cost per sale fell to 3.17.' }));
  ads.run(); await d.morning(1);
  assert.equal((await c('c1')).daily, 6000);
  assert.match(d.log().at(-1)!.why, /3\.17 is not in the results/);
  assert.equal(strange('spent 1,204.50 for 6 sales', 'spent 1204.50'), null);
});

test('unknown campaigns and unknown actions do nothing', async () => {
  const { ads, d } = await desk(() => JSON.stringify({ moves: [{ campaign: 'c9', do: 'budget', daily: 5, why: '' }, { campaign: 'c1', do: 'delete', why: '' }, null] }));
  const before = await ads.campaigns();
  ads.run(); await d.morning(1);
  assert.deepEqual(await ads.campaigns(), before);
  assert.equal(d.log().filter((e) => e.result === 'refused').length, 3);
});

test('whatever the model says for a hundred runs, the budget holds', async () => {
  for (let seed = 1; seed <= 100; seed++) {
    let n = seed;
    const r = () => ((n = (n * 48271) % 2147483647) / 2147483647);
    const ads = new Pretend({}, seed), wild: Model = async (s) => (s.startsWith('You plan') ? JSON.stringify(PLAN)
      : JSON.stringify({ moves: Array.from({ length: 4 }, () => ({ campaign: r() < 0.5 ? 'c1' : 'c2', do: ['budget', 'pause', 'start'][Math.floor(r() * 3)], daily: r() * 400, why: '' })) }));
    const d = new Desk(ads, wild, BRIEF, LIMITS);
    await d.plan(); await d.start(['c1', 'c2']);
    for (let day = 1; day <= LIMITS.days; day++) {
      ads.run(); await d.morning(day);
      for (const w of d.waiting()) await d.decide(w.id, r() < 0.7, day);
    }
    const spent = (await ads.results()).reduce((s, x) => s + x.spend, 0);
    assert.ok(spent <= LIMITS.total, `seed ${seed} spent ${spent}`);
  }
});
