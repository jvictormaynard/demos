// The office side. In a real job this is a server with a database; the rules are the same.
import { empty, same, type Answer, type Change, type Item } from './sync.ts';

export type Office = { items: Record<string, Item>; done: Record<string, number> };
export const newOffice = (): Office => ({ items: {}, done: {} });

export function accept(office: Office, change: Change): [Office, Answer] {
  const before = office.done[change.id];
  if (before !== undefined) return [office, { ok: true, version: before }];
  const item = office.items[change.key] ?? empty;
  if (item.version !== change.base && !same(item.check, change.check)) return [office, { ok: false, theirs: item }];
  const version = item.version + 1;
  return [
    { items: { ...office.items, [change.key]: { check: change.check, version } }, done: { ...office.done, [change.id]: version } },
    { ok: true, version },
  ];
}
