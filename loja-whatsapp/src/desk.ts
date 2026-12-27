import { DatabaseSync } from 'node:sqlite';
import { answer, type Line, type Model } from './assistant.ts';
import type { Shop } from './shop.ts';

export type Incoming = { id: string; phone: string; text: string | null };
type Parts = { shop: Shop; model: Model; system: string; send: (phone: string, text: string) => Promise<void> };
export const TEXT_ONLY = 'Só consigo ler mensagens de texto. Pode escrever o que precisa?';

/** Keeps every message in a file until it has an answer, so a restart loses nobody. */
export class Desk {
  private db: DatabaseSync;
  private busy = new Map<string, Promise<void>>();
  private parts: Parts;
  constructor(parts: Parts, file = ':memory:') {
    this.parts = parts;
    this.db = new DatabaseSync(file);
    this.db.exec(`PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS inbox (n INTEGER PRIMARY KEY, id TEXT UNIQUE, phone TEXT, text TEXT, done INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS lines (n INTEGER PRIMARY KEY, phone TEXT, who TEXT, text TEXT);
      CREATE TABLE IF NOT EXISTS person (phone TEXT PRIMARY KEY, why TEXT, since TEXT DEFAULT CURRENT_TIMESTAMP);`);
  }

  /** WhatsApp delivers the same message again when it is unsure. The second copy changes nothing. */
  take(m: Incoming) {
    const { changes } = this.db.prepare('INSERT OR IGNORE INTO inbox (id, phone, text) VALUES (?, ?, ?)').run(m.id, m.phone, m.text);
    return changes ? this.work(m.phone) : Promise.resolve();
  }
  /** Run at the start and every minute: picks up what was left without an answer. */
  resume() {
    const phones = this.db.prepare('SELECT DISTINCT phone FROM inbox WHERE done = 0').all() as { phone: string }[];
    return Promise.all(phones.map((p) => this.work(p.phone)));
  }
  waiting() {
    return this.db.prepare('SELECT phone, why, since FROM person ORDER BY since').all() as { phone: string; why: string; since: string }[];
  }
  giveBack(phone: string) { this.db.prepare('DELETE FROM person WHERE phone = ?').run(phone); }
  talk(phone: string) {
    return this.db.prepare('SELECT who, text FROM (SELECT * FROM lines WHERE phone = ? ORDER BY n DESC LIMIT 30) ORDER BY n').all(phone).map((l) => ({ ...l })) as Line[];
  }

  private work(phone: string) {
    // One conversation at a time per customer, so two quick messages do not get two crossed answers.
    const next = (this.busy.get(phone) ?? Promise.resolve()).then(() => this.reply(phone)).catch((e) => console.error('left for later:', e.message));
    this.busy.set(phone, next);
    void next.then(() => { if (this.busy.get(phone) === next) this.busy.delete(phone); });
    return next;
  }
  private async reply(phone: string) {
    const rows = this.db.prepare('SELECT n, text FROM inbox WHERE phone = ? AND done = 0 ORDER BY n').all(phone) as { n: number; text: string | null }[];
    if (!rows.length) return;
    const words = rows.map((r) => r.text).filter(Boolean).join('\n').slice(0, 2000);
    let lines: Line[] = [{ who: 'cliente', text: words || '[mensagem sem texto]' }], person: string | undefined;
    if (!this.db.prepare('SELECT 1 FROM person WHERE phone = ?').get(phone)) {
      let say = TEXT_ONLY;
      if (words) ({ say, person, lines } = await answer(this.parts.shop, this.parts.model, this.parts.system, this.talk(phone), words));
      else lines.push({ who: 'assistente', text: say });
      await this.parts.send(phone, say);
    }
    this.db.exec('BEGIN');
    for (const l of lines) this.db.prepare('INSERT INTO lines (phone, who, text) VALUES (?, ?, ?)').run(phone, l.who, l.text);
    if (person) this.db.prepare('INSERT OR REPLACE INTO person (phone, why) VALUES (?, ?)').run(phone, person);
    for (const r of rows) this.db.prepare('UPDATE inbox SET done = 1 WHERE n = ?').run(r.n);
    this.db.exec('COMMIT');
  }
}
