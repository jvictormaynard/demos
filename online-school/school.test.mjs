import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from './school.mjs';
const s0 = S.START();
test('the same payment notice twice is recorded once', () => {
  const n = { id: 'pay_200', student: 'mina', amount: 600 };
  const a = S.payment(s0, n), b = S.payment(a.state, n);
  assert.equal(S.paid(b.state, 'mina'), 1200);
  assert.match(b.note, /already recorded/);
});
test('two real payments of the same amount both count', () => assert.equal(S.paid(s0, 'jonas'), 1200));
test('a payment for an unknown student changes nothing', () => assert.equal(S.payment(s0, { id: 'x', student: 'nobody', amount: 5 }).state, s0));
test('two devices at the same time count once', () => {
  assert.equal(S.minutes([[0, 30], [10, 42], [80, 90]]), 52);
  assert.equal(S.minutes([[0, 90], [0, 90]]), 90);
  assert.equal(S.minutes([[-10, 200]]), 90);
});
test('52 of 90 minutes is not a full lesson', () => assert.equal(S.lessons(s0, 'jonas')[7].status, 'short'));
test('payment decides which lessons open', () => assert.deepEqual(['mina', 'priya', 'luis'].map(x => S.openLessons(s0, x)), [4, 8, 0]));
test('only a teacher can excuse a lesson, and with a reason', () => {
  assert.equal(S.excuse(s0, 'student', 'tomas', 1, 'ill').state, s0);
  assert.equal(S.excuse(s0, 'teacher', 'tomas', 1, ' ').state, s0);
  assert.equal(S.excuse(s0, 'teacher', 'tomas', 0, 'ill').state, s0);
  assert.deepEqual(S.missing(S.excuse(s0, 'teacher', 'tomas', 1, 'ill').state, 'tomas'), []);
});
test('a certificate needs payment, lessons and the final task', () => {
  assert.deepEqual(S.missing(s0, 'mina'), ['$600 still to pay']);
  assert.deepEqual(S.missing(s0, 'jonas'), ['5 of 6 lessons']);
  assert.deepEqual(S.missing(s0, 'aiko'), ['final task not marked']);
  assert.equal(S.issue(s0, 'office', 'mina').state, s0);
});
test('asking twice gives one certificate number', () => {
  const a = S.issue(s0, 'office', 'priya'), b = S.issue(a.state, 'office', 'priya');
  assert.equal(b.state.certificates.length, 1);
  assert.match(b.note, /HE-21-001/);
  assert.equal(S.issue(s0, 'teacher', 'priya').state, s0);
});
test('the teacher never receives payment data', () => {
  for (const r of S.view(s0, 'teacher')) assert.ok(!('paid' in r) && !('missing' in r) && !('open' in r));
});
test('a student only receives their own record', () => assert.deepEqual(S.view(s0, 'student', 'mina').map(r => r.id), ['mina']));
