import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import WebSocket from 'ws';
import { Call, GREETING, type ToTwilio } from '../src/call.ts';
import { Diary, spoken } from '../src/diary.ts';
import { anthropic, type Line, type Model } from '../src/model.ts';
import { sign, start } from '../src/server.ts';

const now = () => '2027-01-04 09:00';
const SLOTS = ['2027-01-04 08:40', '2027-01-05 10:20', '2027-01-05 15:00', '2027-01-06 09:40'];
const FREE = 'DO free {"from":"2027-01-05"}';
const BACK = 'DO read_back {"slot":"2027-01-05 10:20","name":"Ada Okafor","pet":"Biscuit","reason":"a limp"}';
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** A stand-in model: each answer in turn, or a function that decides. */
function script(...answers: (string | ((l: Line[], s: AbortSignal) => AsyncIterable<string>))[]) {
  const seen: Line[][] = [];
  const model: Model = async function* (_s, lines, stop) {
    seen.push(structuredClone(lines));
    const a = answers.shift();
    if (a === undefined) throw new Error('no answer left');
    if (typeof a === 'string') yield* a.match(/[\s\S]{1,7}/g)!;
    else yield* a(lines, stop);
  };
  return { model, seen, left: answers };
}
function ring(model: Model, o = {}, diary = new Diary(), id = 'CA1') {
  diary.open(SLOTS);
  const sent: ToTwilio[] = [];
  const call = new Call(diary, model, (m) => sent.push(m), { now, ...o });
  const spokenText = () => sent.map((m) => (m.type === 'text' ? m.token : '')).join('');
  const says = (voicePrompt: string) => call.receive({ type: 'prompt', voicePrompt, last: true });
  call.receive({ type: 'setup', callSid: id, from: '+447700900123' });
  return { call, sent, diary, says, spokenText, last: () => sent.at(-1) };
}

