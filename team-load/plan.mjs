// Who is doing what over the next three weeks, and what doesn't fit.
// No page code here, so the rules can be tested on their own.
const iso = d => d.toISOString().slice(0, 10);
export function workdays(monday, weeks, closed = []) {
  const out = [];
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(monday + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + i);
    if (d.getUTCDay() % 6) out.push({ date: iso(d), closed: closed.includes(iso(d)) });
  }
  return out;
}

export const DAYS = workdays('2027-01-04', 3, ['2027-01-15']);
export const START = () => ({
  people: [
    { id: 'lan', name: 'Lan', skills: ['pattern', 'fitting'], hours: 8, off: [] },
    { id: 'minh', name: 'Minh', skills: ['sole', 'fitting'], hours: 8, off: ['2027-01-07', '2027-01-08'] },
    { id: 'thu', name: 'Thu', skills: ['pattern'], hours: 6, off: [] },
    { id: 'peter', name: 'Peter', skills: ['sole', 'testing'], hours: 8, off: [] },
    { id: 'hoa', name: 'Hoa', skills: ['testing', 'fitting'], hours: 8, off: ['2027-01-18'] },
  ],
  tasks: [
    { id: 't1', name: 'Trail runner: upper pattern', skill: 'pattern', hours: 30, start: '2027-01-04', due: '2027-01-08', who: 'lan' },
    { id: 't2', name: 'Winter boot: pattern change', skill: 'pattern', hours: 22, start: '2027-01-05', due: '2027-01-11', who: 'lan' },
    { id: 't3', name: 'Kids sandal: first pattern', skill: 'pattern', hours: 18, start: '2027-01-12', due: '2027-01-20', who: 'lan' },
    { id: 't4', name: 'Trail runner: sole drawing', skill: 'sole', hours: 20, start: '2027-01-04', due: '2027-01-08', who: 'minh' },
    { id: 't5', name: 'Court shoe: sole mould check', skill: 'sole', hours: 24, start: '2027-01-11', due: '2027-01-19', who: 'minh' },
    { id: 't6', name: 'Court shoe: size run', skill: 'pattern', hours: 16, start: '2027-01-04', due: '2027-01-12', who: 'thu' },
    { id: 't7', name: 'Winter boot: grip test', skill: 'testing', hours: 14, start: '2027-01-06', due: '2027-01-13', who: 'peter' },
    { id: 't8', name: 'Hiking shoe: sole drawing', skill: 'sole', hours: 26, start: '2027-01-13', due: '2027-01-21', who: 'peter' },
    { id: 't9', name: 'Trail runner: fitting round', skill: 'fitting', hours: 20, start: '2027-01-11', due: '2027-01-14', who: 'hoa' },
    { id: 't10', name: 'Kids sandal: wear test', skill: 'testing', hours: 16, start: '2027-01-14', due: '2027-01-22', who: 'hoa' },
    { id: 't11', name: 'Hiking shoe: fitting round', skill: 'fitting', hours: 12, start: '2027-01-12', due: '2027-01-20', who: null },
  ],
});

export const room = (p, day) => day.closed || p.off.includes(day.date) ? 0 : p.hours;

// The task due first gets the hours first. What is left over doesn't fit, whatever the order.
export function plan(person, tasks, days = DAYS) {
  const mine = tasks.filter(t => t.who === person.id);
  const left = Object.fromEntries(mine.map(t => [t.id, t.hours]));
  const grid = days.map(day => {
    let free = room(person, day); const parts = [];
    for (const t of mine.filter(t => t.start <= day.date && t.due >= day.date).sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id))) {
      const h = Math.min(free, left[t.id]);
      if (h > 0) { parts.push({ task: t.id, hours: h }); left[t.id] -= h; free -= h; }
    }
    return { ...day, room: room(person, day), used: parts.reduce((s, x) => s + x.hours, 0), parts };
  });
  return { grid, left, over: Object.values(left).reduce((a, b) => a + b, 0) };
}

// People with the skill who can take the whole task without anything of theirs falling out.
export function canTake(s, id, days = DAYS) {
  const t = s.tasks.find(x => x.id === id);
  return s.people.filter(p => p.id !== t.who && p.skills.includes(t.skill)).filter(p => {
    const before = plan(p, s.tasks, days).over;
    return plan(p, s.tasks.map(x => x.id === id ? { ...x, who: p.id } : x), days).over === before;
  }).map(p => p.id);
}

export function move(s, id, who) {
  const t = s.tasks.find(x => x.id === id), p = s.people.find(x => x.id === who);
  if (!p) return { state: s, note: 'Nobody with that name.' };
  if (!p.skills.includes(t.skill)) return { state: s, note: `${p.name} doesn't do ${t.skill}. Nothing changed.` };
  return { state: { ...s, tasks: s.tasks.map(x => x.id === id ? { ...x, who } : x) }, note: `${t.name} is now with ${p.name}.` };
}
