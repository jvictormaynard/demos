import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { RULES, type Model } from './assistant.ts';
import { Desk, type Incoming } from './desk.ts';
import { PrestaShop } from './shop.ts';

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Every customer message in one delivery. Read receipts and other events are left out. */
export function incoming(body: any): Incoming[] {
  return (body?.entry ?? []).flatMap((e: any) => e.changes ?? []).flatMap((c: any) => c.value?.messages ?? [])
    .map((m: any) => ({ id: m.id, phone: m.from, text: m.type === 'text' ? m.text.body : null }));
}

export function serve(desk: Desk, keys: { secret: string; verify: string; staff: string }) {
  return createServer(async (req, res) => {
    const end = (status: number, text = '') => { res.writeHead(status).end(text); };
    const url = new URL(req.url!, 'http://x');
    if (url.pathname === '/webhook' && req.method === 'GET') {
      const q = url.searchParams;
      return same(q.get('hub.verify_token') ?? '', keys.verify) ? end(200, q.get('hub.challenge') ?? '') : end(403);
    }
    if (url.pathname === '/webhook' && req.method === 'POST') {
      const parts: Buffer[] = [];
      let size = 0;
      for await (const p of req) { size += p.length; if (size > 1e6) return end(413); parts.push(p); }
      const raw = Buffer.concat(parts);
      if (!same(String(req.headers['x-hub-signature-256'] ?? ''), 'sha256=' + createHmac('sha256', keys.secret).update(raw).digest('hex'))) return end(401);
      let messages: Incoming[];
      try { messages = incoming(JSON.parse(raw.toString())); } catch { return end(400); }
      for (const m of messages) void desk.take(m);
      return end(200);
    }
    if (!same(String(req.headers.authorization ?? ''), 'Bearer ' + keys.staff)) return end(404);
    if (url.pathname === '/pessoas' && req.method === 'GET') return end(200, JSON.stringify(desk.waiting().map((w) => ({ ...w, talk: desk.talk(w.phone) }))));
    if (url.pathname.startsWith('/pessoas/') && req.method === 'DELETE') { desk.giveBack(url.pathname.slice(9)); return end(204); }
    end(404);
  });
}

export function claude(key: string, url = 'https://api.anthropic.com/v1/messages'): Model {
  return async (system, talk) => {
    const r = await fetch(url, {
      method: 'POST', signal: AbortSignal.timeout(30_000),
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 500, system, messages: [{ role: 'user', content: talk }] }),
    });
    if (!r.ok) throw new Error(`The model answered ${r.status}`);
    return ((await r.json()) as any).content.map((c: any) => c.text ?? '').join('');
  };
}

export function whatsapp(token: string, from: string, url = 'https://graph.facebook.com/v23.0') {
  return async (to: string, text: string) => {
    const r = await fetch(`${url}/${from}/messages`, {
      method: 'POST', signal: AbortSignal.timeout(15_000),
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: text } }),
    });
    if (!r.ok) throw new Error(`WhatsApp answered ${r.status}`);
  };
}

if (process.argv[1] === import.meta.filename) {
  const need = (k: string) => process.env[k] || (() => { throw new Error(`Set ${k}`); })();
  const desk = new Desk({
    shop: new PrestaShop(need('SHOP_URL'), need('SHOP_KEY')),
    model: claude(need('ANTHROPIC_API_KEY')),
    system: RULES(need('SHOP_NAME'), readFileSync(need('SHOP_INFO'), 'utf8')),
    send: whatsapp(need('WHATSAPP_TOKEN'), need('WHATSAPP_NUMBER_ID')),
  }, process.env.DATA ?? 'loja.db');
  void desk.resume();
  setInterval(() => void desk.resume(), 60_000);
  serve(desk, { secret: need('WHATSAPP_APP_SECRET'), verify: need('WHATSAPP_VERIFY_TOKEN'), staff: need('STAFF_TOKEN') }).listen(Number(process.env.PORT ?? 8080));
}
