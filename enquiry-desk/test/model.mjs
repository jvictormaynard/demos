// Stands in for the model. The word in [brackets] at the end of a message picks how it behaves.
import http from 'node:http';
const calls = {};
const good = (m) => ({ kind: 'repair', evidence: 'boiler', postcode: 'AB1 2CD', equipment: 'boiler', when: '', reply: 'Hi, sorry to hear the boiler is out. Which make is it?' });
const act = {
  good, slow: good, flaky: good,
  invents: () => ({ ...good(), postcode: 'ZZ9 9ZZ' }),
  misquotes: () => ({ ...good(), evidence: 'my radiator exploded' }),
  promises: () => ({ ...good(), reply: "We'll be with you tomorrow at 9, and it is £80." }),
  phones: () => ({ ...good(), reply: 'If you smell gas, call 0800 111 999. Which make is it?' }),
  complains: () => ({ ...good(), kind: 'complaint' }),
  sells: () => ({ ...good(), kind: 'not a customer', evidence: 'boost your ranking', reply: '' }),
};
http.createServer((q, r) => {
  if (q.method === 'GET') return r.end(JSON.stringify(calls));
  let b = '';
  q.on('data', (d) => (b += d)).on('end', async () => {
    const m = JSON.parse(b).messages[0].content, mode = /\[(\w+)\]/.exec(m)?.[1] ?? 'good';
    calls[mode] = (calls[mode] ?? 0) + 1;
    if (mode === 'down' || (mode === 'flaky' && calls.flaky < 3)) { r.statusCode = 529; return r.end('{}'); }
    if (mode === 'slow') await new Promise((ok) => setTimeout(ok, 3000));
    const text = mode === 'rambles' ? 'Sure! Happy to help with that.' : '```json\n' + JSON.stringify(act[mode](m)) + '\n```';
    r.setHeader('content-type', 'application/json');
    r.end(JSON.stringify({ content: [{ type: 'text', text }] }));
  });
}).listen(8080);
