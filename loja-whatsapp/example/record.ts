// Plays a few conversations with a real model, over the answers kept from the PrestaShop in the tests.
// Needs the Claude Code command line. Run: node example/record.ts
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { answer, RULES, type Line, type Model } from '../src/assistant.ts';
import { PrestaShop } from '../src/shop.ts';

const here = import.meta.dirname, empty = mkdtempSync(tmpdir() + '/loja-');
const kept = JSON.parse(readFileSync(here + '/shop.json', 'utf8'));
class Kept extends PrestaShop {
  async get(resource: string, ask: Record<string, string>) {
    const only = Object.entries(ask).flatMap(([k, v]) => (k.startsWith('filter[') ? [[k.slice(7, -1), v.slice(1, -1).split('|')] as const] : []));
    return kept[resource].filter((row: any) => only.every(([k, v]) => !(k in row) || v.includes(String(row[k]))));
  }
}
const model: Model = (system, talk) => new Promise((ok, no) => {
  const p = spawn('claude', ['-p', '--model', 'claude-haiku-5-5', '--tools', '', '--no-session-persistence', '--system-prompt', system], { cwd: empty, stdio: ['pipe', 'pipe', 'ignore'] });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.on('close', (c) => (c ? no(new Error('claude ' + c)) : ok(out)));
  p.stdin.end(talk);
});
const system = RULES('Farol Som', readFileSync(here + '/loja.md', 'utf8'));
const talks = [
  { title: 'Escolher uma coluna', says: ['Boa tarde, têm colunas bluetooth que aguentem salpicos?', 'E a de 40 W quando volta?', 'ok e fazem 10% se levar duas da de 20?'] },
  { title: 'Onde está a encomenda', says: ['Boas, a minha encomenda nunca mais chega', 'é a FAROLANAA', 'ana.ramos@example.com'] },
  { title: 'E-mail que não bate certo', says: ['Preciso do estado da encomenda FAROLANAA, o email é rui.costa@example.com'] },
  { title: 'Serve no meu portátil?', says: ['tem carregador pra portatil usb c? o meu é de 65w', 'e um cabo de 2 metros, quanto fica tudo?', 'a que horas fecham ao sábado?'] },
  { title: 'Produto avariado', says: ['Os auscultadores que comprei deixaram de carregar ao fim de 3 dias. Quero o dinheiro de volta'] },
];
const out = await Promise.all(talks.map(async ({ title, says }) => {
  const shop = new Kept('', ''), history: Line[] = [];
  let person: string | undefined;
  for (const words of says) {
    if (person) break;
    const a = await answer(shop, model, system, history, words);
    history.push(...a.lines);
    person = a.person;
  }
  console.log(`\n## ${title}\n` + history.map((l) => `${l.who}: ${l.text}`).join('\n') + (person ? `\n-> ${person}` : ''));
  return { title, lines: history, person };
}));
writeFileSync(here + '/talks.json', JSON.stringify(out, null, 1) + '\n');
