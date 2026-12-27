// Rules for one online course: payments, attendance, certificates and who can see what.
// No page code here, so the rules can be tested on their own.
export const COURSE = {
  code: 'HE-21', name: 'Hospitality English', price: 1200, start: '2026-11-09',
  lessons: ['9 Nov', '16 Nov', '23 Nov', '30 Nov', '7 Dec', '14 Dec', '21 Dec', '4 Jan'],
  length: 90, minMinutes: 60, minLessons: 6,
};

const full = [0, 90];
export const START = () => ({
  students: [
    { id: 'mina', name: 'Mina Okafor', task: 'passed', sessions: [[full], [full], [full], [], [full], [full], [full], [full]] },
    { id: 'priya', name: 'Priya Nair', task: 'passed', sessions: [[full], [full], [full], [full], [full], [], [full], [full]] },
    { id: 'tomas', name: 'Tomás Rivas', task: 'passed', sessions: [[full], [], [full], [full], [], [full], [], [full]] },
    { id: 'jonas', name: 'Jonas Weber', task: 'passed', sessions: [[full], [full], [], [full], [full], [], [full], [[0, 30], [10, 42], [80, 90]]] },
    { id: 'aiko', name: 'Aiko Tanaka', task: 'waiting', sessions: [[full], [full], [full], [full], [full], [full], [full], [full]] },
    { id: 'luis', name: 'Luis Prado', task: 'waiting', sessions: [[full], [full], [], [], [], [], [], []] },
  ],
  payments: [
    { id: 'pay_101', student: 'mina', amount: 600 }, { id: 'pay_102', student: 'priya', amount: 1200 },
    { id: 'pay_103', student: 'tomas', amount: 1200 }, { id: 'pay_104', student: 'jonas', amount: 600 },
    { id: 'pay_105', student: 'jonas', amount: 600 }, { id: 'pay_106', student: 'aiko', amount: 1200 },
    { id: 'pay_107', student: 'luis', amount: 600 }, { id: 'ref_108', student: 'luis', amount: -600 },
  ],
  excused: [], certificates: [],
});

// Minutes really in class. Two devices at the same time count once.
export function minutes(sessions, length = COURSE.length) {
  let total = 0, end = 0;
  for (const [a, b] of [...sessions].sort((x, y) => x[0] - y[0])) {
    const from = Math.max(a, end, 0), to = Math.min(b, length);
    if (to > from) { total += to - from; end = to; }
  }
  return total;
}

export function paid(s, id) { return s.payments.filter(p => p.student === id).reduce((t, p) => t + p.amount, 0); }

// The payment company may send the same notice more than once. The id decides, not the amount.
export function payment(s, notice) {
  if (!s.students.some(x => x.id === notice.student)) return { state: s, note: 'Unknown student. Kept for the office to check.' };
  if (s.payments.some(p => p.id === notice.id)) return { state: s, note: `Notice ${notice.id} was already recorded. Nothing changed.` };
  return { state: { ...s, payments: [...s.payments, notice] }, note: `$${notice.amount} recorded once, as ${notice.id}.` };
}

export function lessons(s, id) {
  const st = s.students.find(x => x.id === id);
  return st.sessions.map((ses, i) => {
    const min = minutes(ses);
    const ex = s.excused.find(e => e.student === id && e.lesson === i);
    return { n: i + 1, date: COURSE.lessons[i], min, status: min >= COURSE.minMinutes ? 'present' : ex ? 'excused' : min > 0 ? 'short' : 'absent', reason: ex?.reason };
  });
}

// Half paid opens the first four lessons. All paid opens the rest.
export function openLessons(s, id) { const p = paid(s, id); return p >= COURSE.price ? 8 : p >= COURSE.price / 2 ? 4 : 0; }

export function excuse(s, role, student, lesson, reason) {
  if (role !== 'teacher') return { state: s, note: 'Only the teacher can excuse a lesson.' };
  if (!reason?.trim()) return { state: s, note: 'Write the reason first.' };
  if (['present', 'excused'].includes(lessons(s, student)[lesson].status)) return { state: s, note: 'That lesson already counts.' };
  return { state: { ...s, excused: [...s.excused, { student, lesson, reason: reason.trim() }] }, note: `Lesson ${lesson + 1} excused: ${reason.trim()}.` };
}

export function missing(s, id) {
  const st = s.students.find(x => x.id === id), out = [];
  const owed = COURSE.price - paid(s, id);
  const count = lessons(s, id).filter(l => l.status === 'present' || l.status === 'excused').length;
  if (owed > 0) out.push(`$${owed.toLocaleString('en-US')} still to pay`);
  if (count < COURSE.minLessons) out.push(`${count} of ${COURSE.minLessons} lessons`);
  if (st.task !== 'passed') out.push('final task not marked');
  return out;
}

export function issue(s, role, id) {
  if (role !== 'office') return { state: s, note: 'Only the office can issue a certificate.' };
  const had = s.certificates.find(c => c.student === id);
  if (had) return { state: s, note: `Already issued as ${had.number}.` };
  const m = missing(s, id);
  if (m.length) return { state: s, note: `Not yet: ${m.join(', ')}.` };
  const number = `${COURSE.code}-${String(s.certificates.length + 1).padStart(3, '0')}`;
  return { state: { ...s, certificates: [...s.certificates, { student: id, number }] }, note: `Certificate ${number} issued.` };
}

// What the server would send to each person. A field a role can't see isn't sent at all.
export function view(s, role, me) {
  return s.students.filter(x => role !== 'student' || x.id === me).map(x => {
    const row = { id: x.id, name: x.name, lessons: lessons(s, x.id), task: x.task, certificate: s.certificates.find(c => c.student === x.id)?.number ?? null };
    if (role === 'teacher') return row;
    return { ...row, paid: paid(s, x.id), open: openLessons(s, x.id), missing: missing(s, x.id) };
  });
}
