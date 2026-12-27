import test from 'node:test'; import assert from 'node:assert/strict';
import { monthly, shared, slots, book } from './staff.mjs';
const now = new Date('2027-01-07T12:00:00Z'); // a Thursday
const ok = { role: 'books', hours: 30, name: 'Dana Cole', email: 'dana@example.com', you: 'New York' };
test('monthly price uses 52 weeks over 12 months', () => assert.equal(monthly(13, 30), 1690));
test('Buenos Aires is two hours ahead of New York in January and one in July', () => {
  assert.equal(shared('New York', 'Buenos Aires', now).gap, 2);
  assert.equal(shared('New York', 'Buenos Aires', new Date('2027-07-07T12:00:00Z')).gap, 1);
});
test('shared hours shrink with the distance', () => {
  assert.equal(shared('New York', 'Bogotá', now).hours, 8);
  assert.equal(shared('Los Angeles', 'Buenos Aires', now).hours, 4);
});
test('call times skip today and the weekend', () => {
  const days = [...new Set(slots(now).map(s => s.at.slice(0, 10)))];
  assert.deepEqual(days, ['2027-01-08', '2027-01-11', '2027-01-12']);
});
test('the booking carries the role, hours and price', () => {
  const r = book([], { ...ok, at: slots(now)[0].at }, now);
  assert.equal(r.brief.monthly, 1690); assert.equal(r.brief.role, 'Bookkeeper'); assert.equal(r.state.length, 1);
});
test('one time takes one call', () => {
  const at = slots(now)[0].at, a = book([], { ...ok, at }, now), b = book(a.state, { ...ok, at }, now);
  assert.match(b.error, /just taken/); assert.equal(b.state.length, 1);
});
test('a wrong e-mail or a missing time stops the booking with the reason', () => {
  assert.match(book([], { ...ok, email: 'dana@', at: slots(now)[0].at }, now).error, /e-mail/);
  assert.match(book([], ok, now).error, /time/);
});
