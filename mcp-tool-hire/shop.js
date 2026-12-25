// The shop itself: stock, prices, bookings. It knows nothing about MCP, so a real system can take its place.
export const DAY = 86400000;
export const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (date, n) => iso(Date.parse(date) + n * DAY);
export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;

const TOOLS = [
  { id: "tile-cutter", name: "Wet tile cutter, 900 mm", day: 38, week: 152, deposit: 120, stock: 2, words: "tile tiles tiling cutter saw porcelain ceramic bathroom kitchen floor" },
  { id: "floor-sander", name: "Drum floor sander", day: 54, week: 216, deposit: 200, stock: 1, words: "floor sander sanding wood boards parquet drum" },
  { id: "breaker", name: "Demolition breaker, 15 kg", day: 42, week: 168, deposit: 150, stock: 3, words: "breaker demolition concrete hammer jackhammer drill wall" },
  { id: "plate-compactor", name: "Plate compactor, 90 kg", day: 47, week: 188, deposit: 180, stock: 1, words: "plate compactor wacker paving patio gravel ground driveway" },
  { id: "dehumidifier", name: "Building dryer, 50 l a day", day: 29, week: 116, deposit: 90, stock: 4, words: "dehumidifier dryer drying damp water leak flood plaster" },
  { id: "scaffold", name: "Aluminium tower, 5.2 m", day: 61, week: 244, deposit: 250, stock: 2, words: "scaffold scaffolding tower ladder height roof gutter painting" },
];

// Hard to guess, so nobody can confirm another customer's draft.
const draftId = () => "D-" + [...crypto.getRandomValues(new Uint8Array(5))].map((b) => b.toString(16).padStart(2, "0")).join("");

export class ShopError extends Error {
  constructor(message, next) { super(message); this.next = next; }
}

