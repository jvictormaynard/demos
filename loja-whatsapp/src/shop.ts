export type Product = { reference: string; name: string; about: string; price: string; before?: string; stock: 'em stock' | 'últimas unidades' | 'esgotado' };
export type Order = { reference: string; placed: string; state: string; tracking?: string };
export interface Shop {
  find(words: string): Promise<Product[]>;
  /** Nothing comes back unless reference and e-mail belong together. */
  order(reference: string, email: string): Promise<Order | null>;
}

type Row = Record<string, any>;
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const text = (v: unknown): string => (Array.isArray(v) ? String(v[0]?.value ?? '') : String(v ?? '')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
export const euros = (n: number) => n.toFixed(2).replace('.', ',') + ' €';

export class PrestaShop implements Shop {
  private catalog?: { at: number; rows: Promise<Row[]> };
  private url: string;
  private key: string;
  private keep: number;
  constructor(url: string, key: string, keep = 5 * 60_000) { this.url = url; this.key = key; this.keep = keep; }

  async get(resource: string, ask: Record<string, string>): Promise<Row[]> {
    const r = await fetch(`${this.url}/api/${resource}?${new URLSearchParams({ ...ask, output_format: 'JSON' })}`, {
      headers: { authorization: 'Basic ' + Buffer.from(this.key + ':').toString('base64') },
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Error(`PrestaShop answered ${r.status} for ${resource}`);
    const body = await r.json();
    return Array.isArray(body) ? body : body[resource] ?? [];
  }

  private products() {
    if (!this.catalog || Date.now() - this.catalog.at > this.keep) {
      // The plain "price" field has no tax and no discount. These two are what a customer pays, and paid before.
      const rows = this.get('products', {
        display: '[id,name,reference,description_short,pays,before]', 'filter[active]': '[1]',
        'price[pays][use_tax]': '1', 'price[pays][use_reduction]': '1',
        'price[pays][decimals]': '2', 'price[before][decimals]': '2',
        'price[before][use_tax]': '1', 'price[before][use_reduction]': '0',
      });
      const catalog = { at: Date.now(), rows };
      rows.catch(() => { if (this.catalog === catalog) this.catalog = undefined; });
      this.catalog = catalog;
    }
    return this.catalog.rows;
  }

  async find(words: string) {
    const wanted = plain(words).split(/[^a-z0-9]+/).filter((w) => w.length > 1).map((w) => (w.length > 4 ? w.replace(/s$/, '') : w));
    const scored = (await this.products()).map((p) => {
      const where = plain(`${text(p.name)} ${p.reference} ${text(p.description_short)}`);
      return { p, hits: wanted.filter((w) => where.includes(w)).length };
    }).filter((x) => x.hits).sort((a, b) => b.hits - a.hits).slice(0, 5);
    if (!scored.length) return [];
    // Stock is never taken from memory.
    const stock = await this.get('stock_availables', { display: '[id_product,quantity]', 'filter[id_product]': `[${scored.map((x) => x.p.id).join('|')}]`, 'filter[id_product_attribute]': '[0]' });
    const left = new Map(stock.map((s) => [String(s.id_product), Number(s.quantity)]));
    return scored.map(({ p }): Product => {
      const n = left.get(String(p.id)) ?? 0, pays = Number(p.pays), before = Number(p.before);
      if (!(pays > 0)) throw new Error(`No price for ${p.reference}`);
      return {
        reference: String(p.reference), name: text(p.name), about: text(p.description_short), price: euros(pays),
        ...(before - pays > 0.004 && { before: euros(before) }),
        stock: n <= 0 ? 'esgotado' : n <= 3 ? 'últimas unidades' : 'em stock',
      };
    });
  }

  async order(reference: string, email: string): Promise<Order | null> {
    const ref = reference.trim().toUpperCase();
    if (!/^[A-Z0-9]{6,12}$/.test(ref)) return null;
    const [o] = await this.get('orders', { display: '[id,reference,id_customer,current_state,date_add]', 'filter[reference]': `[${ref}]` });
    if (!o) return null;
    const [who] = await this.get('customers', { display: '[id,email]', 'filter[id]': `[${o.id_customer}]` });
    if (!who || String(who.email).toLowerCase() !== email.trim().toLowerCase()) return null;
    const [[state], [parcel]] = await Promise.all([
      this.get('order_states', { display: '[id,name]', 'filter[id]': `[${o.current_state}]` }),
      this.get('order_carriers', { display: '[id,tracking_number]', 'filter[id_order]': `[${o.id}]` }),
    ]);
    return { reference: ref, placed: String(o.date_add).slice(0, 10), state: text(state?.name), ...(parcel?.tracking_number && { tracking: String(parcel.tracking_number) }) };
  }
}
