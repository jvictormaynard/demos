import { DatabaseSync } from 'node:sqlite';

export type Booking = { slot: string; name: string; pet: string; reason: string };
export type Outcome = 'booked' | 'person' | 'ring back' | 'hung up' | 'nothing needed';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2027-01-05 10:20" becomes "Tuesday 5 January at 10:20". */
export function spoken(slot: string) {
  const [day, time] = slot.split(' ');
  const d = new Date(day + 'T12:00:00Z');
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} at ${time}`;
}

export class Diary {
  db: DatabaseSync;
  constructor(file = ':memory:') {
    this.db = new DatabaseSync(file);
    this.db.exec(`
      pragma busy_timeout = 2000;
      create table if not exists slots (slot text primary key);
      create table if not exists bookings (
        slot text primary key references slots,
        call_id text not null unique,
        name text not null, pet text not null, reason text not null, phone text not null
      );
      create table if not exists calls (
        call_id text primary key, phone text not null, outcome text, note text not null default ''
      );`);
  }
  open(slots: string[]) {
    const add = this.db.prepare('insert or ignore into slots values (?)');
    for (const s of slots) add.run(s);
  }
  /** The next three free times on or after a day, and whether there are more. */
  free(from: string, after: string, part = ''): { slots: string[]; more: boolean } {
    const all = this.db.prepare(`select slot from slots where slot >= ? and slot > ?
      and slot not in (select slot from bookings)
      and case ? when 'morning' then substr(slot, 12) < '12:00' when 'afternoon' then substr(slot, 12) >= '12:00' else 1 end
      order by slot limit 4`)
      .all(from, after, part).map((r) => String(r.slot));
    return { slots: all.slice(0, 3), more: all.length > 3 };
  }
  isFree(slot: string) {
    return !!this.db.prepare('select 1 from slots where slot = ? and slot not in (select slot from bookings)').get(slot);
  }
  /** False when somebody else took the time first. The table decides, not this code. */
  book(callId: string, phone: string, b: Booking): boolean {
    const r = this.db.prepare('insert or ignore into bookings select slot, ?, ?, ?, ?, ? from slots where slot = ?')
      .run(callId, b.name, b.pet, b.reason, phone, b.slot);
    return r.changes === 1;
  }
  startCall(callId: string, phone: string) {
    this.db.prepare('insert or ignore into calls (call_id, phone) values (?, ?)').run(callId, phone);
  }
  endCall(callId: string, outcome: Outcome, note = '') {
    this.db.prepare('update calls set outcome = ?, note = ? where call_id = ?').run(outcome, note, callId);
  }
  call(callId: string) {
    return this.db.prepare('select * from calls where call_id = ?').get(callId) as
      { call_id: string; phone: string; outcome: Outcome | null; note: string } | undefined;
  }
  bookings() {
    return this.db.prepare('select * from bookings order by slot').all() as (Booking & { call_id: string; phone: string })[];
  }
}
