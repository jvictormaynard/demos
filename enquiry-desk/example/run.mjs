// node example/run.mjs enquiries.json run.json
// Sends the example enquiries through the running workflows and writes down what came out.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const cwd = new URL('..', import.meta.url), here = (p) => new URL(p, import.meta.url);
const list = JSON.parse(readFileSync(here(process.argv[2])));
const ids = [];
for (const { expected, ...e } of list) {
  const r = await fetch('http://127.0.0.1:5699/webhook/enquiry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...e, delivery_id: crypto.randomUUID() }) });
  ids.push((await r.json()).id);
}
const read = () => JSON.parse(execFileSync('docker', ['compose', 'exec', '-T', 'db', 'psql', '-U', 'desk', '-qtAc',
  `select json_agg(t order by id) from (select id, route, reason, facts, draft, status from enquiries where id in (${ids.map(Number)})) t`], { cwd, encoding: 'utf8' }));
let rows;
for (let i = 0; i < 180; i++) { rows = read(); if (rows.every((r) => r.status !== 'received')) break; await new Promise((ok) => setTimeout(ok, 1000)); }
const out = list.map((e, i) => { const { id, status, ...r } = rows[i]; return { ...e, ...r }; });
writeFileSync(here(process.argv[3]), JSON.stringify(out, null, 2) + '\n');
for (const o of out) console.log(o.route === o.expected ? 'ok ' : 'NO ', o.expected, '|', o.route, '|', o.name, '|', o.reason, '|', JSON.stringify(o.facts), '|', o.draft);
