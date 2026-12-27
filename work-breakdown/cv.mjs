// Rules for turning one job into CV lines. Only the person's own words go on the CV: nothing is guessed or filled in.
export const SKILLS = ['Writing', 'Planning', 'Design', 'Customers', 'Data', 'Teamwork'];
export const START = () => ({
  role: 'Social media intern', place: 'Kopi Lereng, café', dates: 'Feb 2026 to Jul 2026',
  tasks: [
    { id: 1, name: 'Instagram posts', did: 'Planned and wrote Instagram posts', count: '3 posts a week for six months', change: 'which took the page from 800 to 2,100 followers', skills: ['Writing', 'Planning'] },
    { id: 2, name: 'Weekend events', did: 'Helped run weekend coffee classes', count: '', change: '', skills: ['Customers'] },
    { id: 3, name: 'Menu photos', did: 'responsible for menu photos', count: '', change: '', skills: [] },
  ],
});

export const STEPS = [
  { key: 'did', ask: 'What did you do?', help: 'Start with an action: planned, wrote, sold, fixed, taught.', eg: 'Planned and wrote Instagram posts' },
  { key: 'count', ask: 'How many, or how often?', help: 'A number helps the reader see the size of the work. An honest estimate is fine.', eg: '3 posts a week' },
  { key: 'change', ask: 'What was different afterwards?', help: 'More people came, a mistake stopped, somebody saved time. Skip it if you are not sure.', eg: 'which brought in 40 new customers' },
  { key: 'skills', ask: 'Which skills did it use?', help: 'Pick up to three. The strongest ones are easier to remember in an interview.' },
];

const clean = s => (s || '').trim().replace(/\s+/g, ' ').replace(/[.,;]+$/, '');
const DUTY = /^(i was |was )?(responsible for|in charge of|duties included|tasked with|worked on)\b/i;

export function line(task) {
  const did = clean(task.did).replace(/^i\s+/i, '');
  if (!did) return '';
  const count = clean(task.count), change = clean(task.change);
  return did[0].toUpperCase() + did.slice(1) + (count ? `: ${count}` : '') + (change ? `, ${change}` : '') + '.';
}

// What would make the line stronger. At most one hint at a time, for the first gap.
export function hint(task) {
  if (!clean(task.did)) return { step: 'did', text: 'Say what you did' };
  if (DUTY.test(clean(task.did).replace(/^i\s+/i, ''))) return { step: 'did', text: 'Say what you did, not what you were responsible for' };
  if (!clean(task.count) && !/\d/.test(task.did + task.change)) return { step: 'count', text: 'Add how many or how often' };
  if (!clean(task.change)) return { step: 'change', text: 'Add what changed' };
  if (!task.skills.length) return { step: 'skills', text: 'Pick the skills' };
  return null;
}

export const ready = tasks => tasks.filter(t => !hint(t)).length;
// Finished lines first, because a recruiter reads the top of the list. Ties keep the person's own order.
export function order(tasks) { const gap = t => { const h = hint(t); return h ? 4 - STEPS.findIndex(s => s.key === h.step) : 0; }; return tasks.map((t, i) => [t, i]).sort((a, b) => gap(a[0]) - gap(b[0]) || a[1] - b[1]).map(x => x[0]); }

export function set(tasks, id, key, value) { return tasks.map(t => t.id === id ? { ...t, [key]: value } : t); }
export function toggle(tasks, id, skill) {
  return tasks.map(t => t.id !== id ? t : { ...t, skills: t.skills.includes(skill) ? t.skills.filter(s => s !== skill) : t.skills.length < 3 ? [...t.skills, skill] : t.skills });
}
export function add(tasks, name) { const n = clean(name); if (!n || tasks.some(t => t.name.toLowerCase() === n.toLowerCase())) return tasks; return [...tasks, { id: Math.max(0, ...tasks.map(t => t.id)) + 1, name: n, did: '', count: '', change: '', skills: [] }]; }
// The skills matrix is made from the answers, so nobody has to fill in a grid.
export function matrix(tasks) { return SKILLS.map(s => ({ skill: s, from: tasks.filter(t => t.skills.includes(s)).map(t => t.id) })); }
