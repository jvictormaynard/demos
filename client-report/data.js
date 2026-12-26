// Invented data. Every lead is one row; every number on the page is counted from these rows.
// A small seeded generator makes the same rows on every load.
const MONTHS = ["2025-12","2026-01","2026-02","2026-03","2026-04","2026-05","2026-06","2026-07","2026-08","2026-09","2026-10","2026-11"];
const CHANNELS = [
  { id: "ads", name: "Google Ads" },
  { id: "search", name: "Google search and Maps" },
  { id: "mail", name: "Direct mail" },
];
const CLIENTS = [
  { id: "plumbing", name: "Fennick Plumbing", seed: 11, base: { ads: 19, search: 14, mail: 5 }, season: [6,7,3,0,-3,-2,0,2,1,-1,2,6], spend: { ads: 1150, mail: 420 }, calls: 0.72, gap: null },
  { id: "dental", name: "Harrow Lane Dental", seed: 29, base: { ads: 15, search: 18, mail: 7 }, season: [-4,3,1,0,1,0,-2,-1,4,3,1,0], spend: { ads: 980, mail: 610 }, calls: 0.6, gap: { from: "2026-11-19", to: "2026-11-24" } },
  { id: "law", name: "Oakes and Daughter Law", seed: 47, base: { ads: 8, search: 6, mail: 0 }, season: [0,1,0,1,-1,0,1,0,-1,1,0,1], spend: { ads: 1640, mail: 0 }, calls: 0.5, gap: null },
];

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function build(client) {
  const r = random(client.seed), leads = [], spend = [], seen = {};
  MONTHS.forEach((month, m) => {
    const [y, mo] = month.split("-").map(Number), days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    for (const { id } of CHANNELS) {
      if (client.spend[id]) spend.push({ month, channel: id, usd: Math.round(client.spend[id] * (0.9 + r() * 0.2) + client.season[m] * 12) });
      if (!client.base[id]) continue;
      const count = Math.max(1, Math.round(client.base[id] + client.season[m] * (id === "mail" ? 0.3 : 0.8) + (r() - 0.5) * 4));
      for (let i = 0; i < count; i++) {
        const day = 1 + Math.floor(r() * days), call = r() < client.calls;
        const lead = { date: `${month}-${String(day).padStart(2, "0")}`, channel: id, type: call ? "Call" : "Form", person: String(Math.floor(1000 + r() * 9000)) };
        leads.push(lead);
        if (call && r() < 0.12) leads.push({ ...lead, date: `${month}-${String(Math.min(days, day + 1 + Math.floor(r() * 5))).padStart(2, "0")}` });
      }
    }
  });
  const kept = leads.filter((l) => !(client.gap && l.type === "Call" && l.date >= client.gap.from && l.date <= client.gap.to));
  kept.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  // The same number calling again within 30 days is the same lead.
  for (const l of kept) {
    const last = seen[l.person], t = Date.parse(l.date);
    l.repeat = l.type === "Call" && last !== undefined && t - last <= 30 * 864e5;
    if (l.type === "Call") seen[l.person] = t;
  }
  return { leads: kept, spend };
}

function report(client, rows, month) {
  const inMonth = rows.leads.filter((l) => l.date.startsWith(month));
  const missing = !!client.gap && client.gap.from.startsWith(month);
  const lines = CHANNELS.filter((c) => client.base[c.id]).map((c) => {
    const leads = inMonth.filter((l) => l.channel === c.id && !l.repeat).length;
    const cost = rows.spend.find((s) => s.month === month && s.channel === c.id)?.usd ?? null;
    return { ...c, leads, cost, each: cost !== null && leads && !missing ? cost / leads : null };
  });
  const total = lines.reduce((n, l) => n + l.leads, 0);
  return { month, missing, lines, total, repeats: inMonth.filter((l) => l.repeat).length, rows: inMonth };
}

if (typeof module !== "undefined") module.exports = { MONTHS, CHANNELS, CLIENTS, build, report };
