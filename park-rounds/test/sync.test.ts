import test from 'node:test';
import assert from 'node:assert/strict';
import { decide, newPhone, receive, record, sync, type Change, type Check, type Phone } from '../src/sync.ts';
import { accept, newOffice } from '../src/office.ts';

const fine: Check = { state: 'fine', note: '' };
const bad = (note: string): Check => ({ state: 'problem', note });

function setup() {
  let phone = newPhone(), office = newOffice(), n = 0;
  const w = {
    signal: true, loseAnswer: 0, sent: [] as Change[],
    get phone() { return phone; }, get office() { return office; },
    put(key: string, check: Check) { phone = record(phone, key, check, `p${++n}`); },
    decide(key: string, keep: 'mine' | 'theirs') { phone = decide(phone, key, keep, `p${++n}`); },
    fromOffice(key: string, check: Check) {
      const version = (office.items[key]?.version ?? 0) + 1;
      office = { ...office, items: { ...office.items, [key]: { check, version } } };
    },
    pull() { phone = receive(phone, office.items); },
    restart() { phone = JSON.parse(JSON.stringify(phone)); },
    during: undefined as undefined | (() => void),
    sync: () => sync(() => phone, (p: Phone) => { phone = p; }, async (change) => {
      if (!w.signal) throw new Error('no signal');
      w.sent.push(change);
      const [next, answer] = accept(office, change);
      office = next;
      w.during?.(); w.during = undefined;
      if (w.loseAnswer-- > 0) throw new Error('the answer never came');
      return answer;
    }),
  };
  return w;
}

test('a whole round without signal arrives complete when the signal comes back', async () => {
  const w = setup();
  w.signal = false;
  w.put('mill/swings', fine); w.put('mill/slide', bad('Crack at the top')); w.put('ferry/bench', fine);
  assert.equal(await w.sync(), false);
  assert.equal(w.phone.queue.length, 3);
  w.signal = true;
  assert.equal(await w.sync(), true);
  assert.equal(w.phone.queue.length, 0);
  assert.deepEqual(w.office.items['mill/slide']?.check, bad('Crack at the top'));
  assert.equal(Object.keys(w.office.items).length, 3);
});

test('typing a note sends the last text, not one change per letter', async () => {
  const w = setup();
  for (const t of ['B', 'Bo', 'Bolt', 'Bolt loose']) w.put('mill/swings', bad(t));
  await w.sync();
  assert.equal(w.sent.length, 1);
  assert.equal(w.office.items['mill/swings']?.check.note, 'Bolt loose');
});

test('the change arrived but the answer got lost: sending again changes nothing', async () => {
  const w = setup();
  w.loseAnswer = 1;
  w.put('mill/swings', fine);
  assert.equal(await w.sync(), false);
  assert.equal(await w.sync(), true);
  assert.equal(w.office.items['mill/swings']?.version, 1);
  assert.equal(w.sent[0]?.id, w.sent[1]?.id);
});

test('an edit after a lost answer is not mistaken for someone else’s change', async () => {
  const w = setup();
  w.loseAnswer = 1;
  w.put('mill/swings', fine);
  await w.sync();
  w.put('mill/swings', bad('Chain worn'));
  assert.equal(await w.sync(), true);
  assert.deepEqual(w.phone.clashes, {});
  assert.equal(w.office.items['mill/swings']?.check.note, 'Chain worn');
});

test('an edit made while a change is on its way is sent next', async () => {
  const w = setup();
  w.put('mill/swings', fine);
  w.during = () => w.put('mill/swings', bad('Seat split'));
  assert.equal(await w.sync(), true);
  assert.equal(w.office.items['mill/swings']?.check.note, 'Seat split');
  assert.equal(w.phone.queue.length, 0);
});

test('the phone restarts in the middle and nothing is lost or repeated', async () => {
  const w = setup();
  w.loseAnswer = 1;
  w.put('mill/swings', fine); w.put('mill/slide', fine);
  await w.sync();
  w.restart();
  await w.sync();
  assert.equal(w.office.items['mill/swings']?.version, 1);
  assert.equal(w.office.items['mill/slide']?.version, 1);
});

for (const keep of ['mine', 'theirs'] as const) {
  test(`the office changed the same item: both are kept until the inspector picks ${keep}`, async () => {
    const w = setup();
    w.signal = false;
    w.put('abbot/gate', bad('Shuts too fast'));
    w.fromOffice('abbot/gate', bad('Closed for repair'));
    w.signal = true;
    await w.sync();
    assert.equal(w.phone.clashes['abbot/gate']?.mine.note, 'Shuts too fast');
    assert.equal(w.phone.clashes['abbot/gate']?.theirs.check.note, 'Closed for repair');
    assert.equal(w.office.items['abbot/gate']?.check.note, 'Closed for repair');
    w.decide('abbot/gate', keep);
    await w.sync();
    const want = keep === 'mine' ? 'Shuts too fast' : 'Closed for repair';
    assert.equal(w.office.items['abbot/gate']?.check.note, want);
    assert.equal(w.phone.items['abbot/gate']?.check.note, want);
    assert.deepEqual(w.phone.clashes, {});
  });
}

test('both wrote the same thing: nobody is asked', async () => {
  const w = setup();
  w.fromOffice('ferry/saw', fine);
  w.put('ferry/saw', fine);
  await w.sync();
  assert.deepEqual(w.phone.clashes, {});
});

test('one clash does not hold back the other items', async () => {
  const w = setup();
  w.fromOffice('abbot/gate', bad('Closed for repair'));
  w.put('abbot/gate', fine); w.put('abbot/zip', fine);
  assert.equal(await w.sync(), true);
  assert.equal(w.office.items['abbot/zip']?.check.state, 'fine');
  assert.equal(Object.keys(w.phone.clashes).length, 1);
});

test('news from the office never overwrites work waiting on the phone', () => {
  const w = setup();
  w.put('mill/swings', bad('Bolt loose'));
  w.fromOffice('mill/swings', fine); w.fromOffice('mill/slide', fine);
  w.pull();
  assert.equal(w.phone.items['mill/swings']?.check.note, 'Bolt loose');
  assert.equal(w.phone.items['mill/slide']?.check.state, 'fine');
});

test('a thousand random days end with phone and office saying the same', async () => {
  let seed = 7;
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const keys = ['a', 'b', 'c'];
  for (let day = 0; day < 1000; day++) {
    const w = setup();
    for (let i = 0; i < 25; i++) {
      const key = keys[rnd(3)]!, what = rnd(8);
      if (what < 3) w.put(key, rnd(2) ? fine : bad(`p${day}-${i}`));
      else if (what === 3) w.fromOffice(key, bad(`o${day}-${i}`));
      else if (what === 4) w.signal = !w.signal;
      else if (what === 5) w.loseAnswer = rnd(3);
      else if (what === 6) w.restart();
      else await w.sync();
    }
    w.signal = true; w.loseAnswer = 0;
    for (let i = 0; i < 9 && (w.phone.queue.length || Object.keys(w.phone.clashes).length); i++) {
      await w.sync();
      for (const key of Object.keys(w.phone.clashes)) w.decide(key, rnd(2) ? 'mine' : 'theirs');
    }
    w.pull();
    assert.equal(w.phone.queue.length, 0);
    for (const key of keys) assert.deepEqual(w.phone.items[key]?.check, w.office.items[key]?.check, `day ${day} ${key}`);
  }
});