export function createShop({ now = () => Date.now(), draftMinutes = 15 } = {}) {
  const today = () => iso(now());
  const t = today();
  let nextBooking = 4106;
  const drafts = new Map();
  const bookings = [
    { id: "B-4102", tool: "floor-sander", quantity: 1, from: addDays(t, 1), to: addDays(t, 4), customer: "M. Okafor", status: "booked" },
    { id: "B-4103", tool: "tile-cutter", quantity: 1, from: addDays(t, -2), to: addDays(t, 3), customer: "Lindqvist Tiling", status: "out" },
    { id: "B-4104", tool: "breaker", quantity: 2, from: addDays(t, -6), to: addDays(t, -1), customer: "R. Haddad", status: "out" },
    { id: "B-4105", tool: "plate-compactor", quantity: 1, from: addDays(t, 6), to: addDays(t, 7), customer: "Garden & Stone Ltd", status: "booked" },
  ];

  const tool = (id) => {
    const found = TOOLS.find((x) => x.id === id);
    if (!found) throw new ShopError(`There is no tool with the id "${id}".`, `Use find_tools to get a valid id. The ids are: ${TOOLS.map((x) => x.id).join(", ")}.`);
    return found;
  };

  const checkDates = (from, to) => {
    for (const d of [from, to]) if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d)) || iso(Date.parse(d)) !== d) throw new ShopError(`"${d}" is not a real date.`, "Send dates as YYYY-MM-DD.");
    if (from < today()) throw new ShopError(`${from} is in the past.`, `Today is ${today()}. Ask the customer which day they mean.`);
    if (to < from) throw new ShopError("The return date is before the pick-up date.", "Swap the dates or ask the customer.");
    if (daysBetween(from, to) > 28) throw new ShopError("Hires are limited to 28 days.", "Offer 28 days, or pass the customer to the shop for a longer hire.");
  };

  // Late tools stay out: until someone brings them back, they count as taken today and onwards.
  const takenOn = (id, date) => bookings.filter((b) => b.tool === id && b.status !== "returned" && b.from <= date && (b.to >= date || (b.status === "out" && b.to < today()))).reduce((n, b) => n + b.quantity, 0);

  const freeBetween = (id, from, to) => {
    let free = tool(id).stock;
    for (let d = from; d <= to; d = addDays(d, 1)) free = Math.min(free, tool(id).stock - takenOn(id, d));
    return Math.max(0, free);
  };

  const nextFree = (id, from, length, quantity) => {
    for (let i = 1; i <= 30; i++) {
      const start = addDays(from, i), end = addDays(start, length - 1);
      if (freeBetween(id, start, end) >= quantity) return { from: start, to: end };
    }
    return null;
  };

  const quote = ({ tool_id, from, to, quantity }) => {
    checkDates(from, to);
    const x = tool(tool_id), days = daysBetween(from, to);
    const rest = days % 7;
    const each = Math.floor(days / 7) * x.week + Math.min(rest * x.day, x.week);
    return { tool_id, name: x.name, from, to, days, quantity, hire_eur: each * quantity, deposit_eur: x.deposit * quantity };
  };

  const needFree = ({ tool_id, from, to, quantity }) => {
    const free = freeBetween(tool_id, from, to);
    if (free >= quantity) return;
    const other = nextFree(tool_id, from, daysBetween(from, to), quantity);
    throw new ShopError(
      `${tool(tool_id).name}: ${free} free from ${from} to ${to}, ${quantity} needed.`,
      other ? `The next free dates of the same length are ${other.from} to ${other.to}. Offer them, do not book them without a yes.` : "Nothing is free in the next 30 days. Pass the customer to the shop.",
    );
  };

  return {
    today,
    find({ query, from, to }) {
      checkDates(from, to);
      const words = (query || "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
      return TOOLS
        .map((x) => ({ x, score: words.filter((w) => `${x.name.toLowerCase()} ${x.words}`.split(/[^a-z0-9]+/).some((y) => y.startsWith(w))).length }))
        .filter((r) => !words.length || r.score)
        .sort((a, b) => b.score - a.score)
        .map(({ x }) => ({ tool_id: x.id, name: x.name, free: freeBetween(x.id, from, to), day_eur: x.day, week_eur: x.week, deposit_eur: x.deposit }));
    },
    quote,
    prepare(input) {
      const q = quote(input);
      needFree(input);
      const draft = { draft_id: draftId(), ...q, customer: input.customer, status: "not booked, and not held for the customer", payment: "hire and deposit are paid at pick-up", expires_at: new Date(now() + draftMinutes * 60000).toISOString() };
      drafts.set(draft.draft_id, { ...draft });
      return draft;
    },
    // Safe to call twice: the second call gives back the same booking.
    confirm({ draft_id }) {
      const d = drafts.get(draft_id);
      if (!d) throw new ShopError(`There is no draft "${draft_id}".`, "Call prepare_booking first and read the draft to the customer.");
      if (d.booking) return { ...d.booking, already_confirmed: true };
      if (Date.parse(d.expires_at) < now()) throw new ShopError(`Draft ${draft_id} has expired.`, "Prepare it again. The price or the dates may have changed.");
      needFree(d);
      d.booking = { booking_id: `B-${nextBooking++}`, tool_id: d.tool_id, name: d.name, from: d.from, to: d.to, quantity: d.quantity, customer: d.customer, hire_eur: d.hire_eur, deposit_eur: d.deposit_eur };
      bookings.push({ id: d.booking.booking_id, tool: d.tool_id, quantity: d.quantity, from: d.from, to: d.to, customer: d.customer, status: "booked" });
      return { ...d.booking, already_confirmed: false };
    },
    late() {
      return bookings.filter((b) => b.status === "out" && b.to < today()).map((b) => ({ booking_id: b.id, name: tool(b.tool).name, quantity: b.quantity, customer: b.customer, due: b.to, days_late: daysBetween(b.to, today()) - 1 }));
    },
    list: () => bookings.map((b) => ({ ...b, name: tool(b.tool).name })),
  };
}
