import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { Desk, TEXT_ONLY } from '../src/desk.ts';
import { claude, incoming, serve, whatsapp } from '../src/server.ts';
import type { Model } from '../src/assistant.ts';

const shop = { find: async () => [], order: async () => null };
const echo: Model = async (_s, talk) => JSON.stringify({ responder: 'Li: ' + talk.split('\n').filter((l) => !l.startsWith('ASSISTENTE')).join(' / ') });
const desk = (model = echo, file?: string, fail = 0) => {
  const sent: string[] = [];
  const d = new Desk({ shop, model, system: '', send: async (p, t) => { if (fail-- > 0) throw new Error('down'); sent.push(`${p}: ${t}`); } }, file);
  return { d, sent };
};
const keys = { secret: 's3', verify: 'v', staff: 'st' };
const delivery = (...m: object[]) => ({ entry: [{ changes: [{ value: { messages: m } }] }] });
const text = (id: string, body: string, from = '351900') => ({ id, from, type: 'text', text: { body } });
async function online(d: Desk, use: (url: string, post: (body: object, secret?: string) => Promise<number>) => Promise<void>) {
  const s = serve(d, keys).listen(0, '127.0.0.1');
  await new Promise((ok) => s.once('listening', ok));
  const url = `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
  try {
    await use(url, async (body, secret = 's3') => {
      const raw = JSON.stringify(body);
      return (await fetch(url + '/webhook', { method: 'POST', body: raw, headers: { 'x-hub-signature-256': 'sha256=' + createHmac('sha256', secret).update(raw).digest('hex') } })).status;
    });
  } finally { s.closeAllConnections(); s.close(); }
}

test('answers a signed message, once, even when it is delivered again', async () => {
  const { d, sent } = desk();
  await online(d, async (_u, post) => {
    assert.deepEqual(await Promise.all([1, 2, 3].map(() => post(delivery(text('a', 'Olá'))))), [200, 200, 200]);
    await d.resume();
  });
  assert.deepEqual(sent, ['351900: Li: CLIENTE: Olá']);
});
test('refuses a message that was not signed by WhatsApp', async () => {
  const { d, sent } = desk();
  await online(d, async (_u, post) => assert.equal(await post(delivery(text('a', 'Olá')), 'wrong'), 401));
  await d.resume();
  assert.deepEqual(sent, []);
});
test('proves the address to WhatsApp only with the right word', async () => {
  await online(desk().d, async (u) => {
    assert.equal(await (await fetch(u + '/webhook?hub.verify_token=v&hub.challenge=77')).text(), '77');
    assert.equal((await fetch(u + '/webhook?hub.verify_token=x&hub.challenge=77')).status, 403);
  });
});
test('read receipts are not messages, and a photo gets a kind answer', async () => {
  assert.deepEqual(incoming({ entry: [{ changes: [{ value: { statuses: [{ id: 'z' }] } }] }] }), []);
  const { d, sent } = desk();
  await d.take(incoming(delivery({ id: 'f', from: '351900', type: 'image', image: {} }))[0]);
  assert.deepEqual(sent, ['351900: ' + TEXT_ONLY]);
});
test('two quick messages from one customer are answered in order', async () => {
  let running = 0, most = 0;
  const { d, sent } = desk(async (s, t) => { most = Math.max(most, ++running); await new Promise((ok) => setTimeout(ok, 15)); running--; return echo(s, t); });
  await Promise.all([d.take({ id: '1', phone: 'A', text: 'um' }), d.take({ id: '2', phone: 'A', text: 'dois' })]);
  assert.equal(most, 1);
  assert.match(sent.at(-1)!, /um.*dois/);
});
test('a message is still there after a crash or while WhatsApp is down', async () => {
  const file = mkdtempSync(tmpdir() + '/loja-') + '/loja.db';
  await desk(echo, file, 1).d.take({ id: '1', phone: 'A', text: 'Está aí?' });
  const { d, sent } = desk(echo, file);
  await d.resume(); await d.resume();
  assert.deepEqual(sent, ['A: Li: CLIENTE: Está aí?']);
});
test('after a hand-over the assistant keeps quiet until staff give the talk back', async () => {
  const { d, sent } = desk(async (_s, t) => (t.includes('avariada') && !t.includes('obrigada') ? '{"pessoa":"coluna avariada"}' : '{"responder":"De nada."}'));
  await d.take({ id: '1', phone: 'A', text: 'A coluna veio avariada' });
  await d.take({ id: '2', phone: 'A', text: 'Então?' });
  assert.equal(sent.length, 1);
  await online(d, async (u) => {
    const h = { authorization: 'Bearer st' };
    assert.equal((await fetch(u + '/pessoas')).status, 404);
    const [w] = await (await fetch(u + '/pessoas', { headers: h })).json() as any[];
    assert.deepEqual([w.why, w.talk.length], ['coluna avariada', 3]);
    assert.equal((await fetch(u + '/pessoas/A', { method: 'DELETE', headers: h })).status, 204);
  });
  await d.take({ id: '3', phone: 'A', text: 'Já resolvi, obrigada' });
  assert.equal(sent.at(-1), 'A: De nada.');
});
test('speaks to the model and to WhatsApp in their own format', async () => {
  const got: any[] = [];
  const s = createServer(async (q, r) => {
    let b = ''; for await (const c of q) b += c;
    got.push([q.url, q.headers.authorization ?? q.headers['x-api-key'], JSON.parse(b)]);
    r.writeHead(b.includes('falha') ? 500 : 200).end(JSON.stringify({ content: [{ type: 'text', text: 'ok' }] }));
  }).listen(0, '127.0.0.1');
  await new Promise((ok) => s.once('listening', ok));
  const url = `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
  assert.equal(await claude('k', url + '/v1/messages')('regras', 'CLIENTE: Olá'), 'ok');
  await whatsapp('t', '99', url)('351900', 'Olá');
  await assert.rejects(whatsapp('t', '99', url)('351900', 'falha'), /answered 500/);
  assert.deepEqual([got[0][1], got[0][2].system, got[1][0], got[1][1], got[1][2].text.body], ['k', 'regras', '/99/messages', 'Bearer t', 'Olá']);
  s.closeAllConnections(); s.close();
});
