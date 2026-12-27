/** What the desk needs from an ad platform. Money is always whole cents. */
export type Campaign = { id: string; name: string; market: string; status: 'paused' | 'active'; daily: number };
export type Day = { day: number; campaign: string; spend: number; clicks: number; sales: number };

export interface Platform {
  create(key: string, c: Omit<Campaign, 'id' | 'status'>): Promise<Campaign>;
  set(id: string, change: { status?: Campaign['status']; daily?: number }): Promise<Campaign>;
  campaigns(): Promise<Campaign[]>;
  results(): Promise<Day[]>;
}

/** Real platforms may pass the daily budget on a busy day. This one goes up to 25% over. */
export const OVER = 1.25;

type Nature = { sale: number; click: number; tracking?: (day: number) => boolean };

/** An invented platform with invented customers. The same seed always gives the same days. */
export class Pretend implements Platform {
  day = 0;
  private list: (Campaign & { key: string })[] = [];
  private log: Day[] = [];
  private nature: Record<string, Nature>;
  private seed: number;
  constructor(nature: Record<string, Nature>, seed = 7) { this.nature = nature; this.seed = seed; }

  private chance() {
    this.seed = (this.seed * 48271) % 2147483647;
    return this.seed / 2147483647;
  }
  async create(key: string, c: Omit<Campaign, 'id' | 'status'>) {
    const old = this.list.find((x) => x.key === key);
    if (old) return this.show(old);
    const made = { ...c, id: 'c' + (this.list.length + 1), status: 'paused' as const, key };
    this.list.push(made);
    return this.show(made);
  }
  async set(id: string, change: { status?: Campaign['status']; daily?: number }) {
    const c = this.list.find((x) => x.id === id);
    if (!c) throw new Error('No campaign ' + id);
    Object.assign(c, change);
    return this.show(c);
  }
  async campaigns() { return this.list.map((c) => this.show(c)); }
  async results() { return this.log.map((d) => ({ ...d })); }
  private show({ key, ...c }: Campaign & { key: string }): Campaign { return { ...c }; }

  /** One day passes. */
  run() {
    this.day++;
    for (const c of this.list) {
      if (c.status !== 'active') continue;
      const n = this.nature[c.market] ?? { sale: 2000, click: 50 };
      const spend = Math.round(c.daily * (0.85 + this.chance() * (OVER - 0.85)));
      let sales = 0;
      for (let left = spend / n.sale; left > 0; left--) if (this.chance() < Math.min(1, left)) sales++;
      const seen = n.tracking?.(this.day) ?? true;
      this.log.push({ day: this.day, campaign: c.id, spend, clicks: Math.round(spend / n.click), sales: seen ? sales : 0 });
    }
  }
}
