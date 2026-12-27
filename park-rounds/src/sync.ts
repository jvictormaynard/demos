// Everything the inspector does is saved on the phone first and sent when there is signal.
// Nothing in this file touches the screen or the network, so the tests can run it as it is.

export type Check = { state: 'fine' | 'problem' | null; note: string };
export type Item = { check: Check; version: number };
export type Change = { id: string; key: string; check: Check; base: number; tried: boolean };
export type Clash = { mine: Check; theirs: Item };
export type Phone = { items: Record<string, Item>; queue: Change[]; clashes: Record<string, Clash> };
export type Answer = { ok: true; version: number } | { ok: false; theirs: Item };
export type Send = (change: Change) => Promise<Answer>;

export const empty: Item = { check: { state: null, note: '' }, version: 0 };
export const newPhone = (): Phone => ({ items: {}, queue: [], clashes: {} });
export const same = (a: Check, b: Check) => a.state === b.state && a.note.trim() === b.note.trim();

export function record(phone: Phone, key: string, check: Check, id: string): Phone {
  const item = phone.items[key] ?? empty;
  const items = { ...phone.items, [key]: { ...item, check } };
  const clash = phone.clashes[key];
  if (clash) return { ...phone, items, clashes: { ...phone.clashes, [key]: { ...clash, mine: check } } };
  // A change that was already tried may have arrived even if no answer came back,
  // so it stays as it is and the new one goes behind it.
  const waiting = phone.queue.filter((c) => c.key !== key || c.tried);
  return { ...phone, items, queue: [...waiting, { id, key, check, base: item.version, tried: false }] };
}

export function settle(phone: Phone, change: Change, answer: Answer): Phone {
  const rest = phone.queue.filter((c) => c.id !== change.id);
  const item = phone.items[change.key] ?? empty;
  if (answer.ok) {
    return {
      ...phone,
      items: { ...phone.items, [change.key]: { ...item, version: answer.version } },
      queue: rest.map((c) => (c.key === change.key ? { ...c, base: answer.version } : c)),
    };
  }
  const queue = rest.filter((c) => c.key !== change.key);
  if (same(item.check, answer.theirs.check)) {
    return { ...phone, items: { ...phone.items, [change.key]: answer.theirs }, queue };
  }
  return { ...phone, queue, clashes: { ...phone.clashes, [change.key]: { mine: item.check, theirs: answer.theirs } } };
}

export function decide(phone: Phone, key: string, keep: 'mine' | 'theirs', id: string): Phone {
  const { [key]: clash, ...clashes } = phone.clashes;
  if (!clash) return phone;
  const next = { ...phone, clashes, items: { ...phone.items, [key]: clash.theirs } };
  return keep === 'theirs' ? next : record(next, key, clash.mine, id);
}

// News from the office. An item with work waiting on the phone is left alone.
export function receive(phone: Phone, office: Record<string, Item>): Phone {
  const items = { ...phone.items };
  for (const [key, item] of Object.entries(office)) {
    const busy = phone.clashes[key] || phone.queue.some((c) => c.key === key);
    if (!busy && item.version > (items[key]?.version ?? 0)) items[key] = item;
  }
  return { ...phone, items };
}

// Sends one change at a time, in order. Stops at the first failure and keeps the rest.
export async function sync(get: () => Phone, set: (p: Phone) => void | Promise<void>, send: Send): Promise<boolean> {
  for (let next = get().queue[0]; next; next = get().queue[0]) {
    const change = { ...next, tried: true };
    await set({ ...get(), queue: get().queue.map((c) => (c.id === change.id ? change : c)) });
    let answer: Answer;
    try {
      answer = await send(change);
    } catch {
      return false;
    }
    await set(settle(get(), change, answer));
  }
  return true;
}
