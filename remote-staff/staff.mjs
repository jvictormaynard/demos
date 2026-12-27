// Rules for a staffing agency's page: price, shared hours, call times and what goes to the sales team.
export const ROLES = [
  { id: 'support', name: 'Customer support', rate: 9, does: 'Answers e-mail and chat, handles returns, keeps the help pages current' },
  { id: 'books', name: 'Bookkeeper', rate: 13, does: 'Bills, bank matching, month-end files for your accountant' },
  { id: 'shop', name: 'Online store assistant', rate: 10, does: 'Listings, stock counts, order problems, marketplace messages' },
  { id: 'ads', name: 'Paid ads specialist', rate: 18, does: 'Builds and checks campaigns, reports every Monday' },
];
export const YOU = { 'New York': 'America/New_York', Chicago: 'America/Chicago', Denver: 'America/Denver', 'Los Angeles': 'America/Los_Angeles' };
export const THEM = { Bogotá: 'America/Bogota', 'Buenos Aires': 'America/Argentina/Buenos_Aires', 'Mexico City': 'America/Mexico_City' };
export const HOURS = [20, 30, 40];

export const monthly = (rate, hours) => Math.round(rate * hours * 52 / 12);

// Hours between UTC and a city on a given day, so summer time is right all year.
export function offset(zone, date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(date).map(x => [x.type, x.value]));
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(date / 60000) * 60000) / 3600000;
}

// The person works 8 to 18 at home at most. Shows which of your 9 to 17 hours they cover.
export function shared(you, them, date) {
  const gap = offset(THEM[them], date) - offset(YOU[you], date);
  const from = Math.max(9, 8 - gap), to = Math.min(17, 18 - gap);
  return { gap, from, to, hours: Math.max(0, to - from) };
}

// Call times: the next three working days, never today, minus what is taken.
export function slots(now, taken = []) {
  const out = [], d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  while (out.length < 9) {
    d.setUTCDate(d.getUTCDate() + 1);
    if ([0, 6].includes(d.getUTCDay())) continue;
    for (const h of [15, 17, 19]) out.push(new Date(d.getTime() + h * 3600000).toISOString());
  }
  return out.map(at => ({ at, free: !taken.includes(at) }));
}

export function book(state, form, now) {
  const role = ROLES.find(r => r.id === form.role);
  if (!role || !HOURS.includes(form.hours)) return { state, error: 'Choose a role and the hours first.' };
  if (!form.name?.trim()) return { state, error: 'Write your name so we know who to call.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email?.trim() ?? '')) return { state, error: 'Check the e-mail address. The invitation goes there.' };
  const slot = slots(now, state.map(b => b.at)).find(s => s.at === form.at);
  if (!slot) return { state, error: 'Choose a time for the call.' };
  if (!slot.free) return { state, error: 'That time was just taken. Choose another one.' };
  const brief = { at: form.at, name: form.name.trim(), email: form.email.trim(), role: role.name, hours: form.hours, monthly: monthly(role.rate, form.hours), city: form.you };
  return { state: [...state, brief], brief };
}
