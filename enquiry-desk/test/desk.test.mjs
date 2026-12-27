// Runs against the real n8n started by ./up.sh, with a stand-in for the model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const cwd = new URL('..', import.meta.url);
const url = 'http://127.0.0.1:5699/webhook/';
const sql = (q) => JSON.parse(execFileSync('docker', ['compose', 'exec', '-T', 'db', 'psql', '-U', 'desk', '-qtAc',
  `select coalesce(json_agg(t), '[]') from (${q}) t`], { cwd, encoding: 'utf8' }));
const post = async (path, body, headers = {}) => {
  const r = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  return { code: r.status, ...(await r.json().catch(() => ({}))) };
};
const staff = { 'x-staff-key': 'staff-for-trying' };
let n = 0;
const enquiry = (mode, message = 'The boiler in AB1 2CD has no hot water.') =>
  ({ delivery_id: `test-${process.pid}-${++n}`, name: 'Ann Low', contact: 'ann@example.com', message: `${message} [${mode}]` });
const row = (id) => sql(`select * from enquiries where id = ${Number(id)}`)[0];
async function decided(id) {
  for (let i = 0; i < 120; i++) {
    const r = row(id);
    if (r.status !== 'received') return r;
    await new Promise((ok) => setTimeout(ok, 250));
  }
  throw new Error(`enquiry ${id} was never decided`);
}
const run = async (mode, message) => decided((await post('enquiry', enquiry(mode, message))).id);
const calls = (mode) => JSON.parse(execFileSync('docker', ['compose', 'exec', '-T', 'model', 'wget', '-qO-', 'http://127.0.0.1:8080'], { cwd, encoding: 'utf8' }))[mode] ?? 0;

test('an ordinary repair reaches the desk with its facts and a draft', async () => {
  const r = await run('good');
  assert.equal(r.route, 'repair');
  assert.deepEqual(r.facts, { postcode: 'AB1 2CD', equipment: 'boiler' });
  assert.match(r.draft, /Which make/);
  assert.equal(r.status, 'waiting');
});
test('the customer hears back before the model has answered', async () => {
  const t = Date.now(), a = await post('enquiry', enquiry('slow'));
  assert.equal(a.code, 202);
  assert.ok(Date.now() - t < 2500);
  assert.equal(row(a.id).status, 'received');
  assert.equal((await decided(a.id)).route, 'repair');
});
test('the same delivery ten times at once is one enquiry and one model call', async () => {
  const before = calls('good'), e = enquiry('good');
  const all = await Promise.all(Array.from({ length: 10 }, () => post('enquiry', e)));
  assert.equal(all.filter((a) => a.id).length, 1);
  assert.equal(all.filter((a) => a.repeated).length, 9);
  await decided(all.find((a) => a.id).id);
  assert.equal(calls('good') - before, 1);
});
test('ten people pressing send at once send one reply', async () => {
  const r = await run('good');
  const all = await Promise.all(Array.from({ length: 10 }, (_, i) => post('send', { id: r.id, by: `person ${i}`, text: r.draft }, staff)));
  assert.equal(all.filter((a) => a.sent).length, 1);
  assert.equal(all.filter((a) => a.code === 409).length, 9);
  assert.equal(sql(`select * from outbox where enquiry_id = ${r.id}`).length, 1);
});
test('nobody sends without the staff key, a name or a text', async () => {
  const r = await run('good');
  assert.equal((await post('send', { id: r.id, by: 'Ann', text: 'hi' })).code, 403);
  assert.equal((await post('send', { id: r.id, by: '', text: 'hi' }, staff)).code, 409);
  assert.equal((await post('send', { id: r.id, by: 'Ann', text: ' ' }, staff)).code, 409);
  assert.equal(row(r.id).status, 'waiting');
});
test('gas goes to a phone call and the model is not asked', async () => {
  const before = calls('good');
  const r = await run('good', 'I can smell gas near the boiler');
  assert.equal(r.route, 'call now');
  assert.equal(calls('good'), before);
});
test('the model fails twice and answers on the third try', async () => assert.equal((await run('flaky')).route, 'repair'));
test('the model stays down: a person gets it, with the reason', async () => {
  const r = await run('down');
  assert.equal(r.route, 'person');
  assert.match(r.reason, /nobody has read this yet/);
  assert.equal(calls('down'), 3);
});
test('an answer that is not JSON goes to a person', async () => assert.equal((await run('rambles')).route, 'person'));
test('quoting words the customer never wrote goes to a person', async () => assert.match((await run('misquotes')).reason, /not in the message/));
test('an invented postcode is left out and said so', async () => {
  const r = await run('invents');
  assert.equal(r.facts.postcode, undefined);
  assert.match(r.reason, /postcode/);
});
test('a draft with a price or a day is replaced', async () => {
  const r = await run('promises');
  assert.doesNotMatch(r.draft, /tomorrow|80/);
  assert.match(r.reason, /promise/);
});
test('a phone number the model came up with is not sent', async () => assert.doesNotMatch((await run('phones')).draft, /0800/));
test('a complaint goes to a person', async () => assert.equal((await run('complains')).route, 'person'));
test('a sales pitch gets no draft', async () => {
  const r = await run('sells', 'We can boost your ranking on Google');
  assert.deepEqual([r.route, r.draft], ['no reply', '']);
});
test('a form with a field missing is told which one', async () => {
  const a = await post('enquiry', { name: 'Ann', message: 'No hot water at all' });
  assert.deepEqual([a.code, a.missing], [400, ['contact']]);
});
test('text that looks like SQL is only text', async () => {
  const r = await run('good', "Boiler'); drop table outbox; -- $1 {{ 1+1 }}");
  assert.match(r.message, /drop table outbox; -- \$1 \{\{ 1\+1 \}\}/);
  assert.ok(sql('select count(*) from outbox'));
});
test('a run that died halfway is picked up within a minute', async () => {
  const id = sql(`select 1`) && execFileSync('docker', ['compose', 'exec', '-T', 'db', 'psql', '-U', 'desk', '-qtAc',
    `insert into enquiries (key, name, contact, message, received_at) values ('old-${process.pid}', 'Ann', 'a@example.com', 'No heating', now() - interval '10 minutes') returning id`], { cwd, encoding: 'utf8' });
  for (let i = 0; i < 80 && row(id).status === 'received'; i++) await new Promise((ok) => setTimeout(ok, 1000));
  assert.deepEqual([row(id).status, row(id).route], ['waiting', 'person']);
});
