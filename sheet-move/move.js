// Moves a stock workbook into Postgres and accounts for every number that changes on the way.
// Code only repairs what can be read one way. Anything with two readings waits for a person.

export function parseCsv(text) {
  const rows = [[]];
  let cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") { rows.at(-1).push(cell); cell = ""; }
    else if (c === "\n") { rows.at(-1).push(cell.replace(/\r$/, "")); cell = ""; rows.push([]); }
    else cell += c;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  return rows.filter(r => r.length);
}

const iso = (y, m, d) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
};

/** Reads both tabs. `lastRow` is where the sheet's SUMIF stops. */
export function read(itemsCsv, movesCsv, lastRow = 200) {
  const items = parseCsv(itemsCsv).slice(1).map(([code, name, unit, shown]) => ({ code, name, unit, shown: Number(shown) }));
  const codes = new Map(items.map(i => [i.code.toLowerCase(), i.code]));
  const moves = parseCsv(movesCsv).slice(1).map((raw, i) => {
    const [date, item, qty, who, note] = raw;
    const m = { row: i + 2, raw, who, note, date: null, item: null, qty: null, fixes: [], asks: [] };

    m.item = codes.get(item.trim().toLowerCase()) ?? null;
    if (!m.item) {
      const near = items.filter(x => x.code.toLowerCase().startsWith(item.trim().toLowerCase()));
      m.asks.push({ field: "item", options: near.map(x => ({ value: x.code, label: `${x.code}, ${x.name}` })) });
    } else if (item !== m.item) m.fixes.push(item.trim() === m.item ? "a space after the code" : "code in small letters");

    const n = qty.trim().match(/^([+-]?\d+)(?:\s+[a-z]+)?$/i);
    if (n && Number(n[1]) !== 0) {
      m.qty = Number(n[1]);
      if (!/^[+-]?\d+$/.test(qty)) m.fixes.push("a word in the number cell");
    } else m.asks.push({ field: "qty", options: [] });

    const slash = date.match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
    if (/^\d{4}-\d\d-\d\d$/.test(date)) m.date = iso(...date.split("-").map(Number));
    else if (slash) {
      const [, a, b, y] = slash.map(Number);
      const both = [...new Set([iso(y, a, b), iso(y, b, a)])].filter(Boolean);
      if (both.length === 1) m.date = both[0];
      else m.asks.push({ field: "date", options: both.map(v => ({ value: v, label: v })) });
    }
    if (!m.date && !m.asks.some(a => a.field === "date")) m.asks.push({ field: "date", options: [] });

    // What the sheet's own formula did with this row.
    m.sheet = { item: codes.get(item.toLowerCase()) ?? null, qty: m.row <= lastRow && /^[+-]?\d+$/.test(qty) ? Number(qty) : 0 };
    if (!m.sheet.item) m.sheet.qty = 0;
    m.below = m.row > lastRow;
    return m;
  });
  moves.forEach((m, i) => {
    if (i && m.raw.join("\u0001") === moves[i - 1].raw.join("\u0001"))
      m.asks.push({ field: "twice", options: [{ value: "both", label: "It happened twice" }, { value: "once", label: "Entered twice by mistake" }] });
  });
  return { items, moves, lastRow };
}

/** Applies the owner's answers, keyed "row.field". A row with an open question stays out of the database. */
export function settle(book, answers = {}) {
  return book.moves.map(m => {
    const s = { ...m, state: "in" };
    for (const { field } of m.asks) {
      const a = answers[`${m.row}.${field}`];
      if (a === undefined) s.state = "waiting";
      else if (a === "out" || a === "once") { if (s.state === "in") s.state = "out"; }
      else if (field !== "twice") s[field] = a;
    }
    return s;
  });
}

export const SCHEMA = `
create table items (
  code text primary key check (code = upper(trim(code))),
  name text not null,
  unit text not null
);
create table moves (
  id bigint generated always as identity primary key,
  item text not null references items,
  qty integer not null check (qty <> 0),
  moved_on date not null,
  who text not null,
  note text not null default '',
  sheet_row integer unique          -- where it came from; empty for new movements
);
create index on moves (item);
create view stock as
  select i.code, i.name, i.unit, coalesce(sum(m.qty), 0)::int as on_hand
  from items i left join moves m on m.item = i.code group by i.code;

-- Two people taking the last boards at the same moment wait for each other here.
create function record_move(p_item text, p_qty integer, p_who text, p_note text) returns integer
language plpgsql as $$
declare left_over integer;
begin
  perform 1 from items where code = p_item for update;
  if not found then raise exception 'No item called %.', p_item; end if;
  select coalesce(sum(qty), 0) + p_qty into left_over from moves where item = p_item;
  if left_over < 0 then
    raise exception 'Only % left, so % can''t go out.', left_over - p_qty, -p_qty;
  end if;
  insert into moves (item, qty, moved_on, who, note) values (p_item, p_qty, current_date, p_who, p_note);
  return left_over;
end $$;
`;

/** Loads everything in one transaction, into empty tables. */
export async function load(db, book, settled) {
  await db.exec("drop schema public cascade; create schema public;");
  await db.exec(SCHEMA);
  await db.transaction(async tx => {
    for (const i of book.items) await tx.query("insert into items values ($1, $2, $3)", [i.code, i.name, i.unit]);
    const rows = settled.filter(m => m.state === "in")
      .map(m => ({ item: m.item, qty: m.qty, moved_on: m.date, who: m.who, note: m.note, sheet_row: m.row }));
    await tx.query(`insert into moves (item, qty, moved_on, who, note, sheet_row)
      select item, qty, moved_on, who, note, sheet_row
      from jsonb_to_recordset($1::jsonb) as r(item text, qty int, moved_on date, who text, note text, sheet_row int)`, [JSON.stringify(rows)]);
  });
}

const why = m => m.state === "waiting" ? "waiting for your answer"
  : m.state === "out" ? "left out, as you asked"
  : m.below ? "below the last row the formula adds up"
  : m.fixes.length ? m.fixes.join(", ")
  : "you chose the item";

/** Sheet number against database number for every item, with the rows that explain the gap. */
export async function compare(db, book, settled) {
  const { rows } = await db.query("select code, on_hand from stock");
  const now = new Map(rows.map(r => [r.code, r.on_hand]));
  return book.items.map(i => {
    const reasons = [];
    for (const m of settled) {
      const before = m.sheet.item === i.code ? m.sheet.qty : 0;
      const after = m.state === "in" && m.item === i.code ? m.qty : 0;
      if (before !== after) reasons.push({ row: m.row, raw: m.raw, change: after - before, why: why(m) });
    }
    const gap = now.get(i.code) - i.shown;
    return { ...i, db: now.get(i.code), gap, reasons, unexplained: gap - reasons.reduce((s, r) => s + r.change, 0) };
  });
}
