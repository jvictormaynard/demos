import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from './rfq.mjs';
const rfq = R.readRfq(R.EMAIL.text), lines = R.check(rfq), all = { replies: R.REPLIES, alternates: { 4: true } };

test('reads quantity, part number, condition and date from the e-mail', () => {
  assert.equal(rfq.lines.length, 4);
  assert.deepEqual(rfq.lines[0].accept, ['OH', 'NS', 'NE']);
  assert.deepEqual(rfq.lines[2].accept, ['NE', 'NS']);
  assert.equal(rfq.needBy, '2027-01-14');
  for (const l of rfq.lines) assert.ok(R.EMAIL.text.includes(l.source));
});
test('splits a line between stock and the market', () => {
  assert.deepEqual(lines.map(l => [l.fromStock, l.toSource]), [[2, 0], [0, 1], [2, 2], [6, 0]]);
});
test('only missing parts go to all three channels', () => {
  const q = R.requests(lines, rfq.needBy);
  assert.equal(q.length, 3);
  for (const c of q) assert.deepEqual(c.lines.map(l => [l.pn, l.qty]), [['EX-1180-22', 1], ['EX-4402-15', 2]]);
});
test('the price comes from past sales unless the margin is too low', () => {
  assert.equal(R.stockPrice(R.ERP['EX-3301-07']).price, 1940);
  const nozzle = R.stockPrice(R.ERP['EX-4402-15']);
  assert.equal(nozzle.price, nozzle.floor);
  assert.ok((nozzle.price - 940) / nozzle.price >= 0.18);
});
test('a cheap offer without a certificate is refused', () => {
  const c = R.compare(lines[1], R.REPLIES, rfq.needBy);
  assert.equal(c.all.find(r => r.id === 'r3').no[0], 'no release certificate');
  assert.match(c.all.find(r => r.id === 'r6').no[0], /overhauled/);
  assert.equal(c.best.id, 'r1');
});
test('an offer that arrives after the date is refused', () => {
  const c = R.compare(lines[2], R.REPLIES, rfq.needBy);
  assert.match(c.all.find(r => r.id === 'r2').no[0], /too late/);
  assert.equal(c.best.id, 'r4');
});
test('the quote stays blocked until every part has a source', () => {
  const q = R.quote(rfq, { alternates: { 4: true } });
  assert.equal(q.complete, false);
  assert.equal(R.quote(rfq, all).blocks.length, 0);
});
test('a replacement part number needs a yes from a person', () => {
  assert.match(R.quote(rfq, { replies: R.REPLIES }).blocks[0], /EX-0907-05 can replace EX-0907-03/);
});
test('a person can change the price, but not below the floor', () => {
  assert.equal(R.quote(rfq, { ...all, prices: { '1s': 2000 } }).blocks.length, 0);
  assert.match(R.quote(rfq, { ...all, prices: { '1s': 1500 } }).blocks[0], /below the lowest/);
  assert.equal(R.quote(rfq, { ...all, prices: { '1s': NaN } }).blocks.length, 1);
});
test('a person can choose another valid offer, never a refused one', () => {
  assert.equal(R.quote(rfq, { ...all, choice: { 2: 'r5' } }).rows.find(r => r.line === 2).from, 'Talin Parts');
  assert.equal(R.quote(rfq, { ...all, choice: { 2: 'r3' } }).rows.find(r => r.line === 2).from, 'Norvik Rotor');
});
test('totals add up and keep the margin rule', () => {
  const q = R.quote(rfq, all);
  assert.equal(q.total, q.rows.reduce((t, r) => t + r.price * r.qty, 0));
  assert.ok(q.margin >= 0.18);
});