test('a visit is booked only after the details were read back and agreed', async () => {
  const { model, seen } = script(FREE, 'I have 10:20 on Tuesday. Does that suit you?', BACK, 'DO book {}', 'DO book {}', 'DO goodbye {}');
  const r = ring(model);
  await r.says('Can I bring my dog in on Tuesday?');
  await r.says('Yes. Ada Okafor, and the dog is Biscuit, he limps');
  assert.match(r.spokenText(), /Biscuit on Tuesday 5 January at 10:20, under the name Ada Okafor/);
  assert.equal(r.diary.bookings().length, 0);
  await r.says('Yes please');
  assert.equal(r.diary.bookings()[0].slot, '2027-01-05 10:20');
  assert.match(r.spokenText(), /That's booked/);
  await r.says('No thanks, bye');
  assert.match(seen.at(-1)!.at(-1)!.text, /already saved/);
  assert.equal(r.diary.bookings().length, 1);
  assert.equal(r.diary.call('CA1')!.outcome, 'booked');
});

test('a "yes" that cuts the read-back short makes the desk read it again', async () => {
  const { model } = script(FREE, 'There is 10:20.', BACK, 'DO book {}', 'DO book {}');
  const r = ring(model);
  await r.says('Tuesday?'); await r.says('That one');
  await r.call.receive({ type: 'interrupt', utteranceUntilInterrupt: 'Biscuit on Tuesday' });
  await r.says('Yes yes');
  assert.equal(r.diary.bookings().length, 0);
  assert.match(r.spokenText(), /Let me say that once more/);
  await r.says('Yes');
  assert.equal(r.diary.bookings().length, 1);
  r.call.closed();
});

test('two callers agree to the same time: one gets it and the other is told', async () => {
  const diary = new Diary();
  const a = ring(script(FREE, 'There is 10:20.', BACK, 'DO book {}').model, {}, diary, 'CA1');
  const b = ring(script(FREE, 'There is 10:20.', BACK, 'DO book {}', 'Sorry, that one has just gone.').model, {}, diary, 'CA2');
  for (const r of [a, b]) { await r.says('Tuesday?'); await r.says('That one'); }
  await Promise.all([a.says('Yes'), b.says('Yes')]);
  assert.equal(diary.bookings().length, 1);
  assert.match(b.spokenText(), /just gone/);
  assert.doesNotMatch(b.spokenText(), /That's booked/);
  a.call.closed(); b.call.closed();
});

test('an emergency goes to a person without asking the model', async () => {
  for (const words of ["My cat has collapsed", "he can't breathe properly", 'She ate a whole bar of chocolate']) {
    const s = script();
    const r = ring(s.model);
    await r.says(words);
    assert.equal(s.seen.length, 0);
    assert.equal(r.last()!.type, 'end');
    assert.match(r.diary.call('CA1')!.note, /^Urgent/);
  }
});

test('the model says "booked", a price, or a time the diary never gave: the caller does not hear it', async () => {
  const { model } = script("You're booked for Tuesday. What is your name?", 'It costs £45. Shall I look for a time?', 'I can do 11:15 tomorrow. Would that work?', 'Twenty to four is free.', 'Shall I look at Wednesday?');
  const r = ring(model);
  await r.says('Tuesday please'); await r.says('How much is it?'); await r.says('Tomorrow?'); await r.says('Later?');
  assert.doesNotMatch(r.spokenText(), /booked for|£|11:15|four/);
  assert.match(r.spokenText(), /What is your name\? Shall I look for a time\? Would that work\? Shall I look at Wednesday\?/);
  r.call.closed();
});

test('the model books without a read-back, or a time that is not free: nothing is saved', async () => {
  const { model, seen } = script('DO book {}', BACK, 'Which day would suit you?');
  const r = ring(model);
  await r.says('Book me in');
  assert.equal(r.diary.bookings().length, 0);
  assert.match(seen[1].at(-1)!.text, /Nothing has been read back/);
  assert.match(seen[2].at(-1)!.text, /isn't free/);
  r.call.closed();
});

test('after an interruption the model is told only what the caller heard', async () => {
  const s = script('We open the diary by day. Mornings are quieter. Which day?', 'Fine.');
  const r = ring(s.model);
  await r.says('Hello');
  await r.call.receive({ type: 'interrupt', utteranceUntilInterrupt: 'We open the' });
  await r.says('Tuesday');
  const heard = s.seen[1].map((l) => l.text).join('|');
  assert.match(heard, /We open the \(the caller spoke here\)/);
  assert.doesNotMatch(heard, /quieter/);
  r.call.closed();
});

test('the caller speaks again while the model is thinking: the old answer is dropped', async () => {
  const { model } = script(async function* () { yield 'About Tuesday. '; await pause(60); yield 'Old words here. '; }, 'Wednesday it is.');
  const r = ring(model);
  const first = r.says('Tuesday'); await pause(20);
  await r.says('No, Wednesday'); await first;
  assert.doesNotMatch(r.spokenText(), /Old words/);
  assert.match(r.spokenText(), /Wednesday it is/);
  r.call.closed();
});

test('sentences are spoken as they arrive', async () => {
  let r: ReturnType<typeof ring>, early = '';
  const { model } = script(async function* () { yield 'Of course. Which'; await pause(5); early = r.spokenText(); yield ' day?'; });
  r = ring(model);
  await r.says('Hello');
  assert.match(early, /Of course\./);
  assert.doesNotMatch(early, /Which/);
  r.call.closed();
});

test('a slow model: "One moment", then a person', async () => {
  const { model } = script(async function* () { await pause(10_000); yield 'late'; });
  const r = ring(model, { slow: 20, tooSlow: 60 });
  await r.says('Hello');
  assert.match(r.spokenText(), /One moment\./);
  assert.equal(r.diary.call('CA1')!.outcome, 'person');
  assert.equal(r.diary.call('CA1')!.note, 'The model took too long');
});

test('a model that fails or goes round in circles ends with a person', async () => {
  for (const s of [script(), script('DO dance {}', 'DO free {broken}', 'DO book {}')]) {
    const r = ring(s.model);
    await r.says('Hello');
    assert.equal(r.diary.call('CA1')!.outcome, 'person');
  }
});

test('0 on the keypad goes to a person', async () => {
  const r = ring(script().model);
  await r.call.receive({ type: 'dtmf', digit: '0' });
  assert.equal(JSON.parse((r.last() as { handoffData: string }).handoffData).outcome, 'person');
});

test('silence: one question, then goodbye and a call to return', async () => {
  const { model } = script();
  const diary = new Diary(), sent: ToTwilio[] = [];
  const call = new Call(diary, model, (m) => sent.push(m), { now, quiet: 5 - GREETING.length * 70 });
  await call.receive({ type: 'setup', callSid: 'CA1', from: '+447700900123' });
  await pause(20);
  assert.ok(sent.some((m) => m.type === 'text' && /still there/.test(m.token)));
  await pause(100);
  assert.equal(diary.call('CA1')!.outcome, 'ring back');
});

test('the caller hangs up: what they wanted is kept', async () => {
  const r = ring(script('What is the name?').model);
  await r.says('I need to move my rabbit appointment');
  r.call.closed();
  assert.deepEqual({ ...r.diary.call('CA1') }, { call_id: 'CA1', phone: '+447700900123', outcome: 'hung up', note: 'I need to move my rabbit appointment' });
});

test('dates are spoken in full, and past times are not offered', () => {
  const d = new Diary(); d.open(SLOTS);
  assert.equal(spoken('2027-01-05 10:20'), 'Tuesday 5 January at 10:20');
  assert.deepEqual(d.free('2027-01-04', now()), { slots: SLOTS.slice(1), more: false });
  assert.deepEqual(d.free('2027-01-04', now(), 'afternoon').slots, ['2027-01-05 15:00']);
  d.open(['2027-01-07 09:00']);
  assert.equal(d.free('2027-01-04', now()).more, true);
});

test('the Anthropic stream is read piece by piece, and an error is an error', async () => {
  let body = '';
  const api = createServer(async (req, res) => {
    for await (const p of req) body += p;
    if (req.headers['x-api-key'] !== 'k') return void res.writeHead(401).end();
    const e = (o: object) => `event: x\ndata: ${JSON.stringify(o)}\n\n`;
    const all = e({ type: 'message_start' }) + e({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Good ' } }) + e({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'mörning.' } });
    const bytes = Buffer.from(all);
    for (let i = 0; i < bytes.length; i += 11) { res.write(bytes.subarray(i, i + 11)); await pause(1); }
    res.end();
  }).listen(0, '127.0.0.1');
  await once(api, 'listening');
  const url = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
  const read = async (key: string) => { let t = ''; for await (const p of anthropic(key, 'm', url)('s', [{ who: 'desk', text: GREETING }, { who: 'caller', text: 'Hi' }], new AbortController().signal)) t += p; return t; };
  assert.equal(await read('k'), 'Good mörning.');
  assert.deepEqual(JSON.parse(body).messages.map((m: { role: string }) => m.role), ['user', 'assistant', 'user']);
  await assert.rejects(read('wrong'), /401/);
  api.close();
});

test('the whole call over the network: signed requests only, then the diary, then a person', async () => {
  const host = 'desk.example', token = 'secret', diary = new Diary();
  diary.open(SLOTS);
  const server = start({ host, token, person: '+441632960000', diary, now, model: script(FREE, 'There is 10:20 & more.', 'DO person {"why":"Wants a price"}').model }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const at = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = async (path: string, form: Record<string, string>, key = token) => {
    const r = await fetch(`http://${at}${path}`, { method: 'POST', body: new URLSearchParams(form), headers: { connection: 'close', 'x-twilio-signature': sign(key, `https://${host}${path}`, form) } });
    return { status: r.status, text: await r.text() };
  };
  assert.equal((await post('/call', { CallSid: 'CA9' }, 'other')).status, 403);
  assert.match((await post('/call', { CallSid: 'CA9' })).text, /<ConversationRelay url="wss:\/\/desk\.example\/talk"/);

  const bad = new WebSocket(`ws://${at}/talk`);
  assert.match(String((await once(bad, 'error'))[0]), /403/);

  const ws = new WebSocket(`ws://${at}/talk`, { headers: { 'x-twilio-signature': sign(token, `wss://${host}/talk`) } });
  const got: ToTwilio[] = [];
  ws.on('message', (d) => got.push(JSON.parse(String(d))));
  await once(ws, 'open');
  const until = async (ok: () => boolean) => { for (let i = 0; !ok(); i++) { assert.ok(i < 200, 'nothing came'); await pause(10); } };
  ws.send('not json');
  ws.send(JSON.stringify({ type: 'setup', callSid: 'CA9', from: '+447700900123' }));
  ws.send(JSON.stringify({ type: 'prompt', voicePrompt: 'Tuesday?', last: true }));
  await until(() => got.some((m) => m.type === 'text' && m.last));
  ws.send(JSON.stringify({ type: 'prompt', voicePrompt: 'How much is it?', last: true }));
  await until(() => got.some((m) => m.type === 'end'));
  ws.close();

  const end = got.find((m) => m.type === 'end') as { handoffData: string };
  const after = await post('/after', { CallSid: 'CA9', From: '+447700900123', SessionStatus: 'ended', HandoffData: end.handoffData });
  assert.match(after.text, /put you through.*<Dial.*\+441632960000/);
  assert.match((await post('/rang', { CallSid: 'CA9', DialCallStatus: 'no-answer' })).text, /ring you back/);
  assert.deepEqual([diary.call('CA9')!.outcome, diary.call('CA9')!.note], ['ring back', 'Wants a price']);
  assert.match((await post('/after', { CallSid: 'CA10', From: '+447700900124', SessionStatus: 'failed' })).text, /<Dial/);
  server.close();
});
