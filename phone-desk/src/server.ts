import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { WebSocketServer } from 'ws';
import { Call, GREETING, type FromTwilio } from './call.ts';
import { Diary } from './diary.ts';
import { anthropic, type Model } from './model.ts';

type Config = { host: string; token: string; person: string; diary: Diary; model: Model; now?: () => string };

/** Twilio signs the full address, then every form field in alphabetical order. */
export function sign(token: string, url: string, form: Record<string, string> = {}) {
  const text = url + Object.keys(form).sort().map((k) => k + form[k]).join('');
  return createHmac('sha1', token).update(text).digest('base64');
}
function signed(req: IncomingMessage, token: string, url: string, form?: Record<string, string>) {
  const got = Buffer.from(String(req.headers['x-twilio-signature'] ?? '')), want = Buffer.from(sign(token, url, form));
  return got.length === want.length && timingSafeEqual(got, want);
}
const xml = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function start(c: Config): Server {
  const http = createServer(async (req, res) => {
    let body = '';
    for await (const part of req) if ((body += part).length > 20_000) return void res.writeHead(413).end();
    const form = Object.fromEntries(new URLSearchParams(body));
    if (req.method !== 'POST') return void res.writeHead(404).end();
    if (!signed(req, c.token, `https://${c.host}${req.url}`, form)) return void res.writeHead(403).end();
    const reply = (inside: string) => void res.writeHead(200, { 'content-type': 'text/xml' }).end(`<?xml version="1.0" encoding="UTF-8"?><Response>${inside}</Response>`);

    if (req.url === '/call') return reply(
      `<Connect action="https://${xml(c.host)}/after"><ConversationRelay url="wss://${xml(c.host)}/talk" language="en-GB" dtmfDetection="true" welcomeGreeting="${xml(GREETING)}"/></Connect>`);

    if (req.url === '/after') {
      let last: { outcome?: string; say?: string } = {};
      try { last = JSON.parse(form.HandoffData ?? '{}'); } catch { /* treated as a failure below */ }
      const say = last.say ? `<Say language="en-GB">${xml(last.say)}</Say>` : '';
      if (form.SessionStatus === 'completed' || (last.outcome && last.outcome !== 'person')) return reply(say + '<Hangup/>');
      // Asked for a person, or our side broke. Either way the caller gets one.
      c.diary.startCall(form.CallSid, form.From ?? '');
      return reply(`${say}<Dial timeout="25" action="https://${xml(c.host)}/rang">${xml(c.person)}</Dial>`);
    }
    if (req.url === '/rang') {
      if (form.DialCallStatus === 'completed') return reply('<Hangup/>');
      const why = c.diary.call(form.CallSid)?.note ?? '';
      c.diary.endCall(form.CallSid, 'ring back', why);
      return reply('<Say language="en-GB">Nobody could pick up. Your number is on our list and we will ring you back.</Say><Hangup/>');
    }
    res.writeHead(404).end();
  });

  const talk = new WebSocketServer({ noServer: true, maxPayload: 64_000 });
  http.on('upgrade', (req, socket, head) => {
    if (req.url !== '/talk' || !signed(req, c.token, `wss://${c.host}/talk`)) return void socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    talk.handleUpgrade(req, socket, head, (ws) => {
      const call = new Call(c.diary, c.model, (m) => ws.send(JSON.stringify(m)), c.now ? { now: c.now } : {});
      ws.on('message', (data) => {
        let m: FromTwilio;
        try { m = JSON.parse(String(data)); } catch { return; }
        call.receive(m).catch((e) => { console.error(e); ws.close(1011); });
      });
      ws.on('close', () => call.closed());
      ws.on('error', () => call.closed());
    });
  });
  return http;
}

if (process.argv[1] === import.meta.filename) {
  const need = (k: string) => process.env[k] ?? (console.error(`Set ${k}`), process.exit(1));
  const diary = new Diary(process.env.DIARY ?? 'diary.db');
  start({ host: need('PUBLIC_HOST'), token: need('TWILIO_AUTH_TOKEN'), person: need('PERSON_NUMBER'), diary, model: anthropic(need('ANTHROPIC_API_KEY')) })
    .listen(Number(process.env.PORT ?? 8080), () => console.log('The desk is listening'));
}
